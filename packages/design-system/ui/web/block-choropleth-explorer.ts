import {
  HEX_R,
  HEX_W,
  MARKER_SPOTS,
  METRIC_OPTIONS,
  REGIONS,
  SHAPES,
  STEPS,
  VIEW,
  ZOOM,
  fmt,
  fmtDec,
  stepColorCss,
} from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { Region } from '@repo/design-system/ui/block-choropleth-explorer-data';
import type { BlockChoroplethExplorerOptions } from '@repo/design-system/ui/block-choropleth-explorer-options';
import {
  BlockChoroplethExplorerMessage as Message,
  blockChoroplethExplorerSpec,
  blockChoroplethExplorerState,
  blockChoroplethExplorerView,
} from '@repo/design-system/ui/block-choropleth-explorer-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  focusOn,
  regionListTrack,
  regionMapTrack,
} from '@repo/design-system/ui/web/internal/block-choropleth-explorer-mount';
import { blockChoroplethExplorerWeb as web } from '@repo/design-system/ui/web/internal/block-choropleth-explorer.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ArrowLeft } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const optionId = (i: number) => `choropleth-region-${i}`;

const Control = Html.component(blockChoroplethExplorerSpec).make({
  ...blockChoroplethExplorerState,
  view: (h, model) => {
    const {
      metric,
      values,
      lo,
      hi,
      stepOf,
      order,
      highest,
      lowest,
      selected,
      focus,
      dimmed,
      rankOf,
    } = blockChoroplethExplorerView(model);

    const titleId = h.id('choropleth-explorer-title');
    const listTitleId = h.id('choropleth-list-title');
    const zoom = selected === null ? null : (SHAPES[model.selected] ?? null);
    const transform =
      zoom === null
        ? 'translate(0px, 0px) scale(1)'
        : `translate(${VIEW.width / 2 - ZOOM * zoom.cx}px, ${VIEW.height / 2 - ZOOM * zoom.cy}px) scale(${ZOOM})`;

    let tipIndex = model.selected;
    if (selected === null) {
      tipIndex = model.hovered >= 0 ? model.hovered : -1;
    }
    const tipShape = tipIndex >= 0 ? (SHAPES[tipIndex] ?? null) : null;
    const tipRegion = tipIndex >= 0 ? REGIONS[tipIndex] : undefined;

    const hex = (i: number) => {
      const shape = SHAPES[i];
      const r = REGIONS[i];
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
            fill: stepColorCss(stepOf(metric.pick(r))),
            stroke,
            'stroke-width': isSelected ? '0.5' : '0.35',
            'stroke-linejoin': 'round',
          }),
          isSelected
            ? h.g.key('markers').children(
                r.clinics.map((c, k) => {
                  const spot = (MARKER_SPOTS[Math.min(4, r.clinics.length)] ?? [])[k] ?? [0, 0];
                  return h.circle.key(`m-${c.name}`).attrs({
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
      const count = values.filter((v) => stepOf(v) === s).length;
      const pressed = model.step === s;
      return h.button
        .key(`step-${s}`)
        .attr('type', 'button')
        .attr('aria-pressed', pressed ? 'true' : 'false')
        .attr(
          'aria-label',
          `From ${metric.format(from)} to ${metric.format(to)}, ${count} ${count === 1 ? 'region' : 'regions'}`,
        )
        .class(css(blockChromeWeb.interactive, web.stepBtn))
        .on('click', Message.ToggledStep({ step: s }))
        .children(
          h.span
            .class(css(web.stepBar, model.step >= 0 && !pressed && web.stepBarDim))
            .style({ backgroundColor: stepColorCss(s) }),
          h.span
            .class(css(web.stepLabel))
            .attr('aria-hidden', 'true')
            .children(metric.format(from).replace(' days', '')),
        );
    });

    const listRow = (i: number, position: number) => {
      const r = REGIONS[i];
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
            .style({ backgroundColor: stepColorCss(stepOf(metric.pick(r))) }),
          h.span.class(css(web.rowName)).children(r.name),
          h.span.class(css(web.rowVal)).children(metric.format(metric.pick(r))),
        );
    };

    const detail = (r: Region, index: number) =>
      h.div
        .key('detail')
        .class(css(web.detailCol))
        .children(
          Button(h, { variant: 'outline', className: css(web.backBtn) })
            .attr('type', 'button')
            .onMount(focusOn({ seq: 1 }))
            .on('click', Message.Back())
            .children(Icon(h, { icon: ArrowLeft, size: 16 }), 'All regions'),
          h.h3.class(css(web.detailTitle)).children(r.name),
          h.p
            .class(css(web.detailSub))
            .children(
              `Ranked ${rankOf(index)} of ${REGIONS.length} for ${metric.label.toLowerCase()}`,
            ),
          h.table.class(css(web.table)).children(
            h.thead.children(
              h.tr
                .class(css(web.thRow))
                .children(
                  h.th.attr('scope', 'col').class(css(web.thLeft)).children('Clinic'),
                  h.th.attr('scope', 'col').class(css(web.thRight)).children('Bookings'),
                  h.th.attr('scope', 'col').class(css(web.thRight)).children('No-shows'),
                  h.th.attr('scope', 'col').class(css(web.thRight)).children('Wait'),
                ),
            ),
            h.tbody.children(
              r.clinics.map((c) =>
                h.tr
                  .key(`clinic-${c.name}`)
                  .class(css(web.trBody))
                  .children(
                    h.th.attr('scope', 'row').class(css(web.tdName)).children(c.name),
                    h.td.class(css(web.tdNum)).children(fmt(c.bookings)),
                    h.td.class(css(web.tdNum)).children(`${fmtDec(c.noShows)}%`),
                    h.td.class(css(web.tdNum)).children(fmtDec(c.wait)),
                  ),
              ),
              h.tr
                .key('region-total')
                .children(
                  h.th.attr('scope', 'row').class(css(web.tdTotalName)).children('Region'),
                  h.td.class(css(web.tdNum)).children(fmt(r.bookings)),
                  h.td.class(css(web.tdNum)).children(`${fmtDec(r.noShows)}%`),
                  h.td.class(css(web.tdNum)).children(fmtDec(r.wait)),
                ),
            ),
          ),
        );

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2.attr('id', titleId).class(css(blockChrome.title)).children('Service regions'),
              h.p.class(css(blockChrome.subtitle)).children(metric.subtitle()),
            ),
          BlockRangePicker(h, {
            key: 'choropleth-metric',
            label: 'Figure on the map',
            options: METRIC_OPTIONS,
            value: metric.id,
            onChange: (value) => Message.PickedMetric({ value }),
          }),
        ),
        h.div
          .key('body')
          .class(css(web.body))
          .children(
            h.div
              .key('map')
              .class(css(web.mapCol))
              .children(
                h.p
                  .class(css(web.mapLead))
                  .children(`${highest.name} is highest, ${lowest.name} lowest.`),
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
                              .children(REGIONS.map((_, i) => hex(i))),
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
                            h.p
                              .class(css(web.tipVal))
                              .children(metric.format(metric.pick(tipRegion))),
                          )
                      : null,
                  ),
                h.div
                  .key('legend')
                  .attr('role', 'group')
                  .attr(
                    'aria-label',
                    'Scale. A stronger blue is higher. Press a step to pick out its regions.',
                  )
                  .class(css(web.legend))
                  .children(legend),
              ),
            selected === null
              ? h.div
                  .key('ranking')
                  .class(css(web.rankCol))
                  .onMount(regionListTrack({ on: '1' }))
                  .children(
                    h.h3.attr('id', listTitleId).class(css(web.listTitle)).children(metric.list),
                    h.div
                      .key('list')
                      .attr('role', 'listbox')
                      .attr('tabindex', '0')
                      .attr('aria-labelledby', listTitleId)
                      .attr(
                        'aria-activedescendant',
                        model.active >= 0 ? optionId(model.active) : '',
                      )
                      .attr(
                        'aria-description',
                        'Regions by figure, highest first. Use the arrow keys to walk the regions and Enter to open one.',
                      )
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
          .children(
            selected === null
              ? ''
              : `${selected.name}: ${metric.format(metric.pick(selected))}, ranked ${rankOf(model.selected)} of ${REGIONS.length} for ${metric.label.toLowerCase()}.`,
          ),
      );
  },
});

/** Choropleth hex-map explorer comparing 14 service regions with ranked list and clinic drilldown. */
export function BlockChoroplethExplorer<M>(
  h: Html.H<M>,
  options: BlockChoroplethExplorerOptions = {},
) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
