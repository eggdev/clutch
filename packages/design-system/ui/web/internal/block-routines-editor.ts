import {
  DAYS,
  REPEATS,
  minuteTime,
  nextRunText,
  parseTime,
} from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import { RoutinesMessage as Message } from '@repo/design-system/ui/block-agent-routines-state';
import { blockAgentRoutines as styles } from '@repo/design-system/ui/styles/block-agent-routines';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { PillTabs, agentButton, css } from '@repo/design-system/ui/web/internal/agent-kit';
import { FocusOnMount } from '@repo/design-system/ui/web/internal/inline-edit-focus';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

type H = Html.H<typeof Message.Type>;

const input = (h: H, ...extra: ReadonlyArray<stylex.StyleXStyles>) =>
  h.input.class(stylex.props(textField.field, styles.input, ...extra).className ?? '');

/** Enter and Escape both close the editor. */
const done = (id: number) => (e: { readonly key: string }) =>
  e.key === 'Enter' || e.key === 'Escape' ? Message.Open({ id }) : undefined;

const typed = ({ value }: { readonly value: string }) => value;

/** The editor under a routine: its name, how often it repeats, the day and the time. */
export const routineEditor = (h: H, r: Routine) => {
  const s = r.schedule;
  const close = done(r.id);
  const label = (text: string, forId: string) =>
    h.label.attr('for', forId).class(css(styles.fieldLabel)).children(text);
  return h.div
    .key(`editor-${r.id}`)
    .class(css(styles.editor))
    .children(
      h.div.class(css(styles.field)).children(
        label('Name', `routine-name-${r.id}`),
        input(h, styles.nameInput)
          .attr('id', `routine-name-${r.id}`)
          .attr('autocomplete', 'off')
          .value(r.name)
          .onMount(FocusOnMount({}))
          .on('input', (e: { readonly value: string }) =>
            Message.Rename({ id: r.id, value: typed(e) }),
          )
          .on('keydown', close, { preventDefault: true }),
      ),
      h.div.class(css(styles.field)).children(
        h.p.class(css(styles.fieldLabel)).children('Repeats'),
        PillTabs(h, {
          key: `routine-repeat-${r.id}`,
          label: 'Repeats',
          value: s.repeat,
          tabs: REPEATS.map((o) => ({ value: o.value, label: o.label })),
          onChange: (v) => Message.Repeat({ id: r.id, value: v }),
          bar: styles.radios,
          raised: true,
        }),
      ),
      s.repeat === 'weekly'
        ? h.div.class(css(styles.field)).children(
            h.p.class(css(styles.fieldLabel)).children('Day'),
            PillTabs(h, {
              key: `routine-day-${r.id}`,
              label: 'Day',
              value: String(s.day),
              tabs: DAYS.map((d, i) => ({ value: String(i), label: d })),
              onChange: (v) => Message.Day({ id: r.id, value: Number(v) }),
              bar: styles.radios,
              raised: true,
            }),
          )
        : null,
      h.div.class(css(styles.field)).children(
        label(s.repeat === 'hourly' ? 'Minute past the hour' : 'Time', `routine-time-${r.id}`),
        s.repeat === 'hourly'
          ? input(h, styles.minuteInput)
              .attr('id', `routine-time-${r.id}`)
              .attr('type', 'number')
              .attr('min', '0')
              .attr('max', '59')
              .value(String(parseTime(s.time)[1]))
              .on('input', (e: { readonly value: string }) =>
                Message.Time({ id: r.id, value: minuteTime(typed(e)) }),
              )
              .on('keydown', close, { preventDefault: true })
          : input(h, styles.timeInput)
              .attr('id', `routine-time-${r.id}`)
              .attr('type', 'time')
              .value(s.time)
              .on('input', (e: { readonly value: string }) =>
                typed(e) === '' ? undefined : Message.Time({ id: r.id, value: typed(e) }),
              )
              .on('keydown', close, { preventDefault: true }),
      ),
      h.div.class(css(styles.editorFoot)).children(
        h.p.class(css(styles.nextRun)).children(nextRunText(r)),
        agentButton(h, { variant: 'primary', height: 9, pad: 3.5, extra: [styles.square] })
          .on('click', Message.Open({ id: r.id }))
          .children('Done'),
      ),
    );
};
