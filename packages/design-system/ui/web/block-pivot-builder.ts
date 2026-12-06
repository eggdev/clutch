import type { FieldId, ZoneId } from '@repo/design-system/ui/block-pivot-builder-data';
import {
  DIMENSIONS,
  DIM_VALUES,
  FIELD_INFO,
  MEASURES,
  ZONE_IDS,
  ZONE_TITLE,
  allowed,
  asDimId,
  asFieldId,
  clamp,
  whereOf,
} from '@repo/design-system/ui/block-pivot-builder-data';
import type { BlockPivotBuilderOptions } from '@repo/design-system/ui/block-pivot-builder-options';
import {
  BlockPivotBuilderMessage as Message,
  blockPivotBuilderSpec,
  blockPivotBuilderState,
  blockPivotBuilderView,
  pivotMenuNodes,
} from '@repo/design-system/ui/block-pivot-builder-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  pivotDownloadMount,
  pivotDragMount,
  pivotFocusChildMount,
} from '@repo/design-system/ui/web/internal/block-pivot-builder-mount';
import { renderPivotTableWeb } from '@repo/design-system/ui/web/internal/block-pivot-builder-table';
import { blockPivotBuilderWeb as web } from '@repo/design-system/ui/web/internal/block-pivot-builder.stylex';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import type { IconNode } from 'lucide';
import { ChevronDown, Download, GripVertical, Shuffle, Trash2 } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockPivotBuilderSpec).make({
  ...blockPivotBuilderState,
  view: (h, model) => {
    const view = blockPivotBuilderView(model);
    const { zones, hidden } = view;

    const chip = (where: 'pool' | ZoneId, field: FieldId) => {
      const info = FIELD_INFO[field];
      const placedIn = whereOf(zones, field);
      const primary = where === 'pool' ? placedIn === undefined : true;
      const dragging = model.dragField === field;
      const dim = asDimId(field);
      let suffix = '';
      if (where === 'pool') {
        suffix = placedIn ?? '';
      } else if (where === 'filters' && dim !== undefined) {
        suffix = `${view.selectedOf(dim).length} of ${DIM_VALUES[dim].length}`;
      }
      const menuLabel =
        placedIn === undefined
          ? `${info.label}: place it`
          : `${info.label}, ${placedIn}: move or remove`;

      return h.div
        .key(`chip-${where}-${field}`)
        .attrs({ 'data-field': field, 'data-where': where })
        .class(css(web.chip, dragging && web.chipDragging))
        .onMount(
          pivotFocusChildMount({ seq: primary && model.focusField === field ? model.focusSeq : 0 }),
        )
        .children(
          Icon(h, { icon: GripVertical, size: 14, className: css(web.chipGrip) }),
          h.span.key('name').class(css(web.chipName)).children(info.label),
          suffix === ''
            ? undefined
            : h.span.key('suffix').class(css(web.chipSuffix)).children(suffix),
          DropdownMenu(h, {
            key: `pivot-menu-${where}-${field}`,
            trigger: h.button
              .attr('type', 'button')
              .attr('aria-label', menuLabel)
              .class(css(web.chipMenuBtn, blockChromeWeb.interactive, blockChromeWeb.buttonReset))
              .children(Icon(h, { icon: ChevronDown, size: 16 })),
            align: 'start',
            nodes: pivotMenuNodes(zones, hidden, field),
          }),
        );
    };

    const zoneBox = (zone: ZoneId) => {
      const list = zones[zone];
      const dragField = asFieldId(model.dragField);
      const over = dragField !== undefined && model.dragZone === zone;
      const accepts = dragField !== undefined && allowed(dragField, zone);
      const lit = over && accepts;
      const rendered = list.filter((f) => f !== dragField);
      const marker = h.span.key('drop-mark').attr('aria-hidden', 'true').class(css(web.dropMark));
      const cells: Array<ReturnType<typeof chip> | typeof marker> = rendered.map((f) =>
        chip(zone, f),
      );
      if (lit) {
        cells.splice(clamp(model.dragIndex, 0, cells.length), 0, marker);
      }
      const children: Array<ReturnType<typeof chip> | typeof marker> = lit
        ? cells
        : list.map((f) => chip(zone, f));

      return h.div
        .key(`zone-${zone}`)
        .attrs({
          'data-zone': zone,
          role: 'group',
          'aria-label': `${ZONE_TITLE[zone]}: ${
            list.length === 0 ? 'empty' : list.map((f) => FIELD_INFO[f].label).join(', ')
          }`,
        })
        .class(css(web.zoneBox, lit && web.zoneBoxLit))
        .children(
          h.h3.key('title').class(css(web.zoneTitle)).children(ZONE_TITLE[zone]),
          h.div
            .key('chips')
            .class(css(web.zoneChips))
            .children(
              children.length === 0 && !lit
                ? h.span.key('empty').class(css(web.zoneEmpty)).children('Drop a field here')
                : children,
            ),
        );
    };

    const toolButton = (
      label: string,
      note: string,
      icon: IconNode,
      message: typeof Message.Type,
      isDownload = false,
    ) => {
      const btn = Button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: message,
      }).children(
        Icon(h, { icon, size: 14 }),
        label,
        h.span.class(css(blockChromeWeb.srOnly)).children(` ${note}`),
      );
      return isDownload
        ? btn.onMount(
            pivotDownloadMount({
              seq: model.downloads,
              name: 'bookings-pivot.csv',
              text: view.csv,
            }),
          )
        : btn;
    };

    return h.section
      .attr('aria-labelledby', 'pivot-builder-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2
                  .attr('id', 'pivot-builder-title')
                  .class(css(blockChrome.title))
                  .children('Bookings pivot'),
                h.p.class(css(blockChrome.subtitle)).children('August to October, five clinics'),
              ),
            h.div
              .class(css(web.headerActions))
              .children(
                toolButton('Swap', 'rows and columns', Shuffle, Message.Swapped()),
                toolButton('Clear', 'the table', Trash2, Message.Cleared()),
                toolButton('Download', 'data', Download, Message.Downloaded(), true),
              ),
          ),
        h.div
          .key('builder')
          .class(css(web.builder))
          .onMount(pivotDragMount({ on: '1' }))
          .children(
            h.div
              .key('pool')
              .attr('data-zone', 'pool')
              .class(
                css(
                  web.pool,
                  model.dragZone === 'pool' && model.dragField !== '' && web.poolActive,
                ),
              )
              .children(
                h.h3.class(css(web.poolHeading)).children('Group by'),
                h.div
                  .key('dims')
                  .class(css(web.poolList))
                  .children(DIMENSIONS.map((d) => chip('pool', d))),
                h.h3.class(css(web.poolHeading, web.poolHeadingTop)).children('Figures'),
                h.div
                  .key('measures')
                  .class(css(web.poolList))
                  .children(MEASURES.map((m) => chip('pool', m))),
              ),
            h.div
              .key('zones')
              .class(css(web.zonesPane))
              .children(
                h.p
                  .key('hint')
                  .class(css(blockChromeWeb.srOnly))
                  .children('Drag a field into a box, or open its menu to place it.'),
                h.div.class(css(web.zonesGrid)).children(ZONE_IDS.map(zoneBox)),
              ),
          ),
        h.div
          .key('summary')
          .class(css(web.summaryRow))
          .children(
            h.p.key('total').class(css(web.summaryText)).children(view.summary),
            h.label
              .key('shade')
              .class(css(web.shadeLabel))
              .children(
                'Shade cells',
                Switch(h, {
                  key: 'pivot-shade',
                  checked: model.shade,
                  onCheckedChange: (on) => Message.Shaded({ on }),
                  attrs: { 'aria-label': 'Shade cells' },
                }),
              ),
          ),
        h.div
          .key('table-wrap')
          .attrs({ role: 'region', 'aria-label': 'Pivot table', tabindex: '0' })
          .class(css(web.tableWrap))
          .children(
            renderPivotTableWeb(
              h,
              {
                colDimsCount: view.colDims.length,
                values: view.values,
                leaves: view.leaves,
                visibleRows: view.visibleRows,
                folded: view.folded,
                hasColumns: view.hasColumns,
                measureCount: view.measureCount,
                headerLevels: view.headerLevels,
                rowHeadingText: view.rowHeadingText,
                caption: view.caption,
                cell: view.cell,
                formatMeasure: view.formatMeasure,
                shadeRatio: view.shadeRatio,
              },
              view.rowDims.length > 0 || view.colDims.length > 0,
            ),
          ),
        h.p
          .key('note')
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(model.note),
      );
  },
});

/**
 * Interactive pivot table builder: drag or pick fields into Filters, Columns,
 * Rows, and Values, fold subtotals, toggle cell shading, and export CSV.
 */
export function BlockPivotBuilder<M>(h: Html.H<M>, options: BlockPivotBuilderOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
