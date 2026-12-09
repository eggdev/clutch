import {
  HEAD_HEIGHT,
  ROW_HEIGHT,
  ganttMessage as message,
} from '@repo/design-system/ui/gantt-chart-state';
import type { GanttRow, GanttScene } from '@repo/design-system/ui/gantt-chart-state';
import { fillLabel } from '@repo/design-system/ui/labels';
import { scheduling as s } from '@repo/design-system/ui/styles/scheduling';
import { Icon } from '@repo/design-system/ui/web/icon';
import { cls, fill, flag } from '@repo/design-system/ui/web/internal/scheduling-parts';
import { schedulingWeb as w } from '@repo/design-system/ui/web/internal/scheduling.stylex';
import type { Html } from 'effect/ui/html';
import { ChevronDown, ChevronRight } from 'lucide';

type H = Html.H<typeof message.Type>;
const px = (n: number) => `${n}px`;
/** Points or pixels of indent for each level of the tree. */
const INDENT = 16;

function treeRow(h: H, row: GanttRow, labels: GanttScene['labels']) {
  return h.div
    .key(row.id)
    .class(cls(s.treeRow, row.selected && s.treeRowSelected))
    .style({ height: px(ROW_HEIGHT), paddingLeft: px(row.depth * INDENT) })
    .children(
      row.group
        ? h.button
            .attr('type', 'button')
            .attr('aria-expanded', flag(!row.collapsed))
            .attr(
              'aria-label',
              fillLabel(row.collapsed ? labels.expand : labels.collapse, { title: row.title }),
            )
            .class(cls(s.toggle, w.control))
            .on('click', message.Toggled({ id: row.id }))
            .children(Icon(h, { icon: row.collapsed ? ChevronRight : ChevronDown, size: 16 }))
        : h.span.attr('aria-hidden', 'true').class(cls(s.toggle)),
      h.button
        .attr('type', 'button')
        .attr('aria-label', row.title)
        .attr('aria-pressed', flag(row.selected))
        .class(cls(s.treeTitle, row.group && s.treeTitleGroup, w.control, w.truncate))
        .on('click', message.Selected({ id: row.id }))
        .children(row.title),
    );
}

function lane(h: H, row: GanttRow) {
  const { bar } = row;
  const geometry = (inset: number) => ({
    left: `${bar?.left ?? 0}%`,
    width: `${bar?.width ?? 0}%`,
    top: px(inset),
    height: px(ROW_HEIGHT - inset * 2),
  });
  const filled = h.span
    .class(cls(s.barFill, fill(row.color)))
    .attr('aria-hidden', 'true')
    .style({ width: `${row.progress}%` });
  const content = () => {
    if (bar === null) {
      return null;
    }
    return row.group
      ? h.div
          .key('bar')
          .attrs({ role: 'img', 'aria-label': row.label })
          .class(cls(s.bar, s.barGroup))
          .style(geometry(14))
          .children(filled)
      : h.button
          .key('bar')
          .attr('type', 'button')
          .attr('aria-label', row.label)
          .attr('aria-pressed', flag(row.selected))
          .class(cls(s.bar, row.selected && s.barSelected, w.control))
          .style(geometry(10))
          .on('click', message.Selected({ id: row.id }))
          .children(filled);
  };
  return h.div
    .key(row.id)
    .class(cls(s.lane))
    .style({ height: px(ROW_HEIGHT) })
    .children(content());
}

const spans = (
  h: H,
  items: ReadonlyArray<{ key: string; label: string; width: number; weekend?: boolean }>,
) =>
  h.div
    .class(cls(s.rowLine))
    .style({ height: px(HEAD_HEIGHT) })
    .attr('aria-hidden', 'true')
    .children(
      items.map((item) =>
        h.div
          .key(item.key)
          .class(cls(s.span, item.weekend === true && s.spanWeekend, w.truncate))
          .style({ width: `${item.width}%` })
          .children(item.label),
      ),
    );

/** The task list beside the timeline: both draw the same rows at the same height. */
export function ganttBody(h: H, scene: GanttScene) {
  return h.div
    .key(scene.scale)
    .class(cls(s.split, w.enter))
    .children(
      h.div
        .class(cls(s.tree))
        .attrs({ role: 'group', 'aria-label': scene.labels.resources })
        .children(
          h.div
            .class(cls(s.treeHead))
            .style({ height: px(HEAD_HEIGHT * 2) })
            .children(scene.labels.resources),
          scene.rows.map((row) => treeRow(h, row, scene.labels)),
        ),
      h.div.class(cls(s.scroller, w.scroller)).children(
        h.div
          .class(cls(s.timeline))
          .style({ width: px(scene.width) })
          .children(
            spans(h, scene.groups),
            spans(h, scene.cells),
            scene.rows.map((row) => lane(h, row)),
            scene.today === null
              ? null
              : h.div
                  .class(cls(s.today))
                  .attr('aria-hidden', 'true')
                  .style({ left: `${scene.today}%` }),
          ),
      ),
    );
}
