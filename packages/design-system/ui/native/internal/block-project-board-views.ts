import { Pressable } from '@effect/ui-native/kit';
import { withAlpha } from '@repo/design-system/ui/block-colors';
import {
  PEOPLE,
  STAGES,
  TAGS,
  TEAM,
  TONE_COLOR,
} from '@repo/design-system/ui/block-project-board-data';
import type { BoardPerson, BoardTask } from '@repo/design-system/ui/block-project-board-data';
import { BlockProjectBoardMessage as Message } from '@repo/design-system/ui/block-project-board-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowLeft, ArrowRight, Calendar, MessageSquare } from 'lucide';

export type BoardMessage = typeof Message.Type;

function nativeInitials<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  person: BoardPerson,
  overlap = false,
) {
  const sp = nativeMetrics.spacing;
  const toneColor = TONE_COLOR[person.tone];
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', person.name)
    .style({
      width: sp * 7,
      height: sp * 7,
      borderRadius: nativeMetrics.radiusPill,
      borderWidth: 2,
      borderStyle: 'solid',
      borderColor: nativeColor(toneColor),
      backgroundColor: nativeColor(withAlpha(toneColor, 0.18)),
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: overlap ? -6 : 0,
    })
    .children(
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textCaption,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(person.initials),
    );
}

export function nativeAvatarRow<M>(h: ThemedH<M>, theme: NativePalette) {
  const sp = nativeMetrics.spacing;
  const shown = TEAM.slice(0, 4);
  const more = TEAM.length - 4;
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', TEAM.map((p) => p.name).join(', '))
    .style({ flexDirection: 'row', alignItems: 'center' })
    .children(
      shown.map((p, index) => nativeInitials(h, theme, p, index > 0).key(`row-${p.id}`)),
      more > 0
        ? h.view
            .key('row-more')
            .style({
              width: sp * 7,
              height: sp * 7,
              borderRadius: nativeMetrics.radiusPill,
              borderWidth: 2,
              borderStyle: 'solid',
              borderColor: theme.line,
              backgroundColor: theme.surface,
              alignItems: 'center',
              justifyContent: 'center',
              marginLeft: -6,
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontWeight: '500',
                  color: theme.fgMuted,
                })
                .children(`+${more}`),
            )
        : undefined,
    );
}

export function nativePillSwitch<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  value: string,
  onChange: (next: string) => M,
) {
  const sp = nativeMetrics.spacing;
  const options = [
    { value: 'all', label: 'All work' },
    { value: 'mine', label: 'My work' },
  ] as const;

  return h.view
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', 'Show')
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: nativeMetrics.radiusPill,
      backgroundColor: theme.press,
    })
    .children(
      options.map((o) => {
        const on = value === o.value;
        return Pressable(h, { onPress: onChange(o.value) })
          .key(o.value)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', o.label)
          .prop('accessibilityState', { checked: on })
          .style({
            paddingHorizontal: sp * 3.5,
            paddingVertical: sp * 1.5,
            borderRadius: nativeMetrics.radiusPill,
            backgroundColor: on ? theme.bg : 'transparent',
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '500',
                color: on ? theme.fg : theme.fgMuted,
              })
              .children(o.label),
          );
      }),
    );
}

function nativeMoveButton(
  h: ThemedH<BoardMessage>,
  theme: NativePalette,
  task: BoardTask,
  dir: -1 | 1,
) {
  const target = task.stage + dir;
  const disabled = target < 0 || target >= STAGES.length;
  let label = `Move "${task.title}" to ${STAGES[target]}`;
  if (disabled) {
    label = dir < 0 ? 'Already in the first stage' : 'Already done';
  }
  return Button(h, {
    variant: 'ghost',
    size: 'icon-sm',
    disabled,
    onPress: Message.Moved({ id: task.id, dir }),
  })
    .key(`${task.id}-${dir}`)
    .prop('accessibilityLabel', label)
    .children(
      Icon(h, {
        icon: dir < 0 ? ArrowLeft : ArrowRight,
        size: 16,
        color: disabled ? theme.fgMuted : theme.fg,
      }),
    );
}

export function nativeTaskCard(h: ThemedH<BoardMessage>, theme: NativePalette, task: BoardTask) {
  const sp = nativeMetrics.spacing;
  const tone = TAGS[task.tag] ?? 'blue';
  const doneTask = task.stage === STAGES.length - 1;
  const owner = PEOPLE[task.owner];

  return h.view
    .key(task.id)
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: sp * 3,
    })
    .children(
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            h.view.style({
              width: sp * 2,
              height: sp * 2,
              borderRadius: nativeMetrics.radiusPill,
              backgroundColor: nativeColor(TONE_COLOR[tone]),
            }),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(task.tag),
          ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
            Icon(h, { icon: Calendar, size: 14, color: theme.fgMuted }),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(task.date),
          ),
        ),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textLabel,
          fontWeight: '500',
          color: doneTask ? theme.fgMuted : theme.fg,
          ...(doneTask ? { textDecorationLine: 'line-through' } : {}),
        })
        .children(task.title),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
        owner ? nativeInitials(h, theme, owner) : undefined,
        h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
          Icon(h, { icon: MessageSquare, size: 14, color: theme.fgMuted }),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textCaption,
              color: theme.fgMuted,
            })
            .children(String(task.comments)),
        ),
        h.view
          .style({ marginLeft: 'auto', flexDirection: 'row', gap: 2 })
          .children(nativeMoveButton(h, theme, task, -1), nativeMoveButton(h, theme, task, 1)),
      ),
    );
}

export function nativeAddForm(h: ThemedH<BoardMessage>, theme: NativePalette, draft: string) {
  const sp = nativeMetrics.spacing;
  return h.view
    .key('add-form')
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      borderRadius: sp * 3,
      borderWidth: 1,
      borderStyle: 'dashed',
      borderColor: theme.line,
      padding: sp * 2,
    })
    .children(
      Input(h, {})
        .prop('accessibilityLabel', 'New task title')
        .prop('placeholder', 'What needs doing?')
        .value(draft)
        .on('input', ({ value }) => Message.EditedDraft({ value })),
      h.view.style({ flexDirection: 'row', justifyContent: 'flex-end', gap: sp * 2 }).children(
        Button(h, {
          variant: 'ghost',
          size: 'sm',
          onPress: Message.ClosedAdd(),
        }).children('Done'),
        Button(h, {
          size: 'sm',
          disabled: draft.trim() === '',
          onPress: Message.Added(),
        })
          .prop('accessibilityLabel', 'Add')
          .children('Add'),
      ),
    );
}
