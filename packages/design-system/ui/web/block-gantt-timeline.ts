import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  GANTT_PEOPLE,
  GANTT_REM_PER_DAY,
  GANTT_ROW_REM,
  GANTT_TODAY,
  GANTT_TOTAL_DAYS,
  GANTT_ZOOMS,
  GANTT_ZOOM_LABEL,
  ganttRangeLabel,
  ganttSnapped,
  ganttTaskRange,
  ganttWeighted,
} from '@repo/design-system/ui/block-gantt-timeline-data';
import type { GanttTask, GANTT_GROUPS } from '@repo/design-system/ui/block-gantt-timeline-data';
import type { BlockGanttTimelineOptions } from '@repo/design-system/ui/block-gantt-timeline-options';
import {
  BlockGanttTimelineMessage as Message,
  blockGanttTimelineSpec,
  blockGanttTimelineState,
  blockGanttTimelineView,
} from '@repo/design-system/ui/block-gantt-timeline-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  ganttScrollToToday,
  ganttTimelineGestures,
} from '@repo/design-system/ui/web/internal/block-gantt-timeline-mount';
import { blockGanttTimelineWeb as web } from '@repo/design-system/ui/web/internal/block-gantt-timeline.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { ToggleGroup } from '@repo/design-system/ui/web/toggle-group';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, RotateCcw, Undo2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const mid = (i: number) => i * GANTT_ROW_REM + GANTT_ROW_REM / 2;

const Control = Html.component(blockGanttTimelineSpec).make({
  ...blockGanttTimelineState,
  view: (h, model) => {
    const z = GANTT_REM_PER_DAY[model.zoom];
    const width = GANTT_TOTAL_DAYS * z;
    const { hidden, at, byId, rows, rowOf, overall, ticks, canReset } =
      blockGanttTimelineView(model);
    const draggingId = model.drag?.id;
    const px = (days: number) => `${days * z}rem`;

    const arrows = model.tasks.flatMap((b) => {
      const a = b.after === null ? undefined : byId.get(b.after);
      const ia = a === undefined ? undefined : rowOf.get(a.id);
      const ib = rowOf.get(b.id);
      if (a === undefined || ia === undefined || ib === undefined) {
        return [];
      }
      const pa = at(a);
      const pb = at(b);
      const xa = (pa.start + pa.dur) * z;
      const xb = pb.start * z;
      const ya = mid(ia);
      const yb = mid(ib);
      const line =
        xb - xa >= 1.1
          ? `M${xa} ${ya}H${xa + 0.5}V${yb}H${xb}`
          : `M${xa} ${ya}H${xa + 0.5}V${ib * GANTT_ROW_REM}H${xb - 0.6}V${yb}H${xb}`;
      const head = `M${xb - 0.35} ${yb - 0.22}L${xb} ${yb}L${xb - 0.35} ${yb + 0.22}`;
      return [
        h.g
          .key(`arrow-${b.id}`)
          .attrs({
            stroke: 'currentColor',
            'stroke-width': '1.25',
            'stroke-linejoin': 'round',
            'vector-effect': 'non-scaling-stroke',
          })
          .children(
            h.path.attrs({ d: line, 'vector-effect': 'non-scaling-stroke' }),
            h.path.attrs({ d: head, 'vector-effect': 'non-scaling-stroke' }),
          ),
      ];
    });

    const names = h.ul
      .attr('aria-label', 'Tasks')
      .class(css(web.listReset, web.namesCol))
      .children(
        h.li
          .key('tasks-head')
          .attr('aria-hidden', 'true')
          .class(css(web.namesHead))
          .children('Tasks'),
        rows.map((row) => {
          if (row.kind === 'task') {
            const owner = GANTT_PEOPLE[row.task.owner];
            const color = owner === undefined ? hueColors.sky : hueColors[owner.hue];
            return h.li
              .key(`name-${row.task.id}`)
              .class(css(web.taskNameRow))
              .children(
                owner === undefined
                  ? ''
                  : h.span
                      .attrs({ 'aria-hidden': 'true', title: owner.name })
                      .class(css(web.initials))
                      .style({
                        borderColor: color.fill,
                        backgroundColor: withAlpha(color.fill, 0.2),
                      })
                      .children(owner.initials),
                h.span.class(css(blockChromeWeb.truncate)).children(row.task.name),
              );
          }
          const count = model.tasks.filter((t) => t.group === row.group.id).length;
          const shown = !hidden(row.group.id);
          return h.li
            .key(`name-${row.group.id}`)
            .class(css(web.groupRow))
            .children(
              h.button
                .attrs({
                  type: 'button',
                  'aria-pressed': shown ? 'true' : 'false',
                  'aria-label': `${row.group.name}, ${count} tasks, ${shown ? 'shown' : 'hidden'}`,
                })
                .class(css(web.groupBtn, blockChromeWeb.hoverFill))
                .on('click', Message.Toggled({ group: row.group.id }))
                .children(
                  h.span
                    .class(css(web.chevron, !shown && web.chevronCollapsed))
                    .children(Icon(h, { icon: ChevronDown, size: 16 })),
                  h.span
                    .class(css(web.groupLabel, blockChromeWeb.truncate))
                    .children(row.group.name),
                  h.span.class(css(web.groupCount, blockChromeWeb.tabular)).children(String(count)),
                ),
            );
        }),
      );

    const axisHeader = h.div
      .attr('aria-hidden', 'true')
      .class(css(web.axisHead))
      .children(
        ticks.map((t) =>
          h.span
            .key(`tick-${model.zoom}-${t.day}`)
            .class(css(web.tickLabel, blockChromeWeb.tabular))
            .style({ left: px(t.day) })
            .children(t.label),
        ),
        h.span.class(css(web.rangeLabel)).children(ganttRangeLabel()),
        h.span
          .class(css(web.todayPill))
          .style({ left: px(GANTT_TODAY) })
          .children('Today'),
      );

    const bar = (t: GanttTask) => {
      const p = at(t);
      const owner = GANTT_PEOPLE[t.owner];
      const color = owner === undefined ? hueColors.sky : hueColors[owner.hue];
      const dragging = draggingId === t.id;
      return h.li
        .key(`bar-${t.id}`)
        .class(css(web.barRow))
        .children(
          dragging
            ? h.span
                .attr('aria-hidden', 'true')
                .class(css(web.dragTip))
                .style({ left: px(ganttSnapped(p).start) })
                .children(ganttTaskRange(ganttSnapped(p)))
            : '',
          h.div
            .attrs({
              role: 'button',
              'data-bar': t.id,
              tabindex: model.active === t.id ? '0' : '-1',
              'aria-label': `${t.name}, ${ganttTaskRange(ganttSnapped(p))}, ${t.pct}% done`,
              'aria-describedby': 'gantt-timeline-help',
            })
            .class(css(web.taskBar, dragging && web.taskBarDragging))
            .style({
              left: px(p.start),
              width: px(p.dur),
              borderColor: withAlpha(color.fill, 0.8),
            })
            .on(
              'keydown',
              ({
                key,
                alt,
                shift,
              }: {
                readonly key: string;
                readonly alt: boolean;
                readonly shift: boolean;
              }) => {
                let msg: typeof Message.Type | undefined;
                if (alt) {
                  let dir = 0;
                  if (key === 'ArrowRight') {
                    dir = 1;
                  } else if (key === 'ArrowLeft') {
                    dir = -1;
                  }
                  if (dir !== 0) {
                    msg = shift
                      ? Message.Nudged({ id: t.id, start: 0, dur: dir })
                      : Message.Nudged({ id: t.id, start: dir, dur: 0 });
                  }
                }
                return msg;
              },
              { preventDefault: true },
            )
            .children(
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.barBg))
                .style({ backgroundColor: color.fill }),
              h.span
                .attr('aria-hidden', 'true')
                .class(css(web.barFill))
                .style({ width: `${t.pct}%`, backgroundColor: color.fill }),
              h.span.class(css(web.barTitle, blockChromeWeb.truncate)).children(t.name),
              h.span.class(css(web.barPct, blockChromeWeb.tabular)).children(`${t.pct}%`),
              h.span
                .attrs({ 'aria-hidden': 'true', 'data-handle': 'start' })
                .class(css(web.handleStart)),
              h.span
                .attrs({ 'aria-hidden': 'true', 'data-handle': 'end' })
                .class(css(web.handleEnd)),
            ),
        );
    };

    const groupBar = (g: (typeof GANTT_GROUPS)[number]) => {
      const kids = model.tasks.filter((t) => t.group === g.id);
      const spans = kids.map((t) => ({ ...at(t), pct: t.pct }));
      const start = Math.min(...spans.map((s) => s.start));
      const end = Math.max(...spans.map((s) => s.start + s.dur));
      const pct = ganttWeighted(spans);
      return h.li
        .key(`bar-${g.id}`)
        .attr('aria-label', `${g.name}, ${Math.round(pct)}% done`)
        .class(css(web.barRow))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.groupBarTrack, draggingId !== undefined && web.groupBarTrackDrag))
            .style({ left: px(start), width: px(end - start) })
            .children(h.span.class(css(web.groupBarFill)).style({ width: `${pct}%` })),
        );
    };

    const timeline = h.div
      .class(css(web.timelineBody))
      .onMount(ganttTimelineGestures({ on: 'on' }))
      .children(
        ticks.map((t) =>
          h.span
            .key(`line-${model.zoom}-${t.day}`)
            .attr('aria-hidden', 'true')
            .class(css(web.gridLine))
            .style({ left: px(t.day) }),
        ),
        h.span
          .attr('aria-hidden', 'true')
          .class(css(web.todayLine))
          .style({ left: px(GANTT_TODAY), borderColor: hueColors.pink.fill }),
        h.svg
          .attrs({
            'aria-hidden': 'true',
            viewBox: `0 0 ${width} ${rows.length * GANTT_ROW_REM}`,
            preserveAspectRatio: 'none',
            fill: 'none',
          })
          .class(css(web.arrowsSvg))
          .style({ width: `${width}rem`, height: `${rows.length * GANTT_ROW_REM}rem` })
          .children(arrows),
        h.ul
          .attr('aria-label', 'Timeline')
          .class(css(web.listReset, web.barsList, draggingId !== undefined && web.barsListDrag))
          .children(rows.map((row) => (row.kind === 'task' ? bar(row.task) : groupBar(row.group)))),
      );

    const scroller = h.div
      .class(css(web.scroller))
      .onMount(ganttScrollToToday({ seq: model.scrollSeq, today: GANTT_TODAY * z }))
      .children(
        h.div
          .class(css(web.timelineWrap))
          .style({ width: `${width}rem` })
          .children(axisHeader, timeline),
      );

    return h.section
      .attr('aria-labelledby', 'gantt-timeline-title')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(web.header)).children(
          h.h2
            .attr('id', 'gantt-timeline-title')
            .class(css(web.titleRow))
            .children(
              'Evening hours launch',
              h.span
                .class(css(web.overallPct, blockChromeWeb.tabular))
                .children(RollingNumber(h, { key: 'overall-pct', text: `${overall}%` }), ' done'),
            ),
          h.div.class(css(web.controls)).children(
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
                    GANTT_ZOOMS.map((zoom) => g.item(zoom).children(GANTT_ZOOM_LABEL[zoom])),
                  ),
            }),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              onPress: Message.WentToday(),
            }).children('Today'),
          ),
        ),
        h.p
          .attr('id', 'gantt-timeline-help')
          .class(css(blockChromeWeb.srOnly))
          .children(
            'Up and down move between bars. Alt with left or right moves the task a day. Shift and Alt with left or right changes its length.',
          ),
        h.p.class(css(blockChromeWeb.srOnly)).attr('aria-live', 'polite').children(model.announce),
        h.div.class(css(web.grid)).children(names, scroller),
        h.footer.class(css(web.footer)).children(
          h.p
            .class(css(web.footerHint))
            .children('Drag a bar to move it, or pull an edge to change its dates.'),
          h.div.class(css(web.footerBtns)).children(
            Button(h, {
              variant: 'ghost',
              size: 'sm',
              disabled: model.past.length === 0,
              onPress: Message.Undone(),
            }).children(Icon(h, { icon: Undo2, size: 16 }), 'Undo'),
            Button(h, {
              variant: 'ghost',
              size: 'sm',
              disabled: !canReset,
              onPress: Message.Reset(),
            }).children(Icon(h, { icon: RotateCcw, size: 16 }), 'Reset'),
          ),
        ),
      );
  },
});

export function BlockGanttTimeline<M>(h: Html.H<M>, options: BlockGanttTimelineOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
