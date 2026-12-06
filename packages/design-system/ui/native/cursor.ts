import * as Native from '@effect/ui-native/Native';
import type { CursorOptions, CursorVariant } from '@repo/design-system/ui/cursor-options';
import {
  CURSOR_DEFAULT_DELAY,
  CURSOR_DEFAULT_SPEED,
  CursorMessage,
  CursorModel,
  CursorProps,
  cursorSubscriptions,
  displayedCursorText,
  initialCursorModel,
  showCursorCard,
} from '@repo/design-system/ui/cursor-state';
import { cursor } from '@repo/design-system/ui/native/styles/cursor';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

function caretStyle(s: ReturnType<typeof cursor>, variant: CursorVariant) {
  if (variant === 'block') {
    return s.caretBlock.view;
  }
  if (variant === 'underline') {
    return s.caretUnderline.view;
  }
  return s.caretDefault.view;
}

const Control = Native.component({
  name: 'Cursor',
  props: CursorProps,
  model: CursorModel,
  message: CursorMessage,
  reads: nativeThemeReads,
}).make({
  init: ($) => initialCursorModel($.props),
  update: {
    Started: ($, { cycle }) =>
      cycle === $.model.cycle ? $.evolve({ phase: 'typing', count: 0 }) : $.model,
    Typed: ($, { count, cycle }) => {
      if (cycle !== $.model.cycle) {
        return $.model;
      }
      if (count >= $.props.text.length) {
        return $.evolve({ phase: 'finished', count: $.props.text.length });
      }
      return $.evolve({ phase: 'typing', count });
    },
    Restarted: ($, { cycle }) =>
      cycle === $.model.cycle
        ? $.evolve({
            phase: $.props.delay <= 0 ? 'typing' : 'waiting',
            count: 0,
            cycle: cycle + 1,
          })
        : $.model,
  },
  subscriptions: ({ model, props }) => [...cursorSubscriptions(model, props)],
  view: (h, model) => {
    const s = cursor(h.reads.theme);
    const { label, color, variant } = h.props;
    const text = displayedCursorText(model, h.props);
    const showCard = showCursorCard(model, h.props);
    const caretColor = color ?? h.reads.theme.accent;
    return h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'status')
      .prop('accessibilityLiveRegion', 'polite')
      .prop('accessibilityLabel', label ? `${label}: ${h.props.text}` : h.props.text)
      .style(s.root.view)
      .children(
        showCard
          ? h.view
              .key('card')
              .style(s.card.view)
              .children(
                h.text.style(s.text.text).children(text),
                h.view
                  .prop('accessibilityElementsHidden', true)
                  .prop('testID', `cursor-caret-${variant}`)
                  .style({ ...caretStyle(s, variant), backgroundColor: caretColor }),
              )
          : null,
        label
          ? h.view
              .key('label')
              .style(s.labelRow.view)
              .children(
                h.view
                  .prop('accessibilityElementsHidden', true)
                  .style({ ...s.dot.view, backgroundColor: caretColor }),
                h.text.style(s.label.text).children(label),
              )
          : null,
      );
  },
});

/** A card where an agent's text types itself out with a caret and optional label. */
export const Cursor = <M>(h: ThemedH<M>, options: CursorOptions) =>
  Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      variant: options.variant ?? 'default',
      speed: options.speed ?? CURSOR_DEFAULT_SPEED,
      delay: options.delay ?? CURSOR_DEFAULT_DELAY,
      loop: options.loop ?? false,
      reducedMotion: options.reducedMotion ?? h.reads.theme.reducedMotion ?? false,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.color === undefined ? {} : { color: options.color }),
      ...(options.className === undefined ? {} : { className: options.className }),
    },
  });
