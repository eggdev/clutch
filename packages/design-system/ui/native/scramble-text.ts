import * as Native from '@effect/ui-native/Native';
import { textEffects } from '@repo/design-system/ui/native/styles/text-effects';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type { ScrambleTextOptions } from '@repo/design-system/ui/scramble-text-options';
import {
  ScrambleMessage,
  ScrambleModel,
  scrambleAdvance,
  scrambleProps,
  scrambleShown,
  scrambleStart,
  scrambleSubscriptions,
} from '@repo/design-system/ui/scramble-text-state';

const Control = Native.component({
  name: 'ScrambleText',
  props: scrambleProps,
  model: ScrambleModel,
  message: ScrambleMessage,
  reads: nativeThemeReads,
}).make({
  init: ($) => scrambleStart($.props.text),
  update: {
    Restarted: ($, { text }) => $.evolve(scrambleStart(text)),
    Stepped: ($, { text, from }) => $.evolve(scrambleAdvance($.model, text, from)),
  },
  subscriptions: ({ model, props }) => scrambleSubscriptions(model, props),
  view: (h, model) => {
    const s = textEffects(h.reads.theme);
    const node = h.text
      .style(s.scramble.text)
      .prop('accessibilityLabel', h.props.text)
      .prop('accessibilityLiveRegion', 'polite');
    return (
      h.props.className === undefined ? node : node.prop('className', h.props.className)
    ).children(scrambleShown(model, h.props.text, h.props.reducedMotion));
  },
});

/** Text that resolves out of noise, one character at a time, on mount and whenever `text` changes. */
export const ScrambleText = <M>(h: ThemedH<M>, options: ScrambleTextOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
