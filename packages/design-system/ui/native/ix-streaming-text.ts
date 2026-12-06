import * as Native from '@effect/ui-native/Native';
import type { IxStreamingTextOptions } from '@repo/design-system/ui/ix-streaming-text-options';
import {
  ixStreamingDerived,
  ixStreamingEvents,
  ixStreamingInitial,
  ixStreamingMessage,
  ixStreamingSpec,
  ixStreamingSubscriptions,
} from '@repo/design-system/ui/ix-streaming-text-state';
import { Button } from '@repo/design-system/ui/native/button';
import { ixStreamingText } from '@repo/design-system/ui/native/styles/ix-streaming-text';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const IxStreamingTextControl = Native.component({
  ...ixStreamingSpec,
  reads: nativeThemeReads,
}).make({
  init: ($) => ixStreamingInitial($.props),
  update: {
    Advance: ($, { by }) => {
      if ($.model.status !== 'streaming') {
        return $.model;
      }
      const total = $.props.text.length;
      const next = Math.min(total, $.model.index + by);
      if (next < total) {
        return next === $.model.index ? $.model : $.evolve({ index: next });
      }
      return $.evolve({ index: total, status: 'done' }).emit(ixStreamingEvents.Done());
    },
    Start: ($) =>
      $.model.status === 'idle' || $.model.status === 'paused'
        ? $.evolve({ status: 'streaming' })
        : $.model,
    Pause: ($) => ($.model.status === 'streaming' ? $.evolve({ status: 'paused' }) : $.model),
    Skip: ($) => {
      const total = $.props.text.length;
      const done = $.evolve({ index: total, status: 'done' });
      return $.model.status === 'done' ? done : done.emit(ixStreamingEvents.Done());
    },
    Reset: ($) => $.evolve(ixStreamingInitial($.props)),
    Replay: ($) =>
      $.props.reducedMotion
        ? $.evolve({ index: $.props.text.length, status: 'done' }).emit(ixStreamingEvents.Done())
        : $.evolve({ index: 0, status: 'streaming' }),
  },
  subscriptions: ({ model, props }) => ixStreamingSubscriptions(model, props),
  view: (h, model) => {
    const { props } = h;
    const s = ixStreamingText(h.reads.theme);
    const { visible, status, done } = ixStreamingDerived(model, props);

    return h.view
      .prop('accessibilityLabel', props.label)
      .prop('accessibilityState', { busy: status === 'streaming' })
      .style(s.root.view)
      .children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' })
          .children(
            h.text.prop('accessibilityLiveRegion', 'polite').style(s.body.text).children(visible),
            done
              ? null
              : h.view
                  .prop('accessibilityElementsHidden', true)
                  .prop('testID', 'ix-streaming-caret')
                  .style(s.caret.view),
          ),
        props.showSkip
          ? h.view.style(s.footer.view).children(
              Button(h, {
                variant: 'outline',
                size: 'sm',
                label: done ? 'Replay' : 'Skip',
                onPress: done ? ixStreamingMessage.Replay() : ixStreamingMessage.Skip(),
              }).prop('accessibilityLabel', done ? `Replay ${props.label}` : 'Skip to the end'),
            )
          : null,
      );
  },
});

/** Incrementally streams text with a caret and a Skip/Replay control. */
export function IxStreamingText<M>(h: ThemedH<M>, options: IxStreamingTextOptions<M>) {
  return IxStreamingTextControl(h, {
    key: options.key,
    props: {
      text: options.text,
      tokensPerSecond: options.tokensPerSecond ?? 18,
      autoStart: options.autoStart ?? true,
      showSkip: options.showSkip ?? true,
      label: options.label ?? 'Streamed response',
      reducedMotion: options.reducedMotion ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Done: () => options.onDone?.(),
    },
  });
}
