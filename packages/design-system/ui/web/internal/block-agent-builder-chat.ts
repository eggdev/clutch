import { toneColors, tokenize } from '@repo/design-system/ui/agent-kit';
import { SUGGESTIONS } from '@repo/design-system/ui/block-agent-builder-data';
import type { Live, Msg } from '@repo/design-system/ui/block-agent-builder-data';
import { BuilderMessage as Message } from '@repo/design-system/ui/block-agent-builder-state';
import type { BuilderModel } from '@repo/design-system/ui/block-agent-builder-state';
import { blockAgentBuilder as styles } from '@repo/design-system/ui/styles/block-agent-builder';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  Spinner,
  StopGlyph,
  agentButton,
  css,
} from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAgentBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-agent-builder.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ArrowUp, Check, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;

/** A text field on the design system's field style, with the block's size. */
export const field = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, ...extra).className ?? '');

const spark = (h: H) =>
  Icon(h, { icon: Sparkles, size: 14, color: 'var(--accent)', className: css(styles.replySpark) });

const toolChip = (h: H, tool: string, done: boolean) =>
  h.span
    .class(css(styles.toolChip))
    .children(
      done
        ? Icon(h, { icon: Check, size: 12, color: toneColors.green.solid })
        : Spinner(h, 12, 'muted'),
      done ? `Used ${tool}` : `Using ${tool}`,
    );

const bubble = (h: H, m: Msg, i: number) => {
  if (m.role === 'user') {
    return h.li
      .key(`msg-${i}`)
      .class(css(styles.userRow))
      .children(h.p.class(css(styles.userBubble)).children(m.text));
  }
  const empty = m.text === '';
  return h.li
    .key(`msg-${i}`)
    .class(css(styles.agentRow))
    .children(
      m.tool === undefined ? null : toolChip(h, m.tool, true),
      h.div
        .class(css(styles.replyRow))
        .children(
          spark(h),
          h.p
            .class(css(styles.reply))
            .children(
              empty
                ? h.span.class(css(styles.replyMuted)).children('Stopped before it answered.')
                : m.text,
              m.stopped && !empty
                ? h.span.class(css(styles.stoppedTag)).children('(stopped)')
                : null,
            ),
        ),
    );
};

const liveBubble = (h: H, live: Live) =>
  h.li
    .key('live')
    .class(css(styles.agentRow))
    .children(
      live.tool === undefined ? null : toolChip(h, live.tool, live.phase !== 'tool'),
      live.phase === 'stream'
        ? h.div
            .class(css(styles.replyRow))
            .children(
              spark(h),
              h.p
                .class(css(styles.reply))
                .children(tokenize(live.text).slice(0, live.shown).join('')),
            )
        : null,
    );

const empty = (h: H, name: string) =>
  h.div
    .key('empty')
    .class(css(styles.empty))
    .children(
      Icon(h, { icon: Sparkles, size: 16, color: 'var(--accent)' }),
      h.p
        .class(css(styles.emptyText))
        .children(`Ask ${name} what a patient would ask. It answers with the tools that are on.`),
      h.div.class(css(styles.suggestions)).children(
        SUGGESTIONS.map((q) =>
          agentButton(h, { variant: 'outline', height: 9, pad: 3.5, ink: true })
            .key(`suggest-${q}`)
            .on('click', Message.Ask({ value: q }))
            .children(q),
        ),
      ),
    );

/** The Test tab: a conversation with the agent as it is configured, and a box to ask it. */
export const chat = (
  h: H,
  model: BuilderModel,
  escape: (e: { readonly key: string }) => typeof Message.Type | undefined,
) => {
  const { live } = model;
  return h.div
    .key('test')
    .class(css(styles.chat))
    .children(
      model.msgs.length === 0 && live === null
        ? empty(h, model.config.name)
        : h.div.class(css(styles.messages, web.messages)).children(
            h.ol
              .attr('aria-label', 'Test conversation')
              .class(css(styles.thread))
              .children(
                model.msgs.map((m, i) => bubble(h, m, i)),
                live === null ? null : liveBubble(h, live),
              ),
          ),
      h.form
        .attr('aria-label', 'Ask the agent')
        .class(css(styles.composer))
        .on('submit', Message.Ask({ value: model.draft }), { preventDefault: true })
        .children(
          field(h, styles.composerField)
            .attr('aria-label', `Message ${model.config.name}`)
            .attr('placeholder', 'Ask as a patient would')
            .attr('autocomplete', 'off')
            .value(model.draft)
            .on('input', ({ value }: { readonly value: string }) => Message.Draft({ value }))
            .on('keydown', escape, { preventDefault: false }),
          live === null
            ? agentButton(h, {
                variant: 'primary',
                height: 10,
                square: true,
                disabled: model.draft.trim() === '',
              })
                .key('send')
                .attr('type', 'submit')
                .attr('aria-label', 'Send')
                .attr('disabled', model.draft.trim() === '' ? '' : undefined)
                .children(Icon(h, { icon: ArrowUp, size: 16 }))
            : agentButton(h, { variant: 'outline', height: 10, square: true })
                .key('send')
                .attr('aria-label', 'Stop the answer')
                .attr('title', 'Stop (Escape)')
                .on('click', Message.Stop())
                .on('keydown', escape, { preventDefault: false })
                .children(StopGlyph(h, 12)),
        ),
    );
};
