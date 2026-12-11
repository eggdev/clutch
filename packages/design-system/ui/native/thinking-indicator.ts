import * as Native from '@effect/ui-native/Native';
import { thinkingIndicator as thinkingIndicatorStyles } from '@repo/design-system/ui/native/styles/thinking-indicator';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ThinkingIndicatorOptions } from '@repo/design-system/ui/thinking-indicator-options';
import {
  defaultIntervalMs,
  defaultWords,
  IndicatorMessage,
  IndicatorModel,
  indicatorSubscriptions,
  wordAt,
} from '@repo/design-system/ui/thinking-indicator-state';
import { Schema } from 'effect';

const Control = Native.component({
  name: 'ThinkingIndicator',
  props: Schema.Struct({ words: Schema.Array(Schema.String), intervalMs: Schema.Number }),
  model: IndicatorModel,
  message: IndicatorMessage,
  reads: nativeThemeReads,
}).make({
  init: () => ({ ticks: 0 }),
  update: {
    Ticked: ($, { from }) => (from === $.model.ticks ? $.evolve({ ticks: from + 1 }) : $.model),
  },
  subscriptions: ({ model, props }) => indicatorSubscriptions(model, props),
  view: (h, model) => {
    const s = thinkingIndicatorStyles(h.reads.theme);
    return h.view
      .prop('accessible', true)
      .prop('role', 'status')
      .style(s.root.view)
      .children(
        h.text.style({ ...s.icon.text, color: h.reads.theme.fgMuted }).children('◌'),
        h.text
          .key(`word-${model.ticks}`)
          .style(s.label.text)
          .children(wordAt(h.props.words, model.ticks)),
      );
  },
});

/** A status glyph and a label that rotates through `words`. */
export const thinkingIndicator = <M>(h: ThemedH<M>, options: ThinkingIndicatorOptions = {}) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      words: options.words?.length ? options.words : defaultWords,
      intervalMs: options.intervalMs ?? defaultIntervalMs,
    },
  });
