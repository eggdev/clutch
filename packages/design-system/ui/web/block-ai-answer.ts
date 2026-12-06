import { answerText } from '@repo/design-system/ui/block-ai-answer-blocks';
import { SOURCES, answerFor, blocksOf } from '@repo/design-system/ui/block-ai-answer-data';
import { defaultAnswerWordMs } from '@repo/design-system/ui/block-ai-answer-options';
import type { BlockAiAnswerOptions } from '@repo/design-system/ui/block-ai-answer-options';
import {
  AnswerMessage as Message,
  answerSpec,
  answerState,
  answerView,
} from '@repo/design-system/ui/block-ai-answer-state';
import { agentKit as kit } from '@repo/design-system/ui/styles/agent-kit';
import { blockAiAnswer as styles } from '@repo/design-system/ui/styles/block-ai-answer';
import { Icon } from '@repo/design-system/ui/web/icon';
import { agentButton, css, srOnly } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockAiAnswerWeb as web } from '@repo/design-system/ui/web/internal/block-ai-answer.stylex';
import { renderAnswerBlocks } from '@repo/design-system/ui/web/internal/block-answer-blocks';
import {
  empty,
  field,
  header,
  regenerate,
  related,
  strip,
} from '@repo/design-system/ui/web/internal/block-answer-parts';
import {
  CopyAction,
  IconAction,
  SendButton,
  Thought,
} from '@repo/design-system/ui/web/internal/block-reply-parts';
import { Html } from 'effect/ui/html';
import { Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

const Control = Html.component(answerSpec).make({
  ...answerState,
  view: (h, model) => {
    const v = answerView(model);
    const answer = answerFor(Math.max(0, model.topic), model.question);
    const blocks = blocksOf(answer, model.variant);
    const finished = v.complete || model.stopped;

    const article = h.article.class(css(styles.article)).children(
      h.h2.class(css(styles.question, web.tight)).children(answer.question),
      Thought(h, {
        key: 'ai-answer-thought',
        label: v.thinking ? 'Thinking' : `Thought for ${answer.seconds} s`,
        open: model.thought,
        pending: v.thinking,
        onToggle: Message.ToggledThought(),
        text: answer.thought,
      }),
      strip(h, { open: model.sources, lit: model.lit, pending: v.thinking }),
      v.thinking
        ? ''
        : h.div.class(css(styles.answer)).children(
            Icon(h, {
              icon: Sparkles,
              size: 16,
              color: 'var(--success-fg)',
              className: css(styles.spark),
            }),
            h.div.class(css(styles.blocks)).children(
              ...renderAnswerBlocks(h, blocks, {
                key: 'ai-answer',
                count: v.count,
                caret: model.live,
                sources: SOURCES,
                onCite: (n) => Message.Cited({ n }),
                onCopy: (id, value) => Message.Copy({ id, value }),
                copied: model.copied,
              }),
              model.live
                ? h.div.children(
                    agentButton(h, {
                      variant: 'outline',
                      height: 8,
                      pad: 3,
                      ink: true,
                      extra: [styles.square],
                    })
                      .attr('title', 'Stop (Escape)')
                      .on('click', Message.Stopped())
                      .children('Stop'),
                  )
                : '',
            ),
          ),
      finished
        ? h.div.class(css(styles.toolbar)).children(
            CopyAction(h, {
              key: 'ai-answer-copy',
              label: 'Copy answer',
              copied: model.copied === 'answer',
              onPress: Message.Copy({ id: 'answer', value: answerText(blocks) }),
            }),
            IconAction(h, {
              key: 'up',
              label: 'Good answer',
              icon: ThumbsUp,
              pressed: model.rating === 'up',
              onPress: Message.Rated({ rating: 'up' }),
            }),
            IconAction(h, {
              key: 'down',
              label: 'Poor answer',
              icon: ThumbsDown,
              pressed: model.rating === 'down',
              onPress: Message.Rated({ rating: 'down' }),
            }),
            regenerate(h),
            model.stopped ? h.span.class(css(styles.stoppedNote)).children('Stopped') : '',
          )
        : '',
      model.live || !v.has ? '' : related(h),
    );

    const composer = h.form
      .class(css(styles.composer))
      .on('submit', Message.Submitted(), { preventDefault: true })
      .children(
        field(h, v.has ? 'Ask a follow-up' : 'Ask a question', model.draft, model.live),
        SendButton(h, {
          key: 'ai-answer-send',
          label: 'Send follow-up',
          busy: model.live,
          disabled: model.draft.trim() === '',
          onSend: Message.Submitted(),
          onStop: Message.Stopped(),
        }),
        h.p.attr('role', 'status').class(srOnly).children(v.status),
      );

    const escape = ({ key }: { readonly key: string }) =>
      key === 'Escape' && model.live ? Message.Stopped() : undefined;
    return h.section
      .class(css(kit.surface), h.props.className)
      .attr('aria-label', 'Cited answer')
      .on('keydown', escape, { preventDefault: false })
      .children(header(h, model.copied), v.has ? article : empty(h), composer);
  },
});

/**
 * Read an answer laid out like an article, check each citation against its
 * source, and regenerate, rate or share it. There is no model: the answers are
 * sample text, shown a word at a time on Effect sleeps. Stop and Escape end
 * the stream and keep the words that have arrived.
 */
export function BlockAiAnswer<M>(h: Html.H<M>, options: BlockAiAnswerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultAnswerWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
