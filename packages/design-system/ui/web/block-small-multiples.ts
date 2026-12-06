import {
  BAD_COLOR,
  BLUE,
  FLAT_BELOW,
  GOOD_COLOR,
  SCALE_OPTIONS,
  SORT_OPTIONS,
  WEEKS,
  cellGeometry,
  fmtInt,
  fmtPct,
  weekLabel,
} from '@repo/design-system/ui/block-small-multiples-data';
import type { Clinic } from '@repo/design-system/ui/block-small-multiples-data';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import {
  BlockSmallMultiplesMessage as Message,
  blockSmallMultiplesSpec,
  blockSmallMultiplesState,
  blockSmallMultiplesView,
} from '@repo/design-system/ui/block-small-multiples-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  plotPointer,
  reorderGrid,
} from '@repo/design-system/ui/web/internal/block-small-multiples-mount';
import { blockSmallMultiplesWeb as web } from '@repo/design-system/ui/web/internal/block-small-multiples.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowDown, ArrowUp } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const onGridKeys = ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
  const step = shift ? 4 : 1;
  let msg: typeof Message.Type | undefined;
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowDown': {
      msg = Message.Nudged({ delta: -step });
      break;
    }
    case 'ArrowRight':
    case 'ArrowUp': {
      msg = Message.Nudged({ delta: step });
      break;
    }
    case 'Home': {
      msg = Message.Hovered({ week: 0 });
      break;
    }
    case 'End': {
      msg = Message.Hovered({ week: WEEKS - 1 });
      break;
    }
    case 'Escape': {
      msg = Message.Hovered({ week: -1 });
      break;
    }
    default: {
      break;
    }
  }
  return msg;
};

const Control = Html.component(blockSmallMultiplesSpec).make({
  ...blockSmallMultiplesState,
  view: (h, model) => {
    const { order, at, total, shared } = blockSmallMultiplesView(model);
    const first = weekLabel(0);
    const last = weekLabel(WEEKS - 1);

    const renderCell = (c: Clinic) => {
      const geom = cellGeometry(c, shared, 100, 100);
      const value = c.series[at] ?? 0;
      const flat = Math.abs(c.growth) < FLAT_BELOW;
      const up = c.growth >= 0;
      return h.div
        .key(c.name)
        .attr('data-cell', c.name)
        .class(css(web.cell, model.dim && flat && web.cellDim))
        .children(
          h.div
            .class(css(web.cellHead))
            .children(
              h.span.class(css(web.cellName, blockChromeWeb.truncate)).children(c.name),
              h.span
                .class(css(web.cellValue, blockChromeWeb.tabular))
                .children(RollingNumber(h, { key: `${c.name}-v`, text: fmtInt(value) })),
            ),
          h.span
            .class(css(web.delta, blockChromeWeb.tabular))
            .style({ color: up ? GOOD_COLOR : BAD_COLOR })
            .children(
              Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up' : 'Down'),
              fmtPct(Math.abs(c.growth), 1),
              h.span.class(css(blockChromeWeb.srOnly)).children(' over the half year'),
            ),
          h.div.class(css(web.plotRow)).children(
            h.div
              .class(css(web.plotWrap))
              .onMount(plotPointer({ weeks: WEEKS }))
              .children(
                h.svg
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    'aria-hidden': 'true',
                  })
                  .class(css(web.plotSvg))
                  .children(
                    h.path.key('area').attrs({
                      d: geom.areaD,
                      fill: c.color,
                      'fill-opacity': '0.14',
                      stroke: 'none',
                    }),
                    h.path.key('total').attrs({
                      d: geom.totalD,
                      fill: 'none',
                      stroke: 'var(--fg-muted)',
                      'stroke-opacity': '0.55',
                      'stroke-width': '1',
                      'stroke-dasharray': '2 2',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                    h.path.key('line').attrs({
                      d: geom.lineD,
                      fill: 'none',
                      stroke: c.color,
                      'stroke-width': '1.75',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                  ),
                model.hover >= 0
                  ? h.div
                      .key('cross')
                      .class(css(web.crosshair))
                      .style({ left: `${geom.x(at)}%` })
                  : null,
                h.span
                  .key('dot')
                  .attr('aria-hidden', 'true')
                  .class(css(web.dot))
                  .style({
                    left: `${geom.x(at)}%`,
                    top: `${geom.y(value)}%`,
                    backgroundColor: c.color,
                  }),
              ),
            h.div
              .attr('aria-hidden', 'true')
              .class(css(web.yTicks, blockChromeWeb.tabular))
              .children(
                h.span.key('hi').children(fmtInt(geom.hi)),
                h.span.key('lo').children(fmtInt(geom.lo)),
              ),
          ),
        );
    };

    return h.section
      .attr('aria-labelledby', 'small-multiples-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header
          .class(css(blockChrome.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead))
              .children(
                h.h2
                  .attr('id', 'small-multiples-title')
                  .class(css(blockChrome.title))
                  .children('Bookings by clinic'),
                h.p
                  .class(css(blockChrome.subtitle))
                  .children(`Weekly bookings, ${first} to ${last}`),
              ),
          ),
        h.div.class(css(web.controlsBar)).children(
          BlockRangePicker(h, {
            key: 'small-multiples-sort',
            label: 'Sort clinics by:',
            options: SORT_OPTIONS,
            value: model.sort,
            onChange: (sort) => Message.PickedSort({ sort }),
          }),
          BlockRangePicker(h, {
            key: 'small-multiples-scale',
            label: 'Scale:',
            options: SCALE_OPTIONS,
            value: model.scale,
            onChange: (scale) => Message.PickedScale({ scale }),
          }),
          h.label.class(css(web.dimLabel)).children(
            'Dim flat trends',
            Switch(h, {
              key: 'small-multiples-dim',
              checked: model.dim,
              onCheckedChange: (on) => Message.DimmedFlat({ on }),
            }),
          ),
        ),
        h.div.class(css(web.summaryBar)).children(
          h.p
            .attr('aria-live', 'polite')
            .class(css(web.summaryLead))
            .children(
              h.span
                .class(css(web.summaryStrong))
                .children(
                  model.hover < 0
                    ? `Latest week ${weekLabel(WEEKS - 1)}`
                    : `Week of ${weekLabel(model.hover)}`,
                ),
              h.span.class(css(web.summaryMuted)).children('Total'),
              h.span
                .class(css(web.summaryStrong))
                .children(RollingNumber(h, { key: 'small-multiples-total', text: fmtInt(total) })),
            ),
          h.p
            .attr('aria-hidden', 'true')
            .class(css(web.legend))
            .children(
              h.span
                .class(css(web.legendItem))
                .children(
                  h.span.class(css(web.legendSolid)).style({ borderColor: BLUE }),
                  'Clinic',
                ),
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.legendDashed)), 'All clinics, scaled to fit'),
            ),
        ),
        h.div
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label':
              'Weekly bookings at eight clinics. Use the arrow keys to move a week in every chart.',
          })
          .class(css(web.gridFocus))
          .on('keydown', onGridKeys, { preventDefault: true })
          .on('blur', Message.Hovered({ week: -1 }))
          .children(
            h.div
              .class(css(web.grid))
              .onMount(reorderGrid({ order: model.sort }))
              .children(
                ...order.map((c, i) =>
                  h.div
                    .key(c.name)
                    .attr('data-cell', c.name)
                    .class(css(i % 4 !== 3 && web.cellBorderRight, i < 4 && web.cellBorderBottom))
                    .children(renderCell(c)),
                ),
              ),
          ),
        h.p
          .class(css(web.footer))
          .children(
            `Flat means bookings moved less than ${FLAT_BELOW.toFixed(1)}% over the half year.`,
          ),
      );
  },
});

/**
 * Small multiples: weekly bookings at eight clinics in eight small charts
 * that share one crosshair, a sort, an own or shared scale, and flat-trend dimming.
 */
export function BlockSmallMultiples<M>(h: Html.H<M>, options: BlockSmallMultiplesOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
