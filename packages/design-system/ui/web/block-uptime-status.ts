import { statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import {
  BAR_INK,
  REMINDERS_INDEX,
  UPTIME_DAYS,
  UPTIME_FIRST_DAY,
  UPTIME_SERVICES,
  fmtMonthDay,
  fmtWeekdayMonthDay,
  incidentOn,
  serviceByIndex,
  statusOn,
  uptimeDayDate,
} from '@repo/design-system/ui/block-uptime-status-data';
import type { BlockUptimeStatusOptions } from '@repo/design-system/ui/block-uptime-status-options';
import {
  BlockUptimeStatusMessage as Message,
  blockUptimeStatusSpec,
  blockUptimeStatusState,
  blockUptimeStatusView,
} from '@repo/design-system/ui/block-uptime-status-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  uptimeBarTrack,
  uptimeFocusOn,
} from '@repo/design-system/ui/web/internal/block-uptime-status-mount';
import {
  renderIncidentsPane,
  renderResponsePane,
  statusMark,
  tipTransform,
} from '@repo/design-system/ui/web/internal/block-uptime-status-parts';
import { blockUptimeStatusWeb as web } from '@repo/design-system/ui/web/internal/block-uptime-status.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const RADIO_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const STRIP_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' ']);
const BAR_STYLE = { good: web.barGood, watch: web.barWatch, risk: web.barRisk } as const;

const Control = Html.component(blockUptimeStatusSpec).make({
  ...blockUptimeStatusState,
  view: (h, model) => {
    const {
      sim,
      selected,
      service,
      series,
      domainLow,
      domainHigh,
      ticks,
      avgMs,
      barService,
      barDay,
      chartAt,
      chartValue,
      chartWord,
      listed,
      opened,
      uptimeOf,
      statusOf,
    } = blockUptimeStatusView(model);

    const strip = (i: number) => {
      const active = barService === i && barDay >= 0;
      const cells = Array.from({ length: UPTIME_DAYS }, (_, day) => {
        const status = statusOn(i, day, sim);
        const lit = !active || barDay === day;
        return h.span
          .key(`d${day}`)
          .attr('data-hit', `b:${i}:${day}`)
          .class(css(web.barCell))
          .children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.barMark, BAR_STYLE[status]))
              .style({ background: BAR_INK[status], opacity: lit ? '1' : '0.25' }),
          );
      });
      const found = active ? incidentOn(i, barDay, sim) : undefined;
      const tipStatus = statusOn(i, barDay, sim);
      const leftPct = ((barDay + 0.5) / UPTIME_DAYS) * 100;
      return h.div
        .key(`strip-${i}`)
        .attrs({
          role: 'application',
          tabindex: '0',
          'aria-roledescription': 'daily status strip',
          'aria-label': `${serviceByIndex(i).name}, last 90 days. Arrow keys read each day. Enter shows this service in the chart.`,
        })
        .class(css(web.strip))
        .on('focus', Message.StripFocused({ service: i }))
        .on('blur', Message.StripBlurred())
        .on(
          'keydown',
          ({ key }) => (STRIP_KEYS.has(key) ? Message.StripKey({ service: i, key }) : undefined),
          { preventDefault: true },
        )
        .children(
          ...cells,
          active
            ? h.div
                .key('tip')
                .attr('role', 'presentation')
                .class(css(web.tip))
                .style({
                  width: '208px',
                  left: `${leftPct}%`,
                  top: '-4px',
                  transform: tipTransform(leftPct),
                })
                .children(
                  h.p.class(css(web.tipSmall)).children(fmtWeekdayMonthDay(uptimeDayDate(barDay))),
                  h.p
                    .class(css(web.tipMain))
                    .children(
                      statusMark(h, tipStatus, 14),
                      found === undefined
                        ? statusLabel[tipStatus]
                        : `${statusLabel[tipStatus]}, ${found.minutes} min`,
                    ),
                  found === undefined
                    ? undefined
                    : h.p.class(css(web.tipSmall)).children(found.title),
                )
            : undefined,
        );
    };

    const row = (i: number) => {
      const s = serviceByIndex(i);
      const checked = selected === i;
      const status = statusOf(i);
      return h.div
        .key(`row-${i}`)
        .class(css(web.serviceRow, checked && web.serviceRowOn))
        .children(
          h.button
            .key('radio')
            .attrs({
              type: 'button',
              role: 'radio',
              'aria-checked': checked ? 'true' : 'false',
              tabindex: checked ? '0' : '-1',
            })
            .class(css(web.radioBtn))
            .onMount(uptimeFocusOn({ seq: checked ? model.moved : 0 }))
            .on('click', Message.Selected({ index: i }))
            .on(
              'keydown',
              ({ key }) => (RADIO_KEYS.has(key) ? Message.RadioKey({ key }) : undefined),
              { preventDefault: true },
            )
            .children(
              h.span
                .key('name')
                .class(css(web.radioNameCell))
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.radioCircle, checked && web.radioCircleOn))
                    .children(checked ? h.span.class(css(web.radioDot)) : undefined),
                  h.span.class(css(web.serviceName, blockChromeWeb.truncate)).children(s.name),
                ),
              h.span
                .key('status')
                .class(css(web.statusCell))
                .children(statusMark(h, status, 14), statusLabel[status]),
              h.span
                .key('uptime')
                .class(css(web.uptimeVal))
                .children(
                  RollingNumber(h, { key: `uptime-${i}`, text: uptimeOf(i).toFixed(2) }),
                  h.span.attr('aria-hidden', 'true').children('%'),
                  h.span.class(css(blockChromeWeb.srOnly)).children('% uptime over 90 days'),
                ),
            ),
          strip(i),
        );
    };

    const swatch = (status: Status, label: string, height: string) =>
      h.span
        .key(`legend-${status}`)
        .class(css(web.swatch))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.swatchBar))
            .style({ height, background: BAR_INK[status] }),
          h.span.children(label),
        );

    const activeBarIncident =
      barService >= 0 && barDay >= 0 ? incidentOn(barService, barDay, sim) : undefined;
    const barAnnouncement =
      barService >= 0 && barDay >= 0
        ? `${serviceByIndex(barService).name}, ${fmtWeekdayMonthDay(uptimeDayDate(barDay))}: ${statusLabel[statusOn(barService, barDay, sim)]}${activeBarIncident ? `, ${activeBarIncident.title}, ${activeBarIncident.minutes} minutes` : ''}.`
        : '';

    return h.section
      .attr('aria-labelledby', 'uptime-status-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.header.class(css(web.header)).children(
          h.div.class(css(web.headerLead)).children(
            statusMark(h, sim ? 'risk' : 'good', 20, web.headerMark),
            h.div.class(css(blockChrome.headerLead)).children(
              h.h2
                .attr('id', 'uptime-status-title')
                .class(css(web.title))
                .children(
                  sim
                    ? `${serviceByIndex(REMINDERS_INDEX).name} at risk`
                    : `All ${UPTIME_SERVICES.length} services good`,
                ),
              h.p
                .class(css(blockChrome.subtitle))
                .children(
                  sim ? 'Simulation, no clinic is affected' : 'Fernhill status, last 90 days',
                ),
            ),
          ),
          h.button
            .attrs({ type: 'button', 'aria-pressed': sim ? 'true' : 'false' })
            .class(
              css(
                blockChrome.button,
                blockChrome.h8,
                blockChrome.outline,
                blockChromeWeb.interactive,
                blockChromeWeb.hoverFill,
                blockChromeWeb.nowrap,
              ),
            )
            .on('click', Message.ToggledSimulation())
            .children(sim ? 'End simulation' : 'Simulate incident'),
        ),
        h.div
          .key('services')
          .class(css(web.servicesWrap))
          .children(
            h.div
              .key('rows')
              .attrs({
                role: 'radiogroup',
                'aria-label': 'Service shown in the response time chart',
              })
              .onMount(uptimeBarTrack({ on: '1' }))
              .children(UPTIME_SERVICES.map((_, i) => row(i))),
            h.div
              .key('axis')
              .class(css(web.axisRow))
              .children(
                h.div
                  .class(css(web.legend))
                  .children(
                    swatch('good', 'Good', '16px'),
                    swatch('watch', 'Watch', '10px'),
                    swatch('risk', 'At risk', '4px'),
                  ),
                h.div
                  .class(css(web.dates))
                  .children(
                    h.span.children(fmtMonthDay(UPTIME_FIRST_DAY)),
                    h.span.children('Today'),
                  ),
              ),
          ),
        h.div
          .key('lower')
          .class(css(web.lower))
          .children(
            renderResponsePane(h, {
              service,
              series,
              domainLow,
              domainHigh,
              ticks,
              avgMs,
              chartAt,
              chartValue,
              chartWord,
            }),
            renderIncidentsPane(h, {
              listed,
              opened,
              selected,
              lastOpen: model.lastOpen,
              returned: model.returned,
            }),
          ),
        h.p
          .key('bar-status')
          .attr('role', 'status')
          .class(css(blockChromeWeb.srOnly))
          .children(barAnnouncement),
      );
  },
});

/**
 * Service status page: five services over 90 days as daily status strips, a
 * 24-hour response time chart, incident drill-down and live outage simulation.
 */
export function BlockUptimeStatus<M>(h: Html.H<M>, options: BlockUptimeStatusOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
