import type {
  CitationRef,
  InlineCitationsOptions,
} from '@repo/design-system/ui/inline-citations-options';
import {
  citationBadgeLabel,
  citationParts,
  defaultCitationRefs,
  defaultCitationText,
} from '@repo/design-system/ui/inline-citations-state';
import { inlineCitations } from '@repo/design-system/ui/styles/inline-citations';
import { Button } from '@repo/design-system/ui/web/button';
import { inlineCitationsWeb } from '@repo/design-system/ui/web/internal/inline-citations.stylex';
import { Item, ItemList } from '@repo/design-system/ui/web/item';
import { Popover } from '@repo/design-system/ui/web/popover';
import { Tooltip, TooltipProvider } from '@repo/design-system/ui/web/tooltip';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const source = <M>(h: Html.H<M>, ref: CitationRef) =>
  h.a.attr('href', ref.url).attr('target', '_blank').attr('rel', 'noreferrer');

const badge = <M>(h: Html.H<M>, n: number, missing = false) =>
  h.span
    .class(
      cls(
        inlineCitations.badge,
        inlineCitationsWeb.badge,
        missing && inlineCitations.missing,
        missing && inlineCitationsWeb.plain,
      ),
    )
    .children(h.span.class(cls(inlineCitations.badgeText)).children(String(n)));

function card<M>(h: Html.H<M>, ref: CitationRef, options: InlineCitationsOptions<M>) {
  return h.div.class(cls(inlineCitations.card)).children(
    h.span.class(cls(inlineCitations.cardTitle)).children(ref.label),
    h.span.class(cls(inlineCitations.cardHost)).children(ref.host),
    ref.excerpt === undefined
      ? null
      : h.span.class(cls(inlineCitations.cardExcerpt)).children(ref.excerpt),
    h.span.class(cls(inlineCitations.cardAction)).children(
      Button(h, {
        element: source(h, ref),
        variant: 'outline',
        size: 'sm',
        label: 'Open source',
        onPress: options.onOpen?.(ref),
      }),
    ),
  );
}

/** A badge that opens the source card on a click, a press of Enter or Space, and shows the title on hover. */
function cite<M>(h: Html.H<M>, ref: CitationRef, key: string, options: InlineCitationsOptions<M>) {
  return Popover(h, {
    key,
    side: 'top',
    sideOffset: 6,
    view: (p) =>
      Tooltip(h, {
        side: 'top',
        sideOffset: 6,
        view: (tip) =>
          h.span.children(
            p
              .trigger(tip.trigger(h.button.attr('type', 'button')))
              .class(
                cls(
                  inlineCitations.badge,
                  inlineCitationsWeb.badge,
                  inlineCitationsWeb.interactive,
                ),
              )
              .attr('aria-label', citationBadgeLabel(ref))
              .children(h.span.class(cls(inlineCitations.badgeText)).children(String(ref.n))),
            tip.open && !p.open
              ? tip
                  .content()
                  .children([ref.label, ref.host, ref.excerpt].filter(Boolean).join(' · '))
              : null,
            p.content({ width: 288 })?.children(card(h, ref, options)),
          ),
      }),
  });
}

/**
 * Text whose `[n]` markers become numbered badges. A badge opens a card with the source, and the
 * references are listed below as links.
 */
export const InlineCitations = <M>(h: Html.H<M>, options: InlineCitationsOptions<M> = {}) => {
  const refs = options.refs ?? defaultCitationRefs;
  const parts = citationParts(options.text ?? defaultCitationText, refs);
  const root = options.key === undefined ? h.div : h.div.key(options.key);
  return root.class(cls(inlineCitations.root)).children(
    TooltipProvider(h, {
      view: () =>
        h.p.class(cls(inlineCitations.prose, inlineCitationsWeb.paragraph)).children(
          parts.map((part, index) => {
            const key = `part-${index}`;
            if (part.kind === 'text') {
              return h.span.key(key).children(part.text);
            }
            return part.ref === undefined
              ? badge(h, part.n, true).key(key)
              : cite(h, part.ref, key, options);
          }),
        ),
    }),
    h.div.class(cls(inlineCitations.footer)).children(
      ItemList(h).children(
        refs.map((ref) =>
          Item(h, {
            title: ref.label,
            subtitle: ref.host,
            leading: badge(h, ref.n),
            element: source(h, ref),
            onPress: options.onOpen?.(ref),
          }).key(`ref-${ref.n}`),
        ),
      ),
    ),
  );
};
