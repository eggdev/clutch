import {
  REPLAY_BLUE,
  REPLAY_LAST,
  REPLAY_MOMENTS,
  REPLAY_ORANGE,
  REPLAY_SPEEDS,
  REPLAY_TODAY,
  REPLAY_TYPICAL_PATH,
  fmtReplayInt,
  fmtReplaySignedPct,
  hhmm,
  px,
  py,
  smoothSpline,
} from '@repo/design-system/ui/block-line-replay-data';
import type { BlockLineReplayOptions } from '@repo/design-system/ui/block-line-replay-options';
import {
  BlockLineReplayMessage as Message,
  blockLineReplaySpec,
  blockLineReplayState,
  blockLineReplayView,
} from '@repo/design-system/ui/block-line-replay-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockLineReplayWeb as web } from '@repo/design-system/ui/web/internal/block-line-replay.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { Pause, Play } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockLineReplaySpec).make({
  ...blockLineReplayState,
  view: (h, model) => {
    const { step, now, base, against, peak, peakVal, reached, current, status } =
      blockLineReplayView(model);

    const slice = REPLAY_TODAY.slice(0, step + 1).map((v, i) => [px(i), py(v)] as const);
    const line = smoothSpline(slice);
    const area = slice.length > 1 ? `${line} L ${px(step).toFixed(3)} 100 L 0 100 Z` : '';
    const x = px(step);
    const flip = x > 62;

    const statCell = (
      label: string,
      last: boolean,
      ...children: ReadonlyArray<View.Content<typeof Message.Type, never>>
    ) =>
      h.div
        .class(css(web.statCell, last && web.statCellLast))
        .children(
          h.p.class(css(web.statLabel)).children(label),
          h.p.class(css(web.statValue)).children(...children),
        );

    return h.section
      .class(css(blockChrome.card))
      .attr('aria-labelledby', 'line-replay-title')
      .children(
        h.header.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'line-replay-title')
                .class(css(blockChrome.title))
                .children('Booking page, Thursday replay'),
              h.p
                .class(css(blockChrome.subtitle))
                .children('People on the page every ten minutes, against a typical Thursday'),
            ),
          h.p
            .class(css(web.legend))
            .attr('aria-hidden', 'true')
            .children(
              h.span
                .class(css(web.legendItem))
                .children(
                  h.span.class(css(web.lineToday)).style({ borderColor: REPLAY_BLUE }),
                  'Today',
                ),
              h.span
                .class(css(web.legendItem))
                .children(h.span.class(css(web.lineTypical)), 'Typical'),
            ),
        ),
        h.div
          .class(css(web.statGrid))
          .children(
            statCell('Time', false, RollingNumber(h, { key: 'lr-time', text: hhmm(step) })),
            statCell(
              'On the page',
              false,
              RollingNumber(h, { key: 'lr-now', text: fmtReplayInt(now) }),
            ),
            statCell(
              'Against typical',
              false,
              RollingNumber(h, { key: 'lr-against', text: fmtReplaySignedPct(against) }),
            ),
            statCell(
              'Peak so far',
              true,
              RollingNumber(h, { key: 'lr-peak', text: fmtReplayInt(peakVal) }),
              h.span.class(css(web.statSub)).children(`at ${hhmm(peak)}`),
            ),
          ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(status),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.div
              .class(css(web.chartBox))
              .attr('data-chart', '')
              .children(
                ...[0, 1, 2, 3].map((k) =>
                  h.div
                    .key(`grid-${k}`)
                    .class(css(web.gridLine))
                    .style({ top: `${(k / 3) * 100}%` }),
                ),
                h.svg
                  .attrs({
                    viewBox: '0 0 100 100',
                    preserveAspectRatio: 'none',
                    role: 'img',
                    'aria-label':
                      'People on the booking page today against a typical Thursday, in ten minute steps',
                    class: css(web.chartSvg),
                  })
                  .children(
                    h.path.key('typical').attrs({
                      d: REPLAY_TYPICAL_PATH,
                      fill: 'none',
                      stroke: 'var(--fg-muted)',
                      'stroke-width': '1.25',
                      'stroke-dasharray': '3 3',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                    area
                      ? h.path.key('area').attrs({
                          d: area,
                          fill: REPLAY_BLUE,
                          'fill-opacity': '0.12',
                          stroke: 'none',
                        })
                      : null,
                    h.path.key('today').attrs({
                      d: line,
                      fill: 'none',
                      stroke: REPLAY_BLUE,
                      'stroke-width': '2',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    }),
                  ),
                h.div
                  .key('playhead')
                  .class(css(web.playhead))
                  .style({ left: `${x}%` }),
                ...REPLAY_MOMENTS.map((m, i) =>
                  reached[i]
                    ? h.span
                        .key(`mark-${i}`)
                        .attr('aria-hidden', 'true')
                        .class(css(web.markPin))
                        .style({
                          left: `${px(m.step)}%`,
                          top: `${py(REPLAY_TODAY[m.step] ?? 0)}%`,
                          background: REPLAY_ORANGE,
                        })
                        .children(String(i + 1))
                    : null,
                ),
                h.span
                  .key('point')
                  .attr('aria-hidden', 'true')
                  .class(css(web.pointDot))
                  .style({
                    left: `${x}%`,
                    top: `${py(now)}%`,
                    borderColor: REPLAY_BLUE,
                  }),
                h.div
                  .key('tip')
                  .attr('aria-hidden', 'true')
                  .class(css(web.tooltip))
                  .style({
                    ...(flip
                      ? { right: `calc(${100 - x}% + 16px)` }
                      : { left: `calc(${x}% + 16px)` }),
                    bottom: `calc(${100 - py(now)}% - 6px)`,
                  })
                  .children(
                    h.p.class(css(web.tipTime, blockChromeWeb.tabular)).children(hhmm(step)),
                    h.p
                      .class(css(web.tipRow))
                      .children(
                        h.span
                          .class(css(web.tipLegend))
                          .children(
                            h.span.class(css(web.lineToday)).style({ borderColor: REPLAY_BLUE }),
                            'Today',
                          ),
                        h.span
                          .class(css(web.tipVal, blockChromeWeb.tabular))
                          .children(fmtReplayInt(now)),
                      ),
                    h.p
                      .class(css(web.tipRow, web.tipRowMt))
                      .children(
                        h.span
                          .class(css(web.tipLegend))
                          .children(h.span.class(css(web.lineTypical)), 'Typical'),
                        h.span
                          .class(css(web.tipVal, blockChromeWeb.tabular))
                          .children(fmtReplayInt(base)),
                      ),
                  ),
              ),
            h.div
              .class(css(web.axisRow, blockChromeWeb.tabular))
              .attr('aria-hidden', 'true')
              .children(
                h.span.children('00:00'),
                h.span.children('12:00'),
                h.span.children(hhmm(REPLAY_LAST)),
              ),
            h.div.class(css(web.controlsRow)).children(
              Button(h, {
                size: 'icon',
                onPress: Message.Toggled(),
                className: css(web.playBtn),
              })
                .attr('aria-label', model.playing ? 'Pause' : 'Play')
                .children(Icon(h, { icon: model.playing ? Pause : Play, size: 16 })),
              h.div.class(css(web.sliderWrap)).children(
                Slider(h, {
                  key: 'line-replay-scrub',
                  value: [step],
                  min: 0,
                  max: REPLAY_LAST,
                  step: 1,
                  onValueChange: (v) => Message.Seeked({ to: v[0] ?? 0 }),
                  attrs: { 'aria-label': `Time of day, ${hhmm(step)}` },
                }),
              ),
              h.div
                .class(css(blockChrome.picker))
                .attr('role', 'group')
                .attr('aria-label', 'Speed')
                .children(
                  REPLAY_SPEEDS.map((opt) =>
                    h.button
                      .key(opt.value)
                      .attr('type', 'button')
                      .attr('aria-pressed', model.speed === opt.value ? 'true' : 'false')
                      .class(
                        css(
                          blockChrome.pickerItem,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          model.speed === opt.value && blockChrome.pickerItemOn,
                        ),
                      )
                      .on('click', Message.Sped({ speed: opt.value }))
                      .children(opt.label),
                  ),
                ),
            ),
          ),
          h.aside
            .attr('aria-labelledby', 'line-replay-moments')
            .class(css(web.aside))
            .children(
              h.h3
                .attr('id', 'line-replay-moments')
                .class(css(web.asideTitle))
                .children('Key moments'),
              h.ol.class(css(web.momentsList)).children(
                ...REPLAY_MOMENTS.map((m, i) =>
                  h.li.key(`moment-${i}`).children(
                    h.button
                      .attr('type', 'button')
                      .attr('aria-current', current === i ? 'step' : undefined)
                      .class(
                        css(
                          web.momentBtn,
                          blockChromeWeb.buttonReset,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                        ),
                      )
                      .on('click', Message.Jumped({ index: i }))
                      .children(
                        h.span
                          .attr('aria-hidden', 'true')
                          .class(
                            css(
                              web.momentBadge,
                              blockChromeWeb.tabular,
                              reached[i] && web.momentBadgeReached,
                            ),
                          )
                          .style(reached[i] ? { background: REPLAY_ORANGE } : {})
                          .children(String(i + 1)),
                        h.span
                          .class(css(web.momentTextCol))
                          .children(
                            h.span
                              .class(css(web.momentTitle, reached[i] && web.momentTitleReached))
                              .children(`${hhmm(m.step)} ${m.title}`),
                            reached[i] ? h.span.class(css(web.momentDesc)).children(m.text) : null,
                          ),
                      ),
                  ),
                ),
              ),
            ),
        ),
      );
  },
});

export function BlockLineReplay<M>(h: Html.H<M>, options: BlockLineReplayOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
