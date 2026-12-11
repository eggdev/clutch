import type {
  CitationRef,
  InlineCitationsOptions,
} from '@repo/design-system/ui/inline-citations-options';
import {
  citationBadgeLabel,
  citationParts,
  defaultCitationRefs,
  defaultCitationText,
  words,
} from '@repo/design-system/ui/inline-citations-state';
import { button } from '@repo/design-system/ui/native/button';
import { item, itemList } from '@repo/design-system/ui/native/item';
import { popover } from '@repo/design-system/ui/native/popover';
import { inlineCitations as inlineCitationsStyles } from '@repo/design-system/ui/native/styles/inline-citations';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { Component, View } from 'effect/ui';

type Styles = ReturnType<typeof inlineCitationsStyles>;

const badgeText = <M>(h: ThemedH<M>, s: Styles, n: number) =>
  h.text.style(s.badgeText.text).children(String(n));

function card<M>(h: ThemedH<M>, s: Styles, ref: CitationRef, options: InlineCitationsOptions<M>) {
  const open = options.onOpen?.(ref);
  return h.view
    .style(s.card.view)
    .children(
      h.text.style(s.cardTitle.text).children(ref.label),
      h.text.style(s.cardHost.text).children(ref.host),
      ref.excerpt !== undefined && h.text.style(s.cardExcerpt.text).children(ref.excerpt),
      open !== undefined &&
        h.view
          .style(s.cardAction.view)
          .children(button(h, { variant: 'outline', label: 'Open source', onPress: open })),
    );
}

/** A badge that opens the source card in a modal on a press. */
function cite<M>(
  h: ThemedH<M>,
  s: Styles,
  ref: CitationRef,
  key: string,
  options: InlineCitationsOptions<M>,
) {
  return popover(h, {
    key,
    view: (p) =>
      h.view.children(
        p
          .trigger()
          .style(s.badge.view)
          .prop('accessibilityLabel', citationBadgeLabel(ref))
          .prop('accessibilityHint', 'Shows the source')
          .children(badgeText(h, s, ref.n)),
        p.content()?.children(card(h, s, ref, options)),
      ),
  });
}

/**
 * Text whose `[n]` markers become numbered badges. A press on a badge opens a card with the
 * source, and the references are listed below.
 */
export const inlineCitations = <M>(h: ThemedH<M>, options: InlineCitationsOptions<M> = {}) => {
  const s = inlineCitationsStyles(h.reads.theme);
  const refs = options.refs ?? defaultCitationRefs;
  const parts = citationParts(options.text ?? defaultCitationText, refs);
  const root = options.key === undefined ? h.view : h.view.key(options.key);
  return root.style(s.root.view).children(
    h.view.style(s.line.view).children(
      parts.flatMap(
        (
          part,
          index,
        ): ReadonlyArray<
          Exclude<View.Content<M, Component.Shared<'NativeThemeProvider'>>, View.Text>
        > => {
          if (part.kind === 'text') {
            return words(part.text).map((word, at) =>
              h.text.key(`part-${index}-${at}`).style(s.prose.text).children(word),
            );
          }
          const key = `part-${index}`;
          return part.ref === undefined
            ? [
                h.view
                  .key(key)
                  .style({ ...s.badge.view, ...s.missing.view })
                  .children(badgeText(h, s, part.n)),
              ]
            : [cite(h, s, part.ref, key, options)];
        },
      ),
    ),
    h.view.style(s.footer.view).children(
      itemList(h).children(
        refs.map((ref) =>
          item(h, {
            title: ref.label,
            subtitle: ref.host,
            leading: h.view.style(s.badge.view).children(badgeText(h, s, ref.n)),
            onPress: options.onOpen?.(ref),
          }).key(`ref-${ref.n}`),
        ),
      ),
    ),
  );
};
