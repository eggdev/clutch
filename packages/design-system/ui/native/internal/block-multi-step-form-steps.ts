import { Pressable } from '@effect/ui-native/kit';
import {
  FORM_DAYS,
  FORM_KINDS,
  FORM_PEOPLE,
  FORM_ROOMS,
  FORM_TIMES,
  FORM_VISITS,
} from '@repo/design-system/ui/block-multi-step-form-data';
import { BlockMultiStepFormMessage as Message } from '@repo/design-system/ui/block-multi-step-form-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Input } from '@repo/design-system/ui/native/input';
import { NumberInput } from '@repo/design-system/ui/native/number-input';
import { RadioGroup } from '@repo/design-system/ui/native/radio-group';
import { Select } from '@repo/design-system/ui/native/select';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type FormStepModel = {
  readonly index: number;
  readonly name: string;
  readonly kind: string;
  readonly days: ReadonlyArray<string>;
  readonly opens: string;
  readonly closes: string;
  readonly rooms: number;
  readonly people: number;
  readonly visit: string;
  readonly nameError: string;
  readonly daysError: string;
  readonly hoursError: string;
};

export function renderNativeFormStepBody(
  h: ThemedH<typeof Message.Type>,
  model: FormStepModel,
  summaryRows: ReadonlyArray<readonly [string, string, number]>,
) {
  const { theme } = h.reads;
  const labelStyle = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500' as const,
    color: theme.fg,
  };
  const bodyStyle = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const mutedStyle = { ...bodyStyle, color: theme.fgMuted };
  const errorStyle = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 13,
    lineHeight: 18,
    color: '#ef4444',
  };

  const timeSelect = (name: 'opens' | 'closes', label: string) =>
    h.view
      .key(`select-${name}`)
      .style({ flex: 1, gap: 6 })
      .children(
        h.text.style(labelStyle).children(label),
        Select(h, {
          key: `multi-step-form-${name}`,
          value: model[name],
          onValueChange: (value) =>
            name === 'opens' ? Message.SetOpens({ value }) : Message.SetCloses({ value }),
          items: FORM_TIMES,
          view: (s) => [
            s.trigger({ attrs: { 'aria-label': label } }, s.value()),
            s.content({}, ...FORM_TIMES.map((t) => s.item({ value: t.value }))),
          ],
        }),
      );

  const counter = (
    name: string,
    label: string,
    value: number,
    range: { readonly min: number; readonly max: number },
    set: (n: number) => typeof Message.Type,
  ) =>
    h.view
      .key(`counter-${name}`)
      .style({ gap: 6 })
      .children(
        h.text.style(labelStyle).children(label),
        NumberInput(h, {
          value,
          min: range.min,
          max: range.max,
          variant: 'pill',
          decrementLabel: `Fewer ${label.toLowerCase()}`,
          incrementLabel: `More ${label.toLowerCase()}`,
          onChange: set,
        }),
      );

  switch (model.index) {
    case 0: {
      return h.view
        .key('fields-clinic')
        .style({ gap: 16 })
        .children(
          h.view.style({ gap: 6 }).children(
            h.text.style(labelStyle).children('Clinic name'),
            Input(h)
              .key('name')
              .prop('accessibilityLabel', 'Clinic name')
              .prop('placeholder', 'Harbour Street Physio')
              .style({ height: 42 })
              .value(model.name)
              .on('input', ({ value }) => Message.Named({ value })),
            model.nameError === '' ? undefined : h.text.style(errorStyle).children(model.nameError),
          ),
          h.view
            .key('kind')
            .style({ gap: 8 })
            .children(
              h.text.style(labelStyle).children('Kind of practice'),
              RadioGroup(h, {
                key: 'multi-step-form-kind',
                value: model.kind,
                onValueChange: (value) => Message.PickedKind({ value }),
                attrs: { 'aria-label': 'Kind of practice' },
                view: (g) =>
                  g.root().children(
                    FORM_KINDS.map((k) =>
                      h.view
                        .key(k.value)
                        .style({
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: model.kind === k.value ? theme.accent : theme.line,
                          paddingHorizontal: 12,
                          paddingVertical: 10,
                        })
                        .children(g.item(k.value, { label: k.label })),
                    ),
                  ),
              }),
            ),
        );
    }
    case 1: {
      return h.view
        .key('fields-hours')
        .style({ gap: 16 })
        .children(
          h.view
            .key('days')
            .style({ gap: 8 })
            .children(
              h.text.style(labelStyle).children('Open on'),
              h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
                FORM_DAYS.map((day) => {
                  const on = model.days.includes(day);
                  return h.view
                    .key(day)
                    .style({
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: on ? theme.accent : theme.line,
                      paddingHorizontal: 10,
                      paddingVertical: 6,
                    })
                    .children(
                      Checkbox(h, {
                        key: `multi-step-form-day-${day}`,
                        checked: on,
                        label: day,
                        onCheckedChange: (next) => Message.ToggledDay({ day, on: next }),
                      }),
                    );
                }),
              ),
              model.daysError === ''
                ? undefined
                : h.text.style(errorStyle).children(model.daysError),
            ),
          h.view
            .style({ gap: 6 })
            .children(
              h.view
                .style({ flexDirection: 'row', gap: 12 })
                .children(timeSelect('opens', 'Opens at'), timeSelect('closes', 'Closes at')),
              model.hoursError === ''
                ? undefined
                : h.text.style(errorStyle).children(model.hoursError),
            ),
        );
    }
    case 2: {
      return h.view
        .key('fields-team')
        .style({ gap: 16 })
        .children(
          counter('rooms', 'Treatment rooms', model.rooms, FORM_ROOMS, (value) =>
            Message.SetRooms({ value }),
          ),
          counter('people', 'Practitioners', model.people, FORM_PEOPLE, (value) =>
            Message.SetPeople({ value }),
          ),
          h.view
            .key('visit')
            .style({ gap: 6 })
            .children(
              h.text.style(labelStyle).children('Usual visit length'),
              Select(h, {
                key: 'multi-step-form-visit',
                value: model.visit,
                onValueChange: (value) => Message.SetVisit({ value }),
                items: FORM_VISITS,
                view: (s) => [
                  s.trigger({ attrs: { 'aria-label': 'Usual visit length' } }, s.value()),
                  s.content({}, ...FORM_VISITS.map((v) => s.item({ value: v.value }))),
                ],
              }),
            ),
        );
    }
    default: {
      return h.view
        .key('summary')
        .style({
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.line,
          paddingVertical: 4,
        })
        .children(
          summaryRows.map(([term, value, step]) =>
            h.view
              .key(term)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 10,
                paddingHorizontal: 12,
                paddingVertical: 8,
              })
              .children(
                h.text.style({ ...mutedStyle, width: 105 }).children(term),
                h.text.style({ ...bodyStyle, flex: 1 }).children(value),
                Pressable(h, {
                  onPress: Message.ChangedIndex({ index: step }),
                  props: { pressedStyle: { opacity: 0.7 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Change ${term.toLowerCase()}`)
                  .children(
                    h.text
                      .style({ ...bodyStyle, fontWeight: '600', color: theme.accent })
                      .children('Change'),
                  ),
              ),
          ),
        );
    }
  }
}
