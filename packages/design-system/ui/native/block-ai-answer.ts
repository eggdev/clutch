import * as Native from '@effect/ui-native/Native';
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
import { Icon } from '@repo/design-system/ui/native/icon';
import { TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { renderAnswerBlocks } from '@repo/design-system/ui/native/internal/block-answer-blocks';
import {
  empty,
  field,
  header,
  regenerate,
  related,
  strip,
} from '@repo/design-system/ui/native/internal/block-answer-parts';
import {
  CopyAction,
  IconAction,
  SendButton,
  Thought,
} from '@repo/design-system/ui/native/internal/block-reply-parts';
import { agentKit } from '@repo/design-system/ui/native/styles/agent-kit';
import { blockAiAnswer } from '@repo/design-system/ui/native/styles/block-ai-answer';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Sparkles, ThumbsDown, ThumbsUp } from 'lucide';

const Control = Native.component({ ...answerSpec, reads: nativeThemeReads }).make({
  ...answerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const kit = agentKit(theme);
    const st = blockAiAnswer(theme);
    const v = answerView(model);
    const answer = answerFor(Math.max(0, model.topic), model.question);
    const blocks = blocksOf(answer, model.variant);
    const finished = v.complete || model.stopped;

    const article = h.view.style(st.article.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style({ ...st.question.view, ...st.question.text })
        .children(answer.question),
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
        ? null
        : h.view.style(st.answer.view).children(
            h.view
              .style(st.spark.view)
              .children(Icon(h, { icon: Sparkles, size: 16, color: theme.successFg })),
            h.view.style(st.blocks.view).children(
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
                ? h.view.style({ alignItems: 'flex-start' }).children(
                    TextButton(h, {
                      label: 'Stop',
                      variant: 'outline',
                      onPress: Message.Stopped(),
                    }).key('stop'),
                  )
                : null,
            ),
          ),
      finished
        ? h.view.style(st.toolbar.view).children(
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
            model.stopped ? h.text.style(st.stoppedNote.text).children('Stopped') : null,
          )
        : null,
      model.live || !v.has ? null : related(h),
    );

    return h.view
      .prop('accessibilityLabel', 'Cited answer')
      .style(kit.surface.view)
      .children(
        header(h, model.copied),
        v.has ? article : empty(h),
        h.view.style(st.composer.view).children(
          field(h, v.has ? 'Ask a follow-up' : 'Ask a question', model.draft),
          SendButton(h, {
            key: 'ai-answer-send',
            label: 'Send follow-up',
            busy: model.live,
            disabled: model.draft.trim() === '',
            onSend: Message.Submitted(),
            onStop: Message.Stopped(),
          }),
        ),
        h.text
          .prop('accessibilityLiveRegion', 'polite')
          .style({ height: 0, opacity: 0 })
          .children(v.status),
      );
  },
});

/**
 * Read an answer laid out like an article, check each citation against its
 * source, and regenerate, rate or share it. There is no model: the answers are
 * sample text, shown a word at a time on Effect sleeps. Stop ends the stream
 * and keeps the words that have arrived.
 */
export function BlockAiAnswer<M>(h: ThemedH<M>, options: BlockAiAnswerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      wordMs: options.wordMs ?? defaultAnswerWordMs,
      ...(options.className === undefined ? {} : { className: options.className }),
      ...(options.writeText === undefined ? {} : { writeText: options.writeText }),
    },
  });
}
