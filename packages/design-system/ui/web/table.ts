import type {
  SurfacePartOptions,
  TableCellOptions,
  TableRowOptions,
} from '@repo/design-system/ui/options';
import { table } from '@repo/design-system/ui/styles/table';
import * as stylex from '@stylexjs/stylex';
import { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';

/** A table: give it `label` as its accessible name, or a caption row. A wide table scrolls sideways. */
export function Table<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.table
    .attr('aria-label', options.label)
    .class(stylex.props(table.root).className, options.className)
    .forward((node) => h.div.class(stylex.props(table.wrap).className).children(node));
}
export function TableHeader<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.thead.class(options.className);
}
export function TableBody<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.tbody.class(options.className).forward((body) => {
    const node = View.build(body, []);
    const last = node.children.findLastIndex(
      (child) => child._tag === 'Element' && child.tag === 'tr',
    );
    return {
      ...node,
      children: node.children.map((child, index) =>
        index === last && child._tag === 'Element'
          ? {
              ...child,
              attrs: {
                ...child.attrs,
                class: [child.attrs['class'], stylex.props(table.last).className]
                  .filter(Boolean)
                  .join(' '),
              },
            }
          : child,
      ),
    };
  });
}
export function TableFooter<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.tfoot.class(stylex.props(table.footer).className, options.className);
}
export function TableRow<M>(h: Html.H<M>, options: TableRowOptions = {}) {
  return h.tr
    .attr('data-state', options.selected ? 'selected' : undefined)
    .class(
      stylex.props(table.row, options.selected && table.selected).className,
      options.className,
    );
}
export function TableHead<M>(h: Html.H<M>, options: TableCellOptions = {}) {
  return h.th
    .attr('colspan', options.colSpan?.toString())
    .class(
      stylex.props(table.head, options.checkbox && table.checkbox).className,
      options.className,
    );
}
export function TableCell<M>(h: Html.H<M>, options: TableCellOptions = {}) {
  return h.td
    .attr('colspan', options.colSpan?.toString())
    .class(
      stylex.props(table.cell, options.checkbox && table.checkbox).className,
      options.className,
    );
}
export function TableCaption<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.caption.class(stylex.props(table.caption).className, options.className);
}
