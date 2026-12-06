import {
  DAYS,
  REPEATS,
  minuteTime,
  nextRunText,
  parseTime,
} from '@repo/design-system/ui/block-agent-routines-data';
import type { Routine } from '@repo/design-system/ui/block-agent-routines-data';
import { RoutinesMessage as Message } from '@repo/design-system/ui/block-agent-routines-state';
import { PillTabs, TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { blockAgentRoutines } from '@repo/design-system/ui/native/styles/block-agent-routines';
import { textField } from '@repo/design-system/ui/native/styles/text-field';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof Message.Type>;
type Style = Parameters<H['input']['style']>[0];

const input = (h: H, label: string, extra: Style) => {
  const tf = textField(h.reads.theme);
  const s = blockAgentRoutines(h.reads.theme);
  return h.input
    .prop('accessibilityLabel', label)
    .prop('placeholderTextColor', tf.field.placeholderTextColor)
    .prop('autoCorrect', false)
    .style({ ...tf.field.view, ...tf.field.text, ...tf.regular.view, ...s.input.view, ...extra });
};

/** The editor under a routine: its name, how often it repeats, the day and the time. */
export const routineEditor = (h: H, r: Routine) => {
  const s = blockAgentRoutines(h.reads.theme);
  const sched = r.schedule;
  const hourly = sched.repeat === 'hourly';
  const label = (text: string) => h.text.style(s.fieldLabel.text).children(text);
  return h.view
    .key(`editor-${r.id}`)
    .prop('accessibilityLabel', `Edit ${r.name}`)
    .style(s.editor.view)
    .children(
      h.view.style(s.field.view).children(
        label('Name'),
        input(h, 'Name', s.nameInput.view)
          .prop('autoFocus', true)
          .prop('returnKeyType', 'done')
          .prop('submitBehavior', 'blurAndSubmit')
          .value(r.name)
          .on('input', ({ value }: { readonly value: string }) =>
            Message.Rename({ id: r.id, value }),
          )
          .on('submit', () => Message.Open({ id: r.id })),
      ),
      h.view.style(s.field.view).children(
        label('Repeats'),
        PillTabs(h, {
          key: `routine-repeat-${r.id}`,
          label: 'Repeats',
          value: sched.repeat,
          tabs: REPEATS.map((o) => ({ value: o.value, label: o.label })),
          onChange: (v) => Message.Repeat({ id: r.id, value: v }),
          raised: true,
        }),
      ),
      sched.repeat === 'weekly'
        ? h.view.style(s.field.view).children(
            label('Day'),
            PillTabs(h, {
              key: `routine-day-${r.id}`,
              label: 'Day',
              value: String(sched.day),
              tabs: DAYS.map((d, i) => ({ value: String(i), label: d })),
              onChange: (v) => Message.Day({ id: r.id, value: Number(v) }),
              raised: true,
            }),
          )
        : null,
      h.view.style(s.field.view).children(
        label(hourly ? 'Minute past the hour' : 'Time'),
        hourly
          ? input(h, 'Minute past the hour', s.minuteInput.view)
              .prop('keyboardType', 'number-pad')
              .value(String(parseTime(sched.time)[1]))
              .on('input', ({ value }: { readonly value: string }) =>
                Message.Time({ id: r.id, value: minuteTime(value) }),
              )
          : input(h, 'Time', s.timeInput.view)
              .prop('keyboardType', 'numbers-and-punctuation')
              .prop('placeholder', 'HH:MM')
              .value(sched.time)
              .on('input', ({ value }: { readonly value: string }) =>
                Message.Time({ id: r.id, value }),
              ),
      ),
      h.view.style(s.editorFoot.view).children(
        h.text.style(s.nextRun.text).children(nextRunText(r)),
        TextButton(h, {
          label: `Done editing ${r.name}`,
          text: 'Done',
          variant: 'primary',
          onPress: Message.Open({ id: r.id }),
        }),
      ),
    );
};
