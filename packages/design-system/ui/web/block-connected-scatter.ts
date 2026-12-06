import {
  SCATTER_BAD,
  SCATTER_CHANNEL_OPTIONS,
  SCATTER_GOOD,
  SCATTER_LAST,
  SCATTER_MONTHS,
  SCATTER_SKY,
  SCATTER_TARGET_COST,
  SCATTER_TARGET_MONTHS,
  SCATTER_X,
  SCATTER_Y,
  SCATTER_ZONE_BG,
  fmtDec,
  fmtInt,
  fmtUsd,
  scatterCost,
  scatterInTarget,
  scatterPx,
  scatterPy,
} from '@repo/design-system/ui/block-connected-scatter-data';
import type { BlockConnectedScatterOptions } from '@repo/design-system/ui/block-connected-scatter-options';
import {
  BlockConnectedScatterMessage as Message,
  blockConnectedScatterSpec,
  blockConnectedScatterState,
  blockConnectedScatterView,
} from '@repo/design-system/ui/block-connected-scatter-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockConnectedScatterWeb as web } from '@repo/design-system/ui/web/internal/block-connected-scatter.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Pause, Play } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockConnectedScatterSpec).make({
  ...blockConnectedScatterState,
  view: (h, model) => {
    const { id, channel, rows, index, row, ok, points, monthLabel, description } =
      blockConnectedScatterView(model);

    const pathD = (n: number) =>
      points
        .slice(0, n + 1)
        .map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`)
        .join(' ');

    const labelPill = (text: string, p: { readonly x: number; readonly y: number }, key: string) =>
      h.span
        .key(key)
        .attr('aria-hidden', 'true')
        .class(css(web.labelPill))
        .style({ left: `${p.x}%`, top: `calc(${p.y}% + 10px)` })
        .children(text);

    const stat = (label: string, value: string, key: string) =>
      h.div
        .key(key)
        .children(
          h.dt.class(css(web.statTerm)).children(label),
          h.dd
            .class(css(web.statValue))
            .children(RollingNumber(h, { key: `${key}-value`, text: value })),
        );

    const startPoint = points[0] ?? { x: 0, y: 0 };
    const lastPoint = points[SCATTER_LAST] ?? startPoint;
    const currentPoint = points[index] ?? startPoint;

    return h.section
      .attr('aria-labelledby', 'connected-scatter-title')
      .class(css(blockChrome.card))
      .children(
        h.div.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'connected-scatter-title')
                .class(css(blockChrome.title))
                .children('Cost of new clinics'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('Target: under $1,500, back in 12 months'),
            ),
          BlockRangePicker(h, {
            key: 'connected-scatter-channel',
            label: 'Channel',
            options: SCATTER_CHANNEL_OPTIONS,
            value: id,
            onChange: (value) => Message.PickedChannel({ value }),
          }),
        ),
        h.div
          .key('body')
          .class(css(web.body))
          .children(
            h.div
              .key('chart')
              .class(css(web.chartCol))
              .children(
                h.p.class(css(web.axisLabel)).children('Months to earn back'),
                h.div
                  .class(css(web.plotRow))
                  .attrs({
                    role: 'img',
                    'aria-label': `Cost per clinic against months to earn it back, month by month, for ${channel.label}. The axes start at ${fmtUsd(SCATTER_X.lo)} and ${SCATTER_Y.lo} months. ${description}`,
                  })
                  .children(
                    h.div
                      .key('y')
                      .attr('aria-hidden', 'true')
                      .class(css(web.yAxis))
                      .children(
                        ...SCATTER_Y.ticks.map((t) =>
                          h.span
                            .key(`y-${t}`)
                            .class(css(web.yTick))
                            .style({ top: `${scatterPy(t)}%` })
                            .children(String(t)),
                        ),
                      ),
                    h.div
                      .key('plot')
                      .class(css(web.plot))
                      .children(
                        ...SCATTER_Y.ticks.slice(0, -1).map((t) =>
                          h.div
                            .key(`grid-${t}`)
                            .attr('aria-hidden', 'true')
                            .class(css(web.gridLine))
                            .style({ top: `${scatterPy(t)}%` }),
                        ),
                        h.div
                          .key('zone')
                          .attr('aria-hidden', 'true')
                          .class(css(web.zone))
                          .style({
                            width: `${scatterPx(SCATTER_TARGET_COST)}%`,
                            height: `${100 - scatterPy(SCATTER_TARGET_MONTHS)}%`,
                            backgroundColor: SCATTER_ZONE_BG,
                          })
                          .children(
                            h.span
                              .class(css(web.zoneLabel))
                              .style({ color: SCATTER_GOOD })
                              .children('Target zone'),
                          ),
                        h.svg
                          .key('lines')
                          .attrs({
                            viewBox: '0 0 100 100',
                            preserveAspectRatio: 'none',
                            'aria-hidden': 'true',
                            class: css(web.svgLines),
                          })
                          .children(
                            h.path.key('ghost').attrs({
                              d: pathD(SCATTER_LAST),
                              fill: 'none',
                              stroke: 'var(--fg-muted)',
                              'stroke-opacity': '0.45',
                              'stroke-width': '1',
                              'stroke-dasharray': '4 4',
                              'vector-effect': 'non-scaling-stroke',
                            }),
                            h.path.key('trail').attrs({
                              d: pathD(index),
                              fill: 'none',
                              stroke: SCATTER_SKY,
                              'stroke-width': '1.5',
                              'stroke-linejoin': 'round',
                              'vector-effect': 'non-scaling-stroke',
                            }),
                          ),
                        ...points.map((p, i) =>
                          h.span
                            .key(`dot-${i}`)
                            .attr('aria-hidden', 'true')
                            .class(css(web.dot, i > index && web.dotFuture))
                            .style({
                              left: `${p.x}%`,
                              top: `${p.y}%`,
                              backgroundColor: i > index ? 'var(--fg-muted)' : SCATTER_SKY,
                              opacity: i > index ? '0.65' : '1',
                              display: i === index ? 'none' : 'block',
                            }),
                        ),
                        h.span
                          .key('current')
                          .attr('aria-hidden', 'true')
                          .class(css(web.dotCurrent))
                          .style({
                            left: `${currentPoint.x}%`,
                            top: `${currentPoint.y}%`,
                            backgroundColor: SCATTER_SKY,
                          }),
                        labelPill('Start', startPoint, 'start'),
                        labelPill('Latest', lastPoint, 'latest'),
                      ),
                  ),
                h.div
                  .key('x')
                  .attr('aria-hidden', 'true')
                  .class(css(web.xAxis))
                  .children(
                    ...SCATTER_X.ticks.map((t, i) =>
                      h.span
                        .key(`x-${t}`)
                        .class(
                          css(
                            web.xTick,
                            i === SCATTER_X.ticks.length - 1
                              ? web.xTickEnd
                              : i > 0 && web.xTickCenter,
                          ),
                        )
                        .style({ left: `${scatterPx(t)}%` })
                        .children(fmtUsd(t)),
                    ),
                  ),
                h.p.class(css(web.xCaption)).children('Cost per clinic'),
                h.div
                  .key('scrub')
                  .class(css(web.scrubRow))
                  .children(
                    Button(h, {
                      variant: 'outline',
                      size: 'sm',
                      className: css(web.playBtn),
                      onPress: Message.TogglePlay(),
                    })
                      .attr('aria-pressed', model.playing ? 'true' : 'false')
                      .children(
                        Icon(h, { icon: model.playing ? Pause : Play, size: 16 }),
                        model.playing ? 'Pause' : 'Play',
                      ),
                    h.div
                      .key('scrubber')
                      .class(css(web.scrubber))
                      .children(
                        h.div
                          .class(css(web.scrubHead))
                          .children(
                            h.span.class(css(web.scrubLabel)).children('Month'),
                            h.span
                              .class(css(web.scrubMonth))
                              .attr('aria-hidden', 'true')
                              .children(monthLabel),
                          ),
                        Slider(h, {
                          key: 'connected-scatter-month',
                          value: [index],
                          min: 0,
                          max: SCATTER_LAST,
                          step: 1,
                          onValueChange: ([next]) =>
                            next === undefined ? undefined : Message.Scrubbed({ index: next }),
                          attrs: { 'aria-label': 'Month', 'aria-valuetext': monthLabel },
                        }),
                      ),
                  ),
              ),
            h.div
              .key('figures')
              .class(css(web.figuresCol))
              .children(
                h.p.class(css(web.monthHeading)).children(monthLabel),
                h.p
                  .key('status')
                  .class(css(web.statusRow))
                  .attr('aria-live', 'polite')
                  .style({ color: ok ? SCATTER_GOOD : SCATTER_BAD })
                  .children(
                    h.span
                      .attr('aria-hidden', 'true')
                      .class(css(web.statusDot))
                      .style({ backgroundColor: ok ? SCATTER_GOOD : SCATTER_BAD }),
                    ok ? 'In target' : 'Out of target',
                  ),
                h.dl
                  .class(css(web.statList))
                  .children(
                    stat('Spend', fmtUsd(row.spend), 'spend'),
                    stat('Clinics won', fmtInt(row.won), 'won'),
                    stat('Cost per clinic', fmtUsd(scatterCost(row)), 'cost'),
                    stat('Months to earn back', fmtDec(row.months), 'months'),
                  ),
              ),
          ),
        h.p.class(css(blockChromeWeb.srOnly)).children(description),
        h.table
          .key('table')
          .class(css(blockChromeWeb.srOnly))
          .children(
            h.caption.children(`Each month for ${channel.label}`),
            h.thead.children(
              h.tr.children(
                ...[
                  'Month',
                  'Spend',
                  'Clinics won',
                  'Cost per clinic',
                  'Months to earn back',
                  'Target',
                ].map((col) => h.th.key(col).attr('scope', 'col').children(col)),
              ),
            ),
            h.tbody.children(
              ...rows.map((r, i) =>
                h.tr
                  .key(`row-${i}`)
                  .children(
                    h.th.attr('scope', 'row').children(SCATTER_MONTHS[i] ?? ''),
                    h.td.children(fmtUsd(r.spend)),
                    h.td.children(fmtInt(r.won)),
                    h.td.children(fmtUsd(scatterCost(r))),
                    h.td.children(fmtDec(r.months)),
                    h.td.children(scatterInTarget(r) ? 'In target' : 'Out of target'),
                  ),
              ),
            ),
          ),
      );
  },
});

export function BlockConnectedScatter<M>(h: Html.H<M>, options: BlockConnectedScatterOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
