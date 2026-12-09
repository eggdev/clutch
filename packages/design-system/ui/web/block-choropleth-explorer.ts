import {
  HEX_R,
  HEX_W,
  MARKER_SPOTS,
  STEPS,
  VIEW,
  ZOOM,
  stepColorCss,
} from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { BlockChoroplethExplorerOptions } from '@repo/design-system/ui/block-choropleth-explorer-options';
import {
  BlockChoroplethExplorerMessage as Message,
  blockChoroplethExplorerEmit,
  blockChoroplethExplorerProps,
  blockChoroplethExplorerSpec,
  blockChoroplethExplorerState,
  blockChoroplethExplorerView,
} from '@repo/design-system/ui/block-choropleth-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
import {
  focusOn,
  regionListTrack,
  regionMapTrack,
} from '@repo/design-system/ui/web/internal/block-choropleth-explorer-mount';
import { blockChoroplethExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-choropleth-explorer.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ArrowLeft } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

/** The card while the regions load, fail or have none. */
function statusCard(
  h: Html.H<typeof Message.Type>,
  p: typeof blockChoroplethExplorerSpec.props.Type,
  v: ReturnType<typeof blockChoroplethExplorerView>,
  header: View.Content<typeof Message.Type, never>,
  titleId: string,
) {
  return h.section
    .attr('aria-labelledby', titleId)
    .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
    .class(css(blockChrome.card), p.className)
    .children(
      header,
      StatusBody(h, {
        status: p.status,
        errorMessage: p.errorMessage,
        retry: p.canRetry ? Message.Retried() : undefined,
        empty: p.empty,
        isEmpty: v.isEmpty,
        labels: v.labels,
        rows: 6,
        ready: () => h.div.key('none'),
      }),
    );
}

const Control = Html.component(blockChoroplethExplorerSpec).make({
  ...blockChoroplethExplorerState,
  view: (h, model) => {
    const p = h.props;
    const v = blockChoroplethExplorerView(p, model);
    const { labels: words, metric, format, pick, values, lo, hi, stepOf, order } = v;
    const { selected, focus, dimmed, shapes } = v;
    const { regions } = p;
    type Region = (typeof regions)[number];

    const titleId = h.id('choropleth-explorer-title');
    const listTitleId = h.id('choropleth-list-title');
    const optionId = (i: number) => h.id(`choropleth-region-${i}`);
    const zoom = selected === null ? null : (shapes[model.selected] ?? null);
    const transform =
      zoom === null
        ? 'translate(0px, 0px) scale(1)'
        : `translate(${VIEW.width / 2 - ZOOM * zoom.cx}px, ${VIEW.height / 2 - ZOOM * zoom.cy}px) scale(${ZOOM})`;

    let tipIndex = model.selected;
    if (selected === null) {
      tipIndex = model.hovered >= 0 ? model.hovered : -1;
    }
    const tipShape = tipIndex >= 0 ? (shapes[tipIndex] ?? null) : null;
    const tipRegion = tipIndex >= 0 ? regions[tipIndex] : undefined;

    const hex = (i: number) => {
      const shape = shapes[i];
      const r = regions[i];
      if (shape === undefined || r === undefined) {
        return null;
      }
      const isSelected = model.selected === i;
      const isFocus =
        focus === i && (model.hovered === i || (selected === null && model.active === i));
      let stroke = 'none';
      if (isSelected) {
        stroke = 'var(--fg)';
      } else if (isFocus) {
        stroke = 'color-mix(in oklch, var(--fg) 70%, transparent)';
      }
      return h.g
        .key(`hex-${i}`)
        .attr('data-hit', `r:${i}`)
        .class(css(web.hexGroup))
        .attr('opacity', dimmed(i) && !isSelected ? '0.28' : '1')
        .children(
          h.path.key('fill').attrs({
            d: shape.d,
            fill: stepColorCss(stepOf(pick(r))),
            stroke,
            'stroke-width': isSelected ? '0.5' : '0.35',
            'stroke-linejoin': 'round',
          }),
          isSelected
            ? h.g.key('markers').children(
                r.places.map((c, k) => {
                  const spot = (MARKER_SPOTS[Math.min(4, r.places.length)] ?? [])[k] ?? [0, 0];
                  return h.circle.key(`m-${c.id}`).attrs({
                    cx: String(shape.cx + spot[0] * HEX_W * 0.47),
                    cy: String(shape.cy + spot[1] * HEX_R * 0.9),
                    r: '0.5',
                    fill: 'var(--fg)',
                    stroke: 'var(--bg)',
                    'stroke-width': '0.15',
                  });
                }),
              )
            : null,
        );
    };

    const legend = Array.from({ length: STEPS }, (_, s) => {
      const from = lo + ((hi - lo) / STEPS) * s;
      const to = lo + ((hi - lo) / STEPS) * (s + 1);
      const count = values.filter((value) => stepOf(value) === s).length;
      const pressed = model.step === s;
      return h.button
        .key(`step-${s}`)
        .attr('type', 'button')
        .attr('aria-pressed', pressed ? 'true' : 'false')
        .attr('aria-label', v.stepLabel(from, to, count))
        .class(css(blockChromeWeb.interactive, web.stepBtn))
        .on('click', Message.ToggledStep({ step: s }))
        .children(
          h.span
            .class(css(web.stepBar, model.step >= 0 && !pressed && web.stepBarDim))
            .style({ backgroundColor: stepColorCss(s) }),
          h.span
            .class(css(web.stepLabel))
            .attr('aria-hidden', 'true')
            .children(v.formatOf({ ...metric, unit: undefined })(from)),
        );
    });

    const listRow = (i: number, position: number) => {
      const r = regions[i];
      if (r === undefined) {
        return null;
      }
      const isActive = focus === i;
      return h.div
        .key(`row-${i}`)
        .attr('id', optionId(i))
        .attr('role', 'option')
        .attr('aria-selected', model.selected === i ? 'true' : 'false')
        .attr('data-hit', `r:${i}`)
        .class(css(web.listRow, isActive && web.listRowActive, dimmed(i) && web.listRowDim))
        .on('click', Message.Opened({ index: i }))
        .children(
          h.span.class(css(web.rowRank)).children(String(position + 1)),
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.rowSwatch))
            .style({ backgroundColor: stepColorCss(stepOf(pick(r))) }),
          h.span.class(css(web.rowName)).children(r.name),
          h.span.class(css(web.rowVal)).children(format(pick(r))),
        );
    };

    const cells = (place: { readonly values: Readonly<Record<string, number>> }) =>
      p.metrics.map((m) =>
        h.td
          .key(`cell-${m.id}`)
          .class(css(web.tdNum))
          .children(v.formatOf(m)(place.values[m.id] ?? 0)),
      );

    const detail = (r: Region, index: number) =>
      h.div
        .key('detail')
        .class(css(web.detailCol))
        .children(
          Button(h, { variant: 'outline', className: css(web.backBtn) })
            .attr('type', 'button')
            .onMount(focusOn({ seq: 1 }))
            .on('click', Message.Back())
            .children(Icon(h, { icon: ArrowLeft, size: 16 }), words.allRegions),
          h.h3.class(css(web.detailTitle)).children(r.name),
          h.p.class(css(web.detailSub)).children(v.ranked(index)),
          h.table.class(css(web.table)).children(
            h.thead.children(
              h.tr.class(css(web.thRow)).children(
                h.th.attr('scope', 'col').class(css(web.thLeft)).children(words.place),
                p.metrics.map((m) =>
                  h.th
                    .key(`col-${m.id}`)
                    .attr('scope', 'col')
                    .class(css(web.thRight))
                    .children(m.label),
                ),
              ),
            ),
            h.tbody.children(
              r.places.map((c) =>
                h.tr
                  .key(`place-${c.id}`)
                  .class(css(web.trBody))
                  .children(
                    h.th.attr('scope', 'row').class(css(web.tdName)).children(c.name),
                    cells(c),
                  ),
              ),
              h.tr
                .key('region-total')
                .children(
                  h.th.attr('scope', 'row').class(css(web.tdTotalName)).children(words.region),
                  cells(r),
                ),
            ),
          ),
        );

    const ready = p.status === 'ready' && !v.isEmpty;
    const header = h.header.class(css(blockChrome.header)).children(
      h.div
        .class(css(blockChrome.headerLead))
        .children(
          h.h2.attr('id', titleId).class(css(blockChrome.title)).children(p.title),
          ready && h.p.class(css(blockChrome.subtitle)).children(metric.summary),
        ),
      BlockRangePicker(h, {
        key: 'choropleth-metric',
        label: words.metric,
        options: v.metricOptions,
        value: metric.id,
        onChange: (value) => Message.PickedMetric({ value }),
      }),
    );
    if (!ready) {
      return statusCard(h, p, v, header, titleId);
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        header,
        h.div
          .key('body')
          .class(css(web.body))
          .children(
            h.div
              .key('map')
              .class(css(web.mapCol))
              .children(
                h.p.class(css(web.mapLead)).children(v.lead),
                h.div
                  .key('map-wrap')
                  .class(css(web.mapWrap))
                  .onMount(regionMapTrack({ on: '1' }))
                  .children(
                    h.div
                      .class(css(web.mapFrame))
                      .style({ aspectRatio: `${VIEW.width} / ${VIEW.height}` })
                      .children(
                        h.svg
                          .attrs({
                            viewBox: `0 0 ${VIEW.width} ${VIEW.height}`,
                            'aria-hidden': 'true',
                            class: css(web.mapSvg) ?? '',
                          })
                          .children(
                            h.g
                              .key('scene')
                              .class(css(web.mapScene))
                              .style({ transform })
                              .children(regions.map((_, i) => hex(i))),
                          ),
                      ),
                    tipShape !== null && tipRegion !== undefined
                      ? h.div
                          .key('tip')
                          .class(css(web.tip))
                          .style({
                            left: `${selected === null ? (tipShape.cx / VIEW.width) * 100 : 50}%`,
                            top:
                              selected === null
                                ? `${(tipShape.top / VIEW.height) * 100}%`
                                : `${((VIEW.height / 2 - HEX_R * ZOOM * 0.95) / VIEW.height) * 100}%`,
                          })
                          .children(
                            h.p.class(css(web.tipName)).children(tipRegion.name),
                            h.p.class(css(web.tipVal)).children(format(pick(tipRegion))),
                          )
                      : null,
                  ),
                h.div
                  .key('legend')
                  .attr('role', 'group')
                  .attr('aria-label', words.scaleHelp)
                  .class(css(web.legend))
                  .children(legend),
              ),
            selected === null
              ? h.div
                  .key('ranking')
                  .class(css(web.rankCol))
                  .onMount(regionListTrack({ on: '1' }))
                  .children(
                    h.h3
                      .attr('id', listTitleId)
                      .class(css(web.listTitle))
                      .children(metric.listTitle),
                    h.div
                      .key('list')
                      .attr('role', 'listbox')
                      .attr('tabindex', '0')
                      .attr('aria-labelledby', listTitleId)
                      .attr(
                        'aria-activedescendant',
                        model.active >= 0 ? optionId(model.active) : '',
                      )
                      .attr('aria-description', words.listHelp)
                      .class(css(web.listbox))
                      .onMount(focusOn({ seq: model.returned }))
                      .on('focus', Message.ListFocused())
                      .on(
                        'keydown',
                        ({ key }) => {
                          let msg: typeof Message.Type | undefined;
                          if (
                            [
                              'ArrowDown',
                              'ArrowUp',
                              'ArrowLeft',
                              'ArrowRight',
                              'Home',
                              'End',
                              'Enter',
                              ' ',
                            ].includes(key)
                          ) {
                            msg = Message.ListKey({ key });
                          }
                          return msg;
                        },
                        { preventDefault: true },
                      )
                      .children(order.map((i, position) => listRow(i, position))),
                  )
              : detail(selected, model.selected),
          ),
        h.p
          .key('status')
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(selected === null ? '' : v.opened(selected, model.selected)),
      );
  },
});

/** Choropleth hex-map explorer comparing 14 service regions with ranked list and clinic drilldown. */
/**
 * Regions on a hex map shaded by the metric picked, a ranked list beside it,
 * and a region's places when it opens. The legend picks out a step.
 */
export function BlockChoroplethExplorer<M>(
  h: Html.H<M>,
  options: BlockChoroplethExplorerOptions<M>,
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockChoroplethExplorerProps(options),
    onEmit: blockChoroplethExplorerEmit(options),
  });
}
