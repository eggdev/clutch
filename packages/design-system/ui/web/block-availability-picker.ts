import { toneColors } from '@repo/design-system/ui/agent-kit';
import {
  BUSY_BORDER,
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
import { blockAvailabilityPicker as s } from '@repo/design-system/ui/styles/block-availability-picker';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockAvailabilityPickerWeb as web } from '@repo/design-system/ui/web/internal/block-availability-picker.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  ChoiceControl,
  choiceNavigation,
} from '@repo/design-system/ui/web/internal/choice-control';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CircleCheck, Clock, Globe } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

const Control = Html.component(blockAvailabilityPickerSpec).make({
  ...blockAvailabilityPickerState,
  view: (h, model) => {
    const { day, busy, people, chosen } = blockAvailabilityPickerView(model);
    const green = toneColors.green.solid;

    const avatars = h.span
      .attr('role', 'img')
      .attr('aria-label', INVITEES.map((p) => p.name).join(', '))
      .class(css(s.avatars))
      .children(
        INVITEES.map((person, i) =>
          h.span
            .key(`avatar-${person.id}`)
            .attr('aria-hidden', 'true')
            .attr('title', person.name)
            .class(css(s.avatar, i > 0 && s.avatarOverlap, web.avatarRing))
            .style({ borderColor: toneColors[person.tone].solid })
            .children(
              h.span
                .class(css(s.avatarWash))
                .style({ backgroundColor: toneColors[person.tone].solid }),
              h.span
                .class(css(s.avatarText, web.tight))
                .style({ position: 'relative' })
                .children(person.initials),
            ),
        ),
      );

    const dayRadio = (
      p: Parameters<Parameters<typeof ChoiceControl>[1]['view']>[0],
      d: (typeof DAYS)[number],
      i: number,
    ) => {
      const on = i === model.day;
      const open = openSlots(d);
      return p
        .button(h.button, String(i), false)
        .key(`day-${i}`)
        .attrs({
          type: 'button',
          role: 'radio',
          'aria-checked': on ? 'true' : 'false',
          'aria-label': dayLabel(d),
          'data-choice-item': '',
          'data-state': on ? 'checked' : 'unchecked',
          tabindex: on ? '0' : '-1',
        })
        .class(css(s.day, on && s.dayOn, web.radio, blockChromeWeb.interactive))
        .children(
          h.span.class(css(s.dayShort)).children(d.short),
          h.span.class(css(s.dayNum)).children(String(d.num)),
          h.span
            .class(css(s.dayOpen, web.tabular))
            .style(open > 0 ? { color: green } : {})
            .children(`${open} open`),
        );
    };

    const slotRadio = (
      p: Parameters<Parameters<typeof ChoiceControl>[1]['view']>[0],
      bits: string,
      i: number,
    ) => {
      const on = i === model.slot;
      const free = INVITEES.length - busyCount(bits);
      const everyone = free === INVITEES.length;
      return p
        .button(h.button, String(i), false)
        .key(`slot-${model.day}-${i}`)
        .attrs({
          type: 'button',
          role: 'radio',
          'aria-checked': on ? 'true' : 'false',
          'aria-label': slotLabel(bits, i),
          'data-choice-item': '',
          'data-state': on ? 'checked' : 'unchecked',
          tabindex: on ? '0' : '-1',
        })
        .class(css(s.slot, web.radio, blockChromeWeb.interactive))
        .children(
          on ? h.span.attr('aria-hidden', 'true').class(css(s.slotRing)) : '',
          h.span.class(css(s.slotTime, web.tabular, web.nowrap)).children(range(i)),
          h.span
            .class(css(s.slotFree, web.truncate))
            .style(everyone ? { color: green } : {})
            .children(everyone ? 'Everyone free' : `${free} of ${INVITEES.length} free`),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(s.bars))
            .children(
              INVITEES.map((person, k) => {
                const isFree = bits[k] === 'f';
                return h.span
                  .key(`bar-${k}`)
                  .attr('title', `${person.name}: ${isFree ? 'free' : 'busy'}`)
                  .class(css(s.bar, !isFree && s.barBusy))
                  .style(
                    isFree
                      ? { backgroundColor: toneColors[person.tone].solid }
                      : { borderColor: BUSY_BORDER },
                  );
              }),
            ),
        );
    };

    const group = <K extends string>(
      key: K,
      label: string,
      layout: stylex.StyleXStyles,
      value: number,
      pick: (index: number) => typeof Message.Type,
      items: (
        p: Parameters<Parameters<typeof ChoiceControl>[1]['view']>[0],
      ) => ReadonlyArray<ReturnType<typeof slotRadio>>,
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
          h.div
            .attrs({
              role: 'radiogroup',
              'aria-label': label,
              'data-choice-group': '',
              tabindex: '0',
            })
            .class(css(layout, web.group))
            .onMount(choiceNavigation({ mode: 'radio' }))
            .children(items(p)),
      });

    return h.section
      .attr('aria-label', 'Treatment plan review: meeting time picker')
      .class(css(blockChrome.card, s.shell), h.props.className)
      .children(
        h.header
          .class(css(s.header))
          .children(
            h.div
              .class(css(s.headLead))
              .children(
                h.h2.class(css(s.title)).children('Treatment plan review'),
                h.p
                  .class(css(s.facts))
                  .children(
                    h.span
                      .class(css(s.fact))
                      .children(Icon(h, { icon: Clock, size: 16 }), `${MINUTES} minutes`),
                    h.span
                      .class(css(s.fact))
                      .children(Icon(h, { icon: Globe, size: 16 }), 'London time'),
                  ),
              ),
            avatars,
          ),
        group(
          'availability-day',
          'Day',
          s.days,
          model.day,
          (index) => Message.PickedDay({ day: index }),
          (p) => DAYS.map((d, i) => dayRadio(p, d, i)),
        ),
        h.div.class(css(s.dateRow)).children(
          h.h3.class(css(s.dateTitle)).children(`${day.long}, ${day.date}`),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(s.legend))
            .children(
              h.span
                .class(css(s.legendItem))
                .children(
                  h.span.class(css(s.legendFree)).style({ backgroundColor: green }),
                  'Free',
                ),
              h.span
                .class(css(s.legendItem))
                .children(
                  h.span.class(css(s.legendBusy)).style({ borderColor: BUSY_BORDER }),
                  'Busy',
                ),
            ),
        ),
        group(
          `availability-times-${model.day}`,
          `Times on ${day.long}`,
          s.times,
          model.slot,
          (index) => Message.PickedSlot({ slot: index }),
          (p) => day.slots.map((bits, i) => slotRadio(p, bits, i)),
        ),
        h.footer.class(css(s.footer)).children(
          h.p
            .attr('role', 'status')
            .class(css(s.status))
            .children(
              model.confirmed
                ? Icon(h, {
                    icon: CircleCheck,
                    size: 16,
                    color: green,
                    className: css(web.noShrink),
                  })
                : '',
              h.span
                .class(css(s.statusText))
                .children(
                  h.span
                    .class(css(s.chosen))
                    .children(model.confirmed ? `Invites sent for ${chosen}` : chosen),
                  !model.confirmed && busy > 0
                    ? h.span
                        .key('miss')
                        .class(css(s.miss))
                        .children(`${busy} of ${people} people would miss it`)
                    : '',
                ),
            ),
          h.button
            .attr('type', 'button')
            .disabled(model.confirmed)
            .class(
              css(
                blockChrome.button,
                blockChrome.semibold,
                s.confirm,
                blockChromeWeb.buttonReset,
                blockChromeWeb.interactive,
                blockChromeWeb.nowrap,
                blockChrome.primary,
                model.confirmed && blockChrome.disabled,
                model.confirmed && blockChromeWeb.disabled,
              ),
            )
            .on('click', Message.Confirmed())
            .children(model.confirmed ? 'Confirmed' : 'Confirm time'),
        ),
      );
  },
});

/**
 * Meeting time picker: pick a day and a time slot that suits everyone invited,
 * then confirm it. Each slot shows who is free as one bar per invitee.
 */
export function BlockAvailabilityPicker<M>(
  h: Html.H<M>,
  options: BlockAvailabilityPickerOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
