import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  defaultFineTuneTarget,
  defaultFineTuneType,
  defaultFineTuneTypeOptions,
  fineTuneFields,
  fineTuneLayouts,
} from '@repo/design-system/ui/fine-tune-card-options';
import type {
  FineTuneCardOptions,
  FineTuneFieldName,
  FineTuneLayout,
} from '@repo/design-system/ui/fine-tune-card-options';
import {
  FineTuneMessage,
  fineTuneCardSpec,
  fineTuneCardState,
  isFineTuneEdited,
} from '@repo/design-system/ui/fine-tune-card-state';
import { fineTuneCard } from '@repo/design-system/ui/native/styles/fine-tune-card';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const layoutLabels: Record<FineTuneLayout, string> = {
  row: 'Row',
  col: 'Col',
  grid: 'Grid',
};

const Control = Native.component({ ...fineTuneCardSpec, reads: nativeThemeReads }).make({
  ...fineTuneCardState,
  view: (h, model) => {
    const { target, typeOptions, className } = h.props;
    const { layout, width, height, radius, opacity, menuOpen, typeValue, applied } = model;
    const edited = isFineTuneEdited(model);
    const s = fineTuneCard(h.reads.theme);
    let statusText = 'Adjust';
    if (applied) {
      statusText = 'Applied';
    } else if (edited) {
      statusText = 'Edited';
    }
    const field = (name: FineTuneFieldName, value: number) => {
      const spec = fineTuneFields[name];
      const active = value !== spec.start;
      return h.view
        .key(name)
        .style({ ...s.field.view, ...(active && s.fieldActive.view) })
        .children(
          h.text
            .prop('accessible', true)
            .prop('accessibilityRole', 'adjustable')
            .prop('accessibilityLabel', spec.label)
            .prop('accessibilityValue', { min: spec.min, max: spec.max, now: value })
            .style(s.scrubLabel.text)
            .children(spec.label),
          Pressable(h, { onPress: FineTuneMessage.Nudged({ field: name, delta: -1 }) })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Decrease ${spec.label}`)
            .style(s.stepBtn.view)
            .children(h.text.style(s.stepBtn.text).children('\u2212')),
          h.input
            .value(String(value))
            .prop('accessibilityLabel', `${spec.label} value`)
            .style({ ...s.fieldInput.view, ...s.fieldInput.text })
            .on('input', ({ value: raw }: { value: string }) =>
              FineTuneMessage.Typed({ field: name, raw }),
            ),
          Pressable(h, { onPress: FineTuneMessage.Nudged({ field: name, delta: 1 }) })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Increase ${spec.label}`)
            .style(s.stepBtn.view)
            .children(h.text.style(s.stepBtn.text).children('+')),
          spec.suffix === '' ? null : h.text.style(s.suffix.text).children(spec.suffix),
        );
    };
    const actionBtn = (
      message: typeof FineTuneMessage.Type,
      label: string,
      viewStyle: object,
      textStyle: object,
      disabled = false,
    ) =>
      Pressable(h, { onPress: message, props: { disabled } })
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { disabled })
        .style({ ...s.action.view, ...viewStyle, ...(disabled && s.disabled.view) })
        .children(h.text.style({ ...s.action.text, ...textStyle }).children(label));
    return h.view
      .prop('className', className)
      .style(s.root.view)
      .children(
        h.view.style(s.header.view).children(
          h.text.style(s.target.text).children(target),
          h.view
            .prop('accessibilityLiveRegion', 'polite')
            .style(s.status.view)
            .children(
              h.text
                .style(edited || applied ? s.statusEdited.text : s.statusAdjust.text)
                .children(statusText),
            ),
        ),
        h.view.style(s.section.view).children(
          h.text.style(s.sectionTitle.text).children('Layout'),
          h.view.style(s.tabs.view).children(
            fineTuneLayouts.map((value) => {
              const active = layout === value;
              return Pressable(h, { onPress: FineTuneMessage.LayoutChanged({ value }) })
                .key(value)
                .prop('accessible', true)
                .prop('accessibilityRole', 'tab')
                .prop('accessibilityLabel', `${value} layout`)
                .prop('accessibilityState', { selected: active })
                .style({ ...s.tab.view, ...(active && s.tabActive.view) })
                .children(
                  h.text
                    .style({ ...s.tab.text, ...(active && s.tabActive.text) })
                    .children(layoutLabels[value]),
                );
            }),
          ),
          h.view.style(s.gridRow.view).children(field('width', width), field('height', height)),
          h.view.style(s.gridRow.view).children(field('radius', radius), field('opacity', opacity)),
        ),
        h.view.style(s.typeRow.view).children(
          h.text.style(s.typeLabel.text).children('Type'),
          Pressable(h, { onPress: FineTuneMessage.MenuToggled() })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Type: ${typeValue}`)
            .prop('accessibilityState', { expanded: menuOpen })
            .style({ ...s.typeTrigger.view, ...(menuOpen && s.typeTriggerOpen.view) })
            .children(
              h.text
                .style({
                  ...s.typeTrigger.text,
                  ...(typeValue === defaultFineTuneType && s.typePlaceholder.text),
                })
                .children(typeValue),
              h.text.style(s.typeLabel.text).children(menuOpen ? '\u25B4' : '\u25BE'),
            ),
        ),
        menuOpen
          ? h.view
              .key('menu')
              .style(s.menu.view)
              .children(
                typeOptions.map((item) =>
                  Pressable(h, { onPress: FineTuneMessage.TypePicked({ item }) })
                    .key(item)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', item)
                    .style({ ...s.menuItem.view, ...(item === typeValue && s.menuItemActive.view) })
                    .children(
                      h.text
                        .style({
                          ...s.menuItem.text,
                          ...(item === typeValue && s.menuItemActive.text),
                        })
                        .children(item),
                    ),
                ),
              )
          : null,
        h.view
          .style(s.footer.view)
          .children(
            actionBtn(FineTuneMessage.ResetPressed(), 'Reset', {}, {}, !edited && !applied),
            actionBtn(
              FineTuneMessage.ApplyPressed(),
              applied ? 'Applied' : 'Apply',
              applied ? s.applied.view : s.primary.view,
              applied ? s.applied.text : s.primary.text,
            ),
          ),
      );
  },
});

/**
 * Compact interactive inspector where the user or agent fine-tunes layout,
 * numeric dimensions, and type, then resets or applies the parameters.
 */
export function FineTuneCard<M>(h: ThemedH<M>, options: FineTuneCardOptions<M> = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      target: options.target ?? defaultFineTuneTarget,
      typeOptions: options.typeOptions ?? defaultFineTuneTypeOptions,
      ...(options.className === undefined ? {} : { className: options.className }),
    },
    onEmit: {
      Applied: (values) => options.onApply?.(values),
      Reset: () => options.onReset?.(),
    },
  });
}
