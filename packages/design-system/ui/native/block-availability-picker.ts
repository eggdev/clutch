import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  BUSY_ALPHA,
  DAYS,
  INVITEES,
  MINUTES,
  busyCount,
  dayLabel,
  openSlots,
  range,
  slotLabel,
} from '@repo/design-system/ui/block-availability-picker-data';
import type { BlockAvailabilityPickerOptions } from '@repo/design-system/ui/block-availability-picker-options';
import {
  BlockAvailabilityPickerMessage as Message,
  blockAvailabilityPickerSpec,
  blockAvailabilityPickerState,
  blockAvailabilityPickerView,
} from '@repo/design-system/ui/block-availability-picker-state';
import { radioProps } from '@repo/design-system/ui/choice-state';
import { icon } from '@repo/design-system/ui/native/icon';
import { ChoiceControl } from '@repo/design-system/ui/native/internal/choice-control';
import {
  blockAvailabilityPicker as blockAvailabilityPickerStyles,
  blockAvailabilityPickerNative,
} from '@repo/design-system/ui/native/styles/block-availability-picker';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, Clock, Globe } from 'lucide';

const Control = Native.component({ ...blockAvailabilityPickerSpec, reads: nativeThemeReads }).make({
  ...blockAvailabilityPickerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockAvailabilityPickerStyles(theme);
    const over = blockAvailabilityPickerNative(theme);
    const chrome = blockChrome(theme);
    const { day, busy, people, chosen } = blockAvailabilityPickerView(model);
    const green = toneColors.green.solid;
    const busyBorder = `${theme.fgMuted}${BUSY_ALPHA}`;
    type Radio = Parameters<Parameters<typeof ChoiceControl>[1]['view']>[0];

    const avatars = h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'image')
      .prop('accessibilityLabel', INVITEES.map((p) => p.name).join(', '))
      .style(own.avatars.view)
      .children(
        INVITEES.map((person, i) =>
          h.view
            .key(`avatar-${person.id}`)
            .style({
              ...own.avatar.view,
              ...(i > 0 && own.avatarOverlap.view),
              borderColor: toneColors[person.tone].solid,
            })
            .children(
              h.view.style({
                ...own.avatarWash.view,
                backgroundColor: toneColors[person.tone].solid,
              }),
              h.text.style(own.avatarText.text).children(person.initials),
            ),
        ),
      );

    const dayRadio = (p: Radio, d: (typeof DAYS)[number], i: number) => {
      const on = i === model.day;
      const open = openSlots(d);
      return p
        .button(h.view, String(i), false)
        .key(`day-${i}`)
        .prop('accessibilityLabel', dayLabel(d))
        .prop('accessibilityState', { checked: on })
        .style({ ...own.day.view, ...over.day.view, ...(on && own.dayOn.view) })
        .children(
          h.text.style(own.dayShort.text).children(d.short),
          h.text.style(own.dayNum.text).children(String(d.num)),
          h.text
            .style({
              ...own.dayOpen.text,
              fontVariant: ['tabular-nums'],
              ...(open > 0 && { color: green }),
            })
            .children(`${open} open`),
        );
    };

    const slotRadio = (p: Radio, bits: string, i: number) => {
      const on = i === model.slot;
      const free = INVITEES.length - busyCount(bits);
      const everyone = free === INVITEES.length;
      return p
        .button(h.view, String(i), false)
        .key(`slot-${model.day}-${i}`)
        .prop('accessibilityLabel', slotLabel(bits, i))
        .prop('accessibilityState', { checked: on })
        .style({ ...own.slot.view, ...over.slot.view })
        .children(
          on && h.view.prop('accessible', false).style(own.slotRing.view),
          h.text
            .style({ ...own.slotTime.text, ...over.slotTime.view, fontVariant: ['tabular-nums'] })
            .children(range(i)),
          h.text
            .style({ ...own.slotFree.text, ...(everyone && { color: green }) })
            .children(everyone ? 'Everyone free' : `${free} of ${INVITEES.length} free`),
          h.view
            .prop('accessible', false)
            .style(own.bars.view)
            .children(
              INVITEES.map((person, k) => {
                const isFree = bits[k] === 'f';
                return h.view.key(`bar-${k}`).style({
                  ...own.bar.view,
                  ...(isFree
                    ? { backgroundColor: toneColors[person.tone].solid }
                    : { ...own.barBusy.view, borderColor: busyBorder }),
                });
              }),
            ),
        );
    };

    const group = (
      key: string,
      label: string,
      layout: globalThis.Record<string, unknown>,
      value: number,
      pick: (index: number) => typeof Message.Type,
      items: (p: Radio) => ReadonlyArray<ReturnType<typeof slotRadio>>,
    ) =>
      ChoiceControl(h, {
        key,
        props: radioProps({ value: String(value) }),
        onEmit: {
          Changed: ({ values }) => {
            const [next] = values;
            return next === undefined ? undefined : pick(Number(next));
          },
        },
        view: (p) =>
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', label)
            .style(layout)
            .children(items(p)),
      });

    const confirmLook = {
      view: {
        ...chrome.button.view,
        ...own.confirm.view,
        ...chrome.primary.view,
        ...(model.confirmed && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome.semibold.text, ...chrome.primary.text },
    };

    return h.view
      .key('availability-picker')
      .prop('accessibilityLabel', 'Treatment plan review: meeting time picker')
      .style({ ...chrome.card.view, ...own.shell.view })
      .children(
        h.view
          .style(own.header.view)
          .children(
            h.view
              .style(own.headLead.view)
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(own.title.text)
                  .children('Treatment plan review'),
                h.view
                  .style(own.facts.view)
                  .children(
                    h.view
                      .style(own.fact.view)
                      .children(
                        icon(h, { icon: Clock, size: 16, color: theme.fgMuted }),
                        h.text.style(own.fact.text).children(`${MINUTES} minutes`),
                      ),
                    h.view
                      .style(own.fact.view)
                      .children(
                        icon(h, { icon: Globe, size: 16, color: theme.fgMuted }),
                        h.text.style(own.fact.text).children('London time'),
                      ),
                  ),
              ),
            avatars,
          ),
        group(
          'availability-day',
          'Day',
          { ...own.days.view, ...over.days.view },
          model.day,
          (index) => Message.PickedDay({ day: index }),
          (p) => DAYS.map((d, i) => dayRadio(p, d, i)),
        ),
        h.view.style(own.dateRow.view).children(
          h.text
            .prop('accessibilityRole', 'header')
            .style(own.dateTitle.text)
            .children(`${day.long}, ${day.date}`),
          h.view
            .prop('accessible', false)
            .style(own.legend.view)
            .children(
              h.view
                .style(own.legendItem.view)
                .children(
                  h.view.style({ ...own.legendFree.view, backgroundColor: green }),
                  h.text.style(own.legendItem.text).children('Free'),
                ),
              h.view
                .style(own.legendItem.view)
                .children(
                  h.view.style({ ...own.legendBusy.view, borderColor: busyBorder }),
                  h.text.style(own.legendItem.text).children('Busy'),
                ),
            ),
        ),
        group(
          `availability-times-${model.day}`,
          `Times on ${day.long}`,
          own.times.view,
          model.slot,
          (index) => Message.PickedSlot({ slot: index }),
          (p) => day.slots.map((bits, i) => slotRadio(p, bits, i)),
        ),
        h.view.style(own.footer.view).children(
          h.view
            .prop('accessible', true)
            .prop('accessibilityLiveRegion', 'polite')
            .style(own.status.view)
            .children(
              model.confirmed && icon(h, { icon: CircleCheck, size: 16, color: green }),
              h.view
                .style(own.statusText.view)
                .children(
                  h.text
                    .style(own.chosen.text)
                    .children(model.confirmed ? `Invites sent for ${chosen}` : chosen),
                  !model.confirmed &&
                    busy > 0 &&
                    h.text
                      .style(own.miss.text)
                      .children(`${busy} of ${people} people would miss it`),
                ),
            ),
          (model.confirmed
            ? h.view
            : Pressable(h, {
                onPress: Message.Confirmed(),
                props: { pressedStyle: { opacity: 0.85 } },
              })
          )
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', model.confirmed ? 'Confirmed' : 'Confirm time')
            .prop('accessibilityState', { disabled: model.confirmed })
            .style(confirmLook.view)
            .children(
              h.text
                .style(confirmLook.text)
                .children(model.confirmed ? 'Confirmed' : 'Confirm time'),
            ),
        ),
      );
  },
});

/**
 * Meeting time picker: pick a day and a time slot that suits everyone invited,
 * then confirm it. Each slot shows who is free as one bar per invitee.
 */
export function blockAvailabilityPicker<M>(
  h: ThemedH<M>,
  options: BlockAvailabilityPickerOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
