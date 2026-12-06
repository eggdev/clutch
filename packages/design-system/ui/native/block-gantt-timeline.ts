import { Pan } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  GANTT_PEOPLE,
  GANTT_PX_PER_DAY,
  GANTT_ROW_PX,
  GANTT_TODAY,
  GANTT_TOTAL_DAYS,
  GANTT_ZOOMS,
  GANTT_ZOOM_LABEL,
  ganttRangeLabel,
  ganttSnapped,
  ganttTaskRange,
} from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttTask } from '@repo/design-system/ui/block-gantt-timeline-data';
import type { BlockGanttTimelineOptions } from '@repo/design-system/ui/block-gantt-timeline-options';
import {
  BlockGanttTimelineMessage as Message,
  blockGanttTimelineSpec,
  blockGanttTimelineState,
  blockGanttTimelineView,
} from '@repo/design-system/ui/block-gantt-timeline-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeGanttGroupBar,
  nativeGanttNamesCol,
} from '@repo/design-system/ui/native/internal/block-gantt-timeline-parts';
import { ganttArrowsSvg } from '@repo/design-system/ui/native/internal/block-gantt-timeline-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ToggleGroup } from '@repo/design-system/ui/native/toggle-group';
import { RotateCcw, Undo2 } from 'lucide';

const Control = Native.component({ ...blockGanttTimelineSpec, reads: nativeThemeReads }).make({
  ...blockGanttTimelineState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const z = GANTT_PX_PER_DAY[model.zoom];
    const width = GANTT_TOTAL_DAYS * z;
    const { hidden, at, byId, rows, rowOf, overall, ticks, canReset } =
      blockGanttTimelineView(model);
    const draggingId = model.drag?.id;
    const px = (days: number) => days * z;

    const mutedSmall = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textCaption,
      color: theme.fgMuted,
    };

    const bar = (t: GanttTask) => {
      const p = at(t);
      const owner = GANTT_PEOPLE[t.owner];
      const color = owner === undefined ? hueColors.sky : hueColors[owner.hue];
      const dragging = draggingId === t.id;
      return h.view
        .key(`bar-${t.id}`)
        .style({ position: 'relative', height: GANTT_ROW_PX })
        .children(
          Pan(h, {
            onStart: () => Message.DragStarted({ id: t.id, mode: 'move' }),
            onMove: (g) => Message.DragMoved({ days: g.dx / z }),
            onEnd: () => Message.DragEnded(),
            onCancel: () => Message.DragCancelled(),
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop(
              'accessibilityLabel',
              `${t.name}, ${ganttTaskRange(ganttSnapped(p))}, ${t.pct}% done`,
            )
            .style({
              position: 'absolute',
              top: 6,
              left: px(p.start),
              width: px(p.dur),
              height: 24,
              flexDirection: 'row',
              alignItems: 'center',
              overflow: 'hidden',
              borderRadius: sp * 1.5,
              borderWidth: 1,
              borderStyle: 'solid',
              borderColor: nativeColor(withAlpha(color.fill, 0.8)),
              backgroundColor: nativeColor(withAlpha(color.fill, dragging ? 0.35 : 0.2)),
            })
            .children(
              h.view.style({
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: 0,
                width: `${t.pct}%`,
                backgroundColor: nativeColor(withAlpha(color.fill, 0.35)),
              }),
              h.text
                .prop('numberOfLines', 1)
                .style({
                  flex: 1,
                  paddingHorizontal: sp * 2,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(t.name),
              h.text
                .style({
                  paddingRight: sp * 2,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontVariant: ['tabular-nums'],
                  color: theme.fgMuted,
                })
                .children(`${t.pct}%`),
            ),
        );
    };

    const timelineCol = h.scroll
      .horizontal()
      .prop('showsHorizontalScrollIndicator', false)
      .style({ flex: 1 })
      .children(
        h.view.style({ width }).children(
          h.view
            .style({
              position: 'relative',
              height: 44,
              borderWidth: 0,
              borderBottomWidth: 1,
              borderStyle: 'solid',
              borderColor: theme.line,
            })
            .children(
              ...ticks.map((t) =>
                h.text
                  .key(`tick-${model.zoom}-${t.day}`)
                  .style({
                    position: 'absolute',
                    left: px(t.day),
                    bottom: 6,
                    ...mutedSmall,
                    fontVariant: ['tabular-nums'],
                  })
                  .children(t.label),
              ),
              h.text
                .style({
                  position: 'absolute',
                  left: 4,
                  top: 6,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(ganttRangeLabel()),
              h.view
                .style({
                  position: 'absolute',
                  left: px(GANTT_TODAY) - 20,
                  top: 4,
                  borderRadius: nativeMetrics.radiusPill,
                  paddingHorizontal: 6,
                  backgroundColor: theme.accent,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      fontWeight: '600',
                      color: theme.onAccent,
                    })
                    .children('Today'),
                ),
            ),
          h.view.style({ position: 'relative' }).children(
            ...ticks.map((t) =>
              h.view.key(`line-${model.zoom}-${t.day}`).style({
                position: 'absolute',
                top: 0,
                bottom: 0,
                left: px(t.day),
                borderWidth: 0,
                borderLeftWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
              }),
            ),
            h.view.style({
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: px(GANTT_TODAY),
              borderWidth: 0,
              borderLeftWidth: 2,
              borderStyle: 'solid',
              borderColor: nativeColor(hueColors.pink.fill),
            }),
            ganttArrowsSvg({
              tasks: model.tasks,
              byId,
              rowOf,
              at,
              pxPerDay: z,
              width,
              rowCount: rows.length,
              stroke: theme.fgMuted,
            }),
            ...rows.map((row) =>
              row.kind === 'task'
                ? bar(row.task)
                : nativeGanttGroupBar(h, theme, row.group, model.tasks, at, px),
            ),
          ),
        ),
      );

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Evening hours launch')
      .style(chrome.card.view)
      .children(
        h.view.style({ ...chrome.header.view, flexWrap: 'wrap', gap: sp * 3 }).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
            .children(
              h.text.style(chrome.title.text).children('Evening hours launch'),
              RollingNumber(h, { key: 'overall-pct', text: `${overall}%` }),
              h.text.style(chrome.subtitle.text).children('done'),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
            ToggleGroup(h, {
              key: 'gantt-zoom',
              type: 'single',
              value: model.zoom,
              onValueChange: (value) =>
                value === 'day' || value === 'week' || value === 'month'
                  ? Message.Zoomed({ zoom: value })
                  : undefined,
              attrs: { 'aria-label': 'Zoom' },
              view: (g) =>
                g
                  .root()
                  .children(
                    GANTT_ZOOMS.map((zoom) =>
                      g
                        .item(zoom, { label: GANTT_ZOOM_LABEL[zoom] })
                        .children(GANTT_ZOOM_LABEL[zoom]),
                    ),
                  ),
            }),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              label: 'Today',
              onPress: Message.WentToday(),
            }).children('Today'),
          ),
        ),
        h.view
          .style({ flexDirection: 'row' })
          .children(nativeGanttNamesCol(h, theme, rows, model.tasks, hidden), timelineCol),
        h.view
          .style({
            flexDirection: 'row',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.text.style(mutedSmall).children('Drag a bar to move it, or tap a group to fold it.'),
            h.view.style({ flexDirection: 'row', gap: sp }).children(
              Button(h, {
                variant: 'ghost',
                size: 'sm',
                label: 'Undo',
                disabled: model.past.length === 0,
                onPress: Message.Undone(),
              }).children(Icon(h, { icon: Undo2, size: 16 }), 'Undo'),
              Button(h, {
                variant: 'ghost',
                size: 'sm',
                label: 'Reset',
                disabled: !canReset,
                onPress: Message.Reset(),
              }).children(Icon(h, { icon: RotateCcw, size: 16 }), 'Reset'),
            ),
          ),
      );
  },
});

export function BlockGanttTimeline<M>(h: ThemedH<M>, options: BlockGanttTimelineOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
