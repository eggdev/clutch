import { Pressable } from '@effect/ui-native/kit';
import { withAlpha } from '@repo/design-system/ui/block-colors';
import {
  KANBAN_COLUMNS,
  KANBAN_LABEL_TONES,
  KANBAN_PEOPLE,
  KANBAN_TONE_COLORS,
} from '@repo/design-system/ui/block-kanban-board-data';
import type { KanbanCard } from '@repo/design-system/ui/block-kanban-board-data';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Calendar, ListTree } from 'lucide';

export function nativeKanbanModeSwitch<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  mode: 'status' | 'lanes',
  onChange: (next: 'status' | 'lanes') => M,
) {
  const chrome = blockChrome(theme);
  const options = [
    { value: 'status' as const, label: 'Status' },
    { value: 'lanes' as const, label: 'Swimlanes' },
  ];
  return h.view
    .prop('accessible', true)
    .prop('accessibilityLabel', 'Group cards by')
    .style(chrome.picker.view)
    .children(
      ...options.map((opt) => {
        const active = opt.value === mode;
        return Pressable(h, {
          onPress: onChange(opt.value),
        })
          .style({
            ...chrome.pickerItem.view,
            ...(active ? chrome.pickerItemOn.view : {}),
          })
          .key(opt.value)
          .prop('accessibilityLabel', opt.label)
          .prop('accessibilityState', { selected: active })
          .children(
            h.text
              .style({
                ...chrome.pickerLabel.text,
                ...(active ? chrome.pickerLabelOn.text : {}),
              })
              .children(opt.label),
          );
      }),
    );
}

export function nativeKanbanCard<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  card: KanbanCard,
  onOpen: (id: string) => M,
) {
  const sp = nativeMetrics.spacing;
  const tone = KANBAN_LABEL_TONES[card.label] ?? 'blue';
  const dotColor = nativeColor(KANBAN_TONE_COLORS[tone]);
  const owner = KANBAN_PEOPLE[card.owner];
  const ownerTone = owner === undefined ? KANBAN_TONE_COLORS.blue : KANBAN_TONE_COLORS[owner.tone];
  const colTitle = KANBAN_COLUMNS.find((c) => c.id === card.status)?.title ?? card.status;

  return Pressable(h, {
    onPress: onOpen(card.id),
  })
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      borderRadius: sp * 2,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: sp * 3,
    })
    .prop('accessibilityLabel', `${card.id}, ${card.title}, in ${colTitle}, due ${card.due}`)
    .children(
      h.view
        .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 12,
              fontWeight: '500',
              color: theme.fgMuted,
            })
            .children(card.id),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            h.view.style({
              width: 8,
              height: 8,
              borderRadius: nativeMetrics.radiusPill,
              backgroundColor: dotColor,
            }),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
              .children(card.label),
          ),
        ),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 14,
          fontWeight: '500',
          color: theme.fg,
        })
        .children(card.title),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
          .children(
            Icon(h, { icon: Calendar, size: 12, color: theme.fgMuted }),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
              .children(card.due),
          ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
          .children(
            Icon(h, { icon: ListTree, size: 12, color: theme.fgMuted }),
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
              .children(`${card.done}/${card.subtasks}`),
          ),
        h.view
          .style({
            borderRadius: nativeMetrics.radiusPill,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
            paddingHorizontal: 6,
          })
          .children(
            h.text
              .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 11, color: theme.fgMuted })
              .children(`${card.points} pt`),
          ),
        owner === undefined
          ? undefined
          : h.view
              .style({
                marginLeft: 'auto',
                width: 24,
                height: 24,
                borderRadius: nativeMetrics.radiusPill,
                borderWidth: 2,
                borderStyle: 'solid',
                borderColor: nativeColor(ownerTone),
                backgroundColor: nativeColor(withAlpha(ownerTone, 0.18)),
                alignItems: 'center',
                justifyContent: 'center',
              })
              .children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 11,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(owner.initials),
              ),
      ),
    );
}

export function nativeKanbanDialogContent<M>(
  h: ThemedH<M>,
  theme: NativePalette,
  card: KanbanCard,
) {
  const sp = nativeMetrics.spacing;
  const colTitle = KANBAN_COLUMNS.find((c) => c.id === card.status)?.title ?? card.status;
  const owner = KANBAN_PEOPLE[card.owner];
  const fields: ReadonlyArray<readonly [string, string]> = [
    ['Reference', card.id],
    ['Column', colTitle],
    ['Label', card.label],
    ['Due', card.due],
    ['Subtasks', `${card.done} of ${card.subtasks} done`],
    ['Owner', owner === undefined ? card.owner : owner.name],
  ];
  return h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
    ...fields.map(([term, value]) =>
      h.view
        .key(`d-${term}`)
        .style({ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' })
        .children(
          h.text
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
            .children(term),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 13,
              fontWeight: '500',
              color: theme.fg,
            })
            .children(value),
        ),
    ),
  );
}
