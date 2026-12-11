import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { thinkingReasoning as thinkingReasoningStyles } from '@repo/design-system/ui/native/styles/thinking-reasoning';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ThinkingReasoningOptions } from '@repo/design-system/ui/thinking-reasoning-options';
import {
  advance,
  initialReasoning,
  reasoningProps,
  reasoningSubscriptions,
  reasoningSummary,
  reasoningViewport,
  sampleSentences,
  ThinkingReasoningMessage,
  ThinkingReasoningModel,
} from '@repo/design-system/ui/thinking-reasoning-state';

const Control = Native.component({
  name: 'ThinkingReasoning',
  props: reasoningProps,
  model: ThinkingReasoningModel,
  message: ThinkingReasoningMessage,
  reads: nativeThemeReads,
}).make({
  init: ({ props }) => initialReasoning(props),
  subscriptions: ({ model, props }) => reasoningSubscriptions(model, props),
  update: {
    Advanced: ($, { from }) => advance($.model, $.props, from),
    Toggled: ($) => ($.model.done ? $.evolve({ open: !$.model.open }) : $.model),
  },
  view: (h, model) => {
    const expanded = !model.done || model.open;
    const viewport = reasoningViewport(model.count, model.done, model.open);
    const lines = h.props.sentences.slice(0, model.count);
    const s = thinkingReasoningStyles(h.reads.theme);
    const header = model.done
      ? Pressable(h, { onPress: ThinkingReasoningMessage.Toggled() })
      : h.view;
    const body = h.view
      .style({ ...s.sentences.view, transform: [{ translateY: viewport.offset }] })
      .children(
        lines.map((line, index) =>
          h.text
            .key(String(index))
            .prop('numberOfLines', 2)
            .style({ ...s.sentence.text, height: 40, lineHeight: 20 })
            .children(line),
        ),
      );
    return h.view.style(s.root.view).children(
      header
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Toggle thought')
        .prop('accessibilityState', { expanded, disabled: !model.done })
        .style(s.header.view)
        .children(
          h.text
            .style(s.header.text)
            .children(model.done ? reasoningSummary(h.props.sentences) : 'Thinking…'),
          model.done && h.text.prop('accessible', false).children(model.open ? '⌃' : '⌄'),
        ),
      expanded &&
        (viewport.scrollable ? h.scroll : h.view)
          .style({ ...s.viewport.view, height: viewport.height })
          .children(body),
    );
  },
});

/** Reasoning sentences that stream in over time and fold into a toggleable "Thought for 5s" summary. */
export const thinkingReasoning = <M>(h: ThemedH<M>, options: ThinkingReasoningOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      reducedMotion: h.reads.theme.reducedMotion === true,
      defaultOpen: options.defaultOpen === true,
      sentences: options.sentences ?? sampleSentences,
    },
  });
