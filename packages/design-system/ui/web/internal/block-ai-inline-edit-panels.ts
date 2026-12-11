import { plural } from '@repo/design-system/ui/agent-kit';
import { MARK, STYLES } from '@repo/design-system/ui/block-ai-inline-edit-data';
import { InlineEditMessage as Message } from '@repo/design-system/ui/block-ai-inline-edit-state';
import type {
  InlineEditModel,
  InlineEditView,
} from '@repo/design-system/ui/block-ai-inline-edit-state';
import { blockAiInlineEdit as styles } from '@repo/design-system/ui/styles/block-ai-inline-edit';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { icon } from '@repo/design-system/ui/web/icon';
import { stopGlyph, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiInlineEditWeb as web } from '@repo/design-system/ui/web/internal/block-ai-inline-edit.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Check, Sparkles, Undo2, X } from 'lucide';

type H = Html.H<typeof Message.Type>;

/** A text field on the design system's field style, drawn on the page color. */
export const field = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, web.field, ...extra).className ?? '');

/** The prompt that opens under the selection: a field, and a list of rewrite styles. */
export const prompt = (h: H, model: InlineEditModel, v: InlineEditView) => {
  const what = `Ask for a change to ${plural(v.hi - v.lo + 1, 'sentence')}`;
  return h.div
    .key('panel-prompt')
    .class(css(styles.panel))
    .children(
      h.div.class(css(styles.promptRow)).children(
        icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
        field(h, styles.promptField, web.fieldCard)
          .attr('aria-label', what)
          .attr('placeholder', what)
          .attr('autocomplete', 'off')
          .attr('data-focus', 'prompt')
          .value(model.instruction)
          .on('input', ({ value }: { readonly value: string }) => Message.Typed({ value }))
          .on(
            'keydown',
            ({ key }: { readonly key: string }) =>
              key === 'Enter' ? Message.Submitted() : undefined,
            {
              preventDefault: false,
            },
          ),
        agentButton(h, { variant: 'ghost', height: 8, square: true })
          .attr('aria-label', 'Close the prompt')
          .on('click', Message.Closed())
          .children(icon(h, { icon: X, size: 16 })),
      ),
      h.ul.class(css(styles.styles, web.plain)).children(
        STYLES.map((s, i) =>
          h.li.key(`style-${i}`).children(
            h.button
              .attr('type', 'button')
              .class(css(styles.styleButton, web.styleButton))
              .on('click', Message.Chose({ style: i }))
              .children(
                h.span.children(s.name),
                h.span.class(css(styles.styleHint)).children(s.hint),
              ),
          ),
        ),
      ),
    );
};

/** The bar under a paragraph: the review of a rewrite, or what was rewritten with Undo. */
export const bar = (h: H, model: InlineEditModel, v: InlineEditView) => {
  const { review } = v;
  if (review !== null) {
    return h.div
      .key('panel-review')
      .class(css(styles.bar))
      .children(
        h.p
          .class(css(styles.barText))
          .children(
            v.streaming
              ? `Rewriting ${plural(review.indices.length, 'sentence')}`
              : 'Accept or reject each change, or all at once',
          ),
        h.div.class(css(styles.barButtons)).children(
          v.streaming
            ? agentButton(h, { variant: 'outline', height: 8, pad: 3, ink: true })
                .on('click', Message.Stopped())
                .children(stopGlyph(h), 'Stop')
            : [
                agentButton(h, { variant: 'outline', height: 8, pad: 3, ink: true })
                  .key('discard')
                  .on('click', Message.Discarded())
                  .children(icon(h, { icon: X, size: 14 }), 'Discard'),
                agentButton(h, { variant: 'primary', height: 8, pad: 3 })
                  .key('accept-all')
                  .attr(
                    'aria-label',
                    v.pending > 1 ? `Accept all ${v.pending} changes` : 'Accept the change',
                  )
                  .on('click', Message.AcceptedAll())
                  .children(icon(h, { icon: Check, size: 14 }), 'Accept all'),
              ],
        ),
      );
  }
  if (model.summary === '') {
    return null;
  }
  return h.div
    .key('panel-summary')
    .class(css(styles.bar))
    .children(
      h.p
        .class(css(styles.barText, styles.barTextOn))
        .children(icon(h, { icon: Check, size: 16, color: MARK.done }), model.summary),
      h.div.class(css(styles.barButtons)).children(
        agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
          .on('click', Message.Undone())
          .children(icon(h, { icon: Undo2, size: 14 }), 'Undo'),
        agentButton(h, { variant: 'ghost', height: 8, square: true })
          .attr('aria-label', 'Dismiss')
          .on('click', Message.Dismissed())
          .children(icon(h, { icon: X, size: 16 })),
      ),
    );
};
