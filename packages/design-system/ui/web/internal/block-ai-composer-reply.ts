import { ComposerMessage as Message } from '@repo/design-system/ui/block-ai-composer-state';
import type { ComposerModel, composerView } from '@repo/design-system/ui/block-ai-composer-state';
import { withAlpha } from '@repo/design-system/ui/block-colors';
import { SUCCESS, plainText } from '@repo/design-system/ui/block-reply-data';
import { blockAiComposer as styles } from '@repo/design-system/ui/styles/block-ai-composer';
import { Icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiComposerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-composer.stylex';
import { renderBlocks } from '@repo/design-system/ui/web/internal/block-reply-blocks';
import { CopyAction } from '@repo/design-system/ui/web/internal/block-reply-parts';
import type { Html } from 'effect/ui/html';
import { Lightbulb, Sparkles } from 'lucide';

type H = Html.H<typeof Message.Type>;

/** The panel under the field: what was asked, the reply as it streams, and what to do with it. */
export const replyPanel = (h: H, model: ComposerModel, v: ReturnType<typeof composerView>) =>
  h.div
    .key('reply')
    .class(css(styles.reply, web.replyBg))
    .children(
      h.p
        .class(css(styles.asked))
        .children(h.span.class(css(styles.askedLabel)).children('You asked'), ` ${model.sent}`),
      h.div.class(css(styles.row)).children(
        h.span
          .attr('aria-hidden', 'true')
          .class(css(styles.disc))
          .style({ backgroundColor: withAlpha(SUCCESS, 0.15) })
          .children(Icon(h, { icon: Sparkles, size: 12, color: SUCCESS })),
        h.div
          .class(css(styles.body))
          .attr('aria-live', 'off')
          .children(
            v.thinking
              ? h.p
                  .attr('role', 'status')
                  .class(css(styles.thinking))
                  .children(
                    Icon(h, { icon: Lightbulb, size: 14, className: css(web.pulse) }),
                    model.thinking ? 'Thinking it through' : 'Thinking',
                  )
              : h.div.class(css(styles.body)).children(
                  ...renderBlocks(h, v.blocks, {
                    key: 'composer-reply',
                    count: v.count,
                    caret: v.busy,
                    onCopy: (id, value) => Message.Copy({ id, value }),
                    copied: model.copied,
                  }),
                ),
          ),
        model.phase === 'done' || model.phase === 'stopped'
          ? h.div.class(css(styles.actions)).children(
              CopyAction(h, {
                key: 'copy',
                label: 'Copy reply',
                copied: model.copied === 'copy',
                onPress: Message.Copy({ id: 'copy', value: plainText(v.blocks) }),
              }),
              agentButton(h, { variant: 'ghost', height: 8, pad: 3, ink: true })
                .on('click', Message.Reset())
                .children('New request'),
            )
          : null,
      ),
      model.phase === 'stopped' ? h.p.class(css(styles.stopped)).children('Stopped.') : null,
    );
