import * as Native from '@effect/ui-native/Native';
import { Button } from '@repo/design-system/ui/native/button';
import { IxDropdown } from '@repo/design-system/ui/native/ix-dropdown';
import { IxPopover } from '@repo/design-system/ui/native/ix-popover';
import { IxTooltip, IxTooltipGroup } from '@repo/design-system/ui/native/ix-tooltip-group';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import { Schema } from 'effect';
import { UiSchema } from 'effect/ui';

import { copy } from '@/src/gallery-copy';

const plans = [
  { value: 'studio', label: 'Studio', hint: '450 sq ft' },
  { value: 'one', label: 'One bedroom', hint: '640 sq ft' },
  { value: 'two', label: 'Two bedroom', hint: '940 sq ft' },
  { value: 'three', label: 'Three bedroom', hint: '1,210 sq ft', disabled: true },
  { value: 'loft', label: 'Loft', hint: '780 sq ft' },
];

const parking = [
  { value: 'none', label: 'No parking' },
  { value: 'covered', label: 'Covered space' },
  { value: 'garage', label: 'Garage' },
];

const TooltipDemoMessage = UiSchema.TaggedEnum({
  WarmChanged: { warm: Schema.Boolean },
});

const TooltipGroupDemo = Native.component({
  name: 'NativeIxTooltipGroupGalleryDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ warm: Schema.Boolean }),
  message: TooltipDemoMessage,
}).make({
  init: () => ({ warm: false }),
  update: {
    WarmChanged: ($, { warm }) => $.evolve({ warm }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      IxTooltipGroup(h, {
        key: 'group',
        onWarmChange: (warm) => TooltipDemoMessage.WarmChanged({ warm }),
        children: (tip) =>
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
            tip({
              key: 'bold',
              label: 'Bold',
              children: Button(h, { label: 'Bold', variant: 'outline' }),
            }),
            tip({
              key: 'italic',
              label: 'Italic text style',
              children: Button(h, { label: 'Italic', variant: 'outline' }),
            }),
            tip({
              key: 'underline',
              label: 'Underline',
              children: Button(h, { label: 'Underline', variant: 'outline' }),
            }),
          ),
      }),
      h.text.style({ color: h.reads.theme.fgMuted }).children(`warm ${model.warm}`),
      IxTooltip(h, {
        key: 'solo',
        label: 'Below the trigger',
        side: 'bottom',
        children: Button(h, { label: 'Solo', variant: 'outline' }),
      }),
    ),
});

const DropdownDemoMessage = UiSchema.TaggedEnum({
  PlanChanged: { value: Schema.String },
  ParkingChanged: { value: Schema.String },
});

const DropdownDemo = Native.component({
  name: 'NativeIxDropdownGalleryDemo',
  reads: nativeThemeReads,
  model: Schema.Struct({ plan: Schema.String, parking: Schema.String }),
  message: DropdownDemoMessage,
}).make({
  init: () => ({ plan: 'one', parking: 'none' }),
  update: {
    PlanChanged: ($, { value }) => $.evolve({ plan: value }),
    ParkingChanged: ($, { value }) => $.evolve({ parking: value }),
  },
  view: (h, model) =>
    h.view.style({ flexDirection: 'column', gap: 16 }).children(
      h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }).children(
        IxDropdown(h, {
          key: 'plan',
          label: 'Floor plan',
          items: plans,
          value: model.plan,
          onChange: (value) => DropdownDemoMessage.PlanChanged({ value }),
        }),
        IxDropdown(h, {
          key: 'parking',
          label: 'Parking',
          items: parking,
          defaultValue: 'covered',
          onChange: (value) => DropdownDemoMessage.ParkingChanged({ value }),
        }),
        IxDropdown(h, { key: 'pets', label: 'Pets', items: parking, disabled: true }),
      ),
      h.text
        .style({ color: h.reads.theme.fgMuted })
        .children(`plan ${model.plan}, parking ${model.parking}`),
      IxDropdown(h, {
        key: 'amenities',
        label: 'Amenities',
        items: [],
        emptyLabel: 'No amenities listed',
      }),
    ),
});

export function galleryIxPopups<M>(h: ThemedH<M>) {
  return {
    'ix-popover': () =>
      h.view.style({ flexDirection: 'column', gap: 16 }).children(
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }).children(
          IxPopover(h, {
            key: 'unit',
            label: 'Unit details',
            trigger: copy(h, 'Unit 204'),
            triggerLabel: 'Unit 204',
            children: h.view
              .style({ flexDirection: 'column', gap: 8 })
              .children(
                h.text.style({ color: h.reads.theme.fg, fontWeight: '600' }).children('Unit 204'),
                h.text
                  .style({ color: h.reads.theme.fgMuted })
                  .children('Two bedrooms, 940 sq ft, available August 1.'),
                Button(h, { label: 'Save to shortlist', variant: 'outline', size: 'sm' }),
              ),
          }),
          IxPopover(h, {
            key: 'hours',
            label: 'Hours',
            side: 'left',
            align: 'end',
            trigger: copy(h, 'Hours (left)'),
            triggerLabel: 'Hours (left)',
            defaultOpen: true,
            children: h.text
              .style({ color: h.reads.theme.fgMuted })
              .children('Open daily, 10am to 5pm.'),
          }),
        ),
        h.text
          .style({ color: h.reads.theme.fgMuted })
          .children('Tap outside or press back to dismiss a popover.'),
      ),
    'ix-tooltip-group': () => TooltipGroupDemo(h, {}),
    'ix-dropdown': () => DropdownDemo(h, {}),
  };
}
