import * as Native from '@effect/ui-native/Native';
import type { AiCssStreamingTextOptions } from '@repo/design-system/ui/aicss-streaming-text-options';
import {
  defaultIntervalMs,
  revealStep,
  revealedText,
  StreamingMessage,
  StreamingModel,
  streamingSubscriptions,
} from '@repo/design-system/ui/aicss-streaming-text-state';
import { aicssStreamingText } from '@repo/design-system/ui/native/styles/aicss-streaming-text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';

const Control = Native.component({
  name: 'AiCssStreamingText',
  props: Schema.Struct({
    text: Schema.String,
    intervalMs: Schema.Number,
    className: Schema.optional(Schema.String),
  }),
  model: StreamingModel,
  message: StreamingMessage,
  reads: nativeThemeReads,
}).make({
  init: () => ({ shown: 0 }),
  update: {
    Revealed: ($, { from }) =>
      from === $.model.shown ? $.evolve({ shown: from + revealStep }) : $.model,
  },
  subscriptions: ({ model, props }) => streamingSubscriptions(model, props),
  view: (h, model) => {
    const s = aicssStreamingText(h.reads.theme);
    const prose = h.text.style(s.prose.text);
    return (h.props.className === undefined ? prose : prose.prop('className', h.props.className))
      .prop('accessibilityLiveRegion', 'polite')
      .children(
        revealedText(h.props.text, model.shown),
        h.text.style({ color: h.reads.theme.fg }).children('\u258D'),
      );
  },
});

/** Reveals a reply two characters at a time behind a caret. */
export const aiCssStreamingText = <M>(h: ThemedH<M>, options: AiCssStreamingTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      intervalMs: options.intervalMs ?? defaultIntervalMs,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
