import { cellGeometry } from '@repo/design-system/ui/block-small-multiples-data';
import type { Clinic } from '@repo/design-system/ui/block-small-multiples-data';
import type { BlockSmallMultiplesOptions } from '@repo/design-system/ui/block-small-multiples-options';
import {
  BlockSmallMultiplesMessage as Message,
  blockSmallMultiplesEmit,
  blockSmallMultiplesProps,
  blockSmallMultiplesSpec,
  blockSmallMultiplesState,
  blockSmallMultiplesView,
} from '@repo/design-system/ui/block-small-multiples-state';
import { blockAnalytics as analytics } from '@repo/design-system/ui/styles/block-analytics';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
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

const onGridKeys =
  (last: number) =>
  ({ key, shift }: { readonly key: string; readonly shift: boolean }) => {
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
        msg = Message.Hovered({ week: last });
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
    const p = h.props;
    const v = blockSmallMultiplesView(p, model);
    const { labels, order, at, total, shared } = v;
    const titleId = h.id('small-multiples-title');

    const renderCell = (c: Clinic) => {
      const geom = cellGeometry(c, v.all, shared, 100, 100);
      const value = c.values[at] ?? 0;
      const flat = Math.abs(c.growth) < p.flatBelow;
      const slot = v.slot(c.index);
      const up = c.growth >= 0;
      return h.div
        .key(c.id)
        .attr('data-cell', c.id)
        .class(css(web.cell, model.dim && flat && web.cellDim))
        .children(
          h.div
            .class(css(web.cellHead))
            .children(
              h.span.class(css(web.cellName, blockChromeWeb.truncate)).children(c.name),
              h.span
                .class(css(web.cellValue, blockChromeWeb.tabular))
                .children(RollingNumber(h, { key: `${c.id}-v`, text: v.int(value) })),
            ),
          h.span
            .class(css(web.delta, blockChromeWeb.tabular, up ? web.deltaUp : web.deltaDown))
            .children(
              Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12 }),
              h.span.class(css(blockChromeWeb.srOnly)).children(up ? labels.up : labels.down),
              v.pct(Math.abs(c.growth)),
              h.span.class(css(blockChromeWeb.srOnly)).children(` ${labels.overPeriod}`),
            ),
          h.div.class(css(web.plotRow)).children(
            h.div
              .class(css(web.plotWrap))
              .onMount(plotPointer({ weeks: v.last + 1 }))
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
                      fill: `var(--data-${slot}-fill)`,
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
                      stroke: `var(--data-${slot}-ink)`,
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
                    backgroundColor: `var(--data-${slot}-ink)`,
                  }),
              ),
            h.div
              .attr('aria-hidden', 'true')
              .class(css(web.yTicks, blockChromeWeb.tabular))
              .children(
                h.span.key('hi').children(v.int(geom.hi)),
                h.span.key('lo').children(v.int(geom.lo)),
              ),
          ),
        );
    };

    const ready = () =>
      h.div.key('ready').children(
        h.div.class(css(web.summaryBar)).children(
          h.p
            .attr('aria-live', 'polite')
            .class(css(web.summaryLead))
            .children(
              h.span.class(css(web.summaryStrong)).children(v.summary),
              h.span.class(css(web.summaryMuted)).children(labels.total),
              h.span
                .class(css(web.summaryStrong))
                .children(RollingNumber(h, { key: 'small-multiples-total', text: v.int(total) })),
            ),
          h.p
            .attr('aria-hidden', 'true')
            .class(css(web.legend))
            .children(
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.legendSolid)), p.seriesLabel),
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.legendDashed)), p.totalLabel),
            ),
        ),
        h.div
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label': `${p.gridLabel}. ${labels.keysHelp}`,
          })
          .class(css(web.gridFocus))
          .on('keydown', onGridKeys(v.last), { preventDefault: true })
          .on('blur', Message.Hovered({ week: -1 }))
          .children(
            h.div
              .class(css(web.grid))
              .onMount(reorderGrid({ order: model.sort }))
              .children(
                ...order.map((c, i) =>
                  h.div
                    .key(c.id)
                    .attr('data-cell', c.id)
                    .class(
                      css(
                        i % 4 !== 3 && web.cellBorderRight,
                        i < order.length - 4 && web.cellBorderBottom,
                      ),
                    )
                    .children(renderCell(c)),
                ),
              ),
          ),
        h.p.class(css(web.footer)).children(v.flatNote),
      );

    return h.section
      .attr('aria-labelledby', titleId)
      .attr('aria-busy', p.status === 'loading' ? 'true' : undefined)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header
          .class(css(blockChrome.header, analytics.header))
          .children(
            h.div
              .class(css(blockChrome.headerLead, analytics.headerLead))
              .children(
                h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
                p.subtitle !== '' && h.p.class(css(blockChrome.subtitle)).children(p.subtitle),
              ),
          ),
        h.div.class(css(web.controlsBar)).children(
          BlockRangePicker(h, {
            key: 'small-multiples-sort',
            label: labels.sortBy,
            options: v.sorts,
            value: model.sort,
            onChange: (sort) => Message.PickedSort({ sort }),
          }),
          BlockRangePicker(h, {
            key: 'small-multiples-scale',
            label: labels.scale,
            options: v.scales,
            value: model.scale,
            onChange: (scale) => Message.PickedScale({ scale }),
          }),
          h.label.class(css(web.dimLabel)).children(
            labels.dimFlat,
            Switch(h, {
              key: 'small-multiples-dim',
              checked: model.dim,
              onCheckedChange: (on) => Message.DimmedFlat({ on }),
            }),
          ),
        ),
        StatusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry ? Message.Retried() : undefined,
          empty: p.empty,
          isEmpty: order.length === 0 || p.periods.length === 0,
          labels,
          rows: 4,
          ready,
        }),
      );
  },
});

/**
 * Small multiples: one small chart per series that share one crosshair, a
 * sort, an own or shared scale, and flat-trend dimming.
 */
export function BlockSmallMultiples<M>(h: Html.H<M>, options: BlockSmallMultiplesOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockSmallMultiplesProps(options),
    onEmit: blockSmallMultiplesEmit(options),
  });
}
