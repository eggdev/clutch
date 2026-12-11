import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import type { IxIconMorphOptions } from '@repo/design-system/ui/ix-icon-morph-options';
import {
  clampIconMorphIndex,
  ixIconMorphEvents,
  ixIconMorphMessage,
  ixIconMorphSpec,
  nextIconMorphIndex,
  normalizeIconMorph,
  resolveIconMorph,
  toIconMorphIndex,
} from '@repo/design-system/ui/ix-icon-morph-state';
import { svgPaints } from '@repo/design-system/ui/native/internal/svg-paint';
import { ixIconMorph as ixIconMorphStyles } from '@repo/design-system/ui/native/styles/ix-icon-morph';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const canvas = Native.defineView(() => new Native.ViewElement<never, never>('ixMorphSvg'), {
  viewName: (_, host) => (host.os === 'android' ? 'RNSVGSvgViewAndroid' : 'RNSVGSvgView'),
  defaults: { minX: 0, minY: 0, vbWidth: 24, vbHeight: 24, align: 'xMidYMid', meetOrSlice: 0 },
});
const vector = Native.defineView(() => new Native.Element<never, never>('ixMorphPath'), {
  viewName: 'RNSVGPath',
  defaults: { strokeLinecap: 1, strokeLinejoin: 1, fill: null },
  props: svgPaints,
});

const IxIconMorphControl = Native.component({
  ...ixIconMorphSpec,
  reads: nativeThemeReads,
}).make({
  init: ($) => ({
    internal: toIconMorphIndex($.props.defaultActive ?? 0),
  }),
  update: {
    ClickedToggle: ($) => {
      if ($.props.disabled) {
        return $.model;
      }
      const { source } = resolveIconMorph($.props);
      const count = source.length;
      if (count === 0) {
        return $.model;
      }
      const raw =
        $.props.active === undefined ? $.model.internal : toIconMorphIndex($.props.active);
      const wrapped = nextIconMorphIndex(raw, count);
      return $.props.active === undefined
        ? $.evolve({ internal: wrapped }).emit(ixIconMorphEvents.ActiveChanged({ index: wrapped }))
        : $.emit(ixIconMorphEvents.ActiveChanged({ index: wrapped }));
    },
  },
  view: (h, model) => {
    const { props } = h;
    const s = ixIconMorphStyles(h.reads.theme);
    const { source, names, mode } = resolveIconMorph(props);
    const count = source.length;
    const raw = props.active === undefined ? model.internal : toIconMorphIndex(props.active);
    const index = clampIconMorphIndex(raw, count);
    const frames = normalizeIconMorph(source);
    const slots = frames[index] ?? [];
    const rotate = source[index]?.rotate ?? 0;
    const label = names[index] ?? '';
    const stroked = mode === 'stroke';
    const isActive = index === 1;
    const { fg } = h.reads.theme;

    const accessibilityState: globalThis.Record<string, boolean> = {
      disabled: props.disabled,
      ...(props.semantics === 'pressed' ? { selected: isActive } : {}),
      ...(props.semantics === 'expanded' ? { expanded: isActive } : {}),
    };

    const control = props.disabled
      ? h.view
      : Pressable(h, {
          onPress: ixIconMorphMessage.ClickedToggle(),
          props: { pressedStyle: { opacity: 0.9 } },
        });

    return control
      .prop('accessible', true)
      .prop('accessibilityRole', 'button')
      .prop('accessibilityLabel', label)
      .prop('accessibilityState', accessibilityState)
      .style({
        ...s.button.view,
        ...(props.showLabel ? s.withLabel.view : s.iconOnly.view),
        ...(props.disabled && s.disabled.view),
      })
      .children(
        h.view
          .prop('accessibilityElementsHidden', true)
          .style({
            ...s.iconFrame.view,
            width: props.size,
            height: props.size,
            transform: [{ rotate: `${rotate}deg` }],
          })
          .children(
            canvas
              .style({ width: props.size, height: props.size })
              .prop('bbWidth', props.size)
              .prop('bbHeight', props.size)
              .children(
                slots.map((slot) =>
                  vector
                    .key(String(slot.key))
                    .prop('d', slot.d)
                    .prop('opacity', slot.visible ? 1 : 0)
                    .prop('stroke', stroked ? fg : 'none')
                    .prop('strokeWidth', stroked ? props.strokeWidth : 0)
                    .prop('fill', stroked ? 'none' : fg),
                ),
              ),
          ),
        props.showLabel && h.text.style(s.label.text).children(label),
      );
  },
});

/** A toggle button whose icon morphs between SVG glyph states. */
export function ixIconMorph<M>(h: ThemedH<M>, options: IxIconMorphOptions<M>) {
  return IxIconMorphControl(h, {
    key: options.key,
    props: {
      ...(options.preset === undefined ? {} : { preset: options.preset }),
      ...(options.glyphs === undefined ? {} : { glyphs: options.glyphs }),
      ...(options.mode === undefined ? {} : { mode: options.mode }),
      ...(options.labels === undefined ? {} : { labels: options.labels }),
      ...(options.active === undefined ? {} : { active: options.active }),
      ...(options.defaultActive === undefined ? {} : { defaultActive: options.defaultActive }),
      size: options.size ?? 20,
      strokeWidth: options.strokeWidth ?? 1.75,
      showLabel: options.showLabel ?? false,
      semantics: options.semantics ?? 'pressed',
      disabled: options.disabled ?? false,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      ActiveChanged: ({ index }) => options.onActiveChange?.(index),
    },
  });
}
