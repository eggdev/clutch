import {
  BILLING_BUDGET,
  BILLING_CHANNELS,
  BILLING_INVOICES,
  MAX_ALERTS,
  fmtNum,
  fmtUnitPrice,
  fmtUsd0,
  reachedOn,
} from '@repo/design-system/ui/block-usage-billing-data';
import type { MeterItem } from '@repo/design-system/ui/block-usage-billing-data';
import {
  BlockUsageBillingMessage as Message,
  alertValue,
} from '@repo/design-system/ui/block-usage-billing-state';
import type { BillingAlert } from '@repo/design-system/ui/block-usage-billing-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockUsageBillingWeb as web } from '@repo/design-system/ui/web/internal/block-usage-billing.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { Check, Download, Plus, Trash2, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof Message.Type>;

export function renderBillingMeter(h: H, m: MeterItem) {
  const pct = Math.min(100, Math.round((m.used / m.limit) * 100));
  return h.div
    .key(m.id)
    .class(css(web.meter))
    .children(
      h.p.class(css(web.meterTitle)).children(m.label),
      h.p
        .class(css(web.meterUsage))
        .children(
          `${fmtNum(m.used)} ${m.unit}`,
          h.span.class(css(web.meterLimit)).children(` of ${fmtNum(m.limit)} ${m.unit}`),
        ),
      h.div
        .attrs({
          role: 'progressbar',
          'aria-label': `${m.label}: ${fmtNum(m.used)} of ${fmtNum(m.limit)} ${m.unit}`,
          'aria-valuemin': '0',
          'aria-valuemax': '100',
          'aria-valuenow': String(pct),
        })
        .class(css(web.track))
        .children(h.div.class(css(web.fill)).style({ width: `${pct}%`, backgroundColor: m.color })),
      h.p
        .class(css(web.meterNote))
        .children(
          m.tone === 'ok'
            ? undefined
            : h.span
                .class(css(web.warnBadge))
                .children(
                  Icon(h, { icon: TriangleAlert, size: 12 }),
                  m.tone === 'over' ? 'Over the limit' : 'Near the limit',
                ),
          m.tone === 'over'
            ? `${fmtNum(m.used - m.limit)} ${m.unit} over. Then ${fmtUnitPrice(m.overPrice)} a ${m.per}.`
            : `Then ${fmtUnitPrice(m.overPrice)} a ${m.per}`,
        ),
    );
}

export function renderBillingAlerts(h: H, alerts: ReadonlyArray<BillingAlert>) {
  const atMaxAlerts = alerts.length >= MAX_ALERTS;
  return h.div.class(css(web.leftPane)).children(
    h.h3.class(css(web.sectionTitle)).children('Spend alerts'),
    h.p.class(css(web.sectionSub)).children('We tell you when spend passes each amount.'),
    h.ul.class(css(web.alertList)).children(
      alerts.map((alert) => {
        const value = alertValue(alert);
        return h.li
          .key(`alert-${alert.id}`)
          .class(css(web.alertItem))
          .children(
            h.div.class(css(web.alertRow)).children(
              h.span.attr('aria-hidden', 'true').class(css(web.dollar)).children('$'),
              h.input
                .attrs({
                  type: 'text',
                  inputmode: 'numeric',
                  autocomplete: 'off',
                  'aria-label': `Alert amount, ${fmtUsd0(value)}`,
                })
                .value(alert.amount)
                .class(css(web.amountInput))
                .on('input', ({ value: next }) =>
                  Message.EditedAlert({ id: alert.id, value: next }),
                ),
              h.div
                .attrs({ role: 'group', 'aria-label': 'Send to' })
                .class(css(web.channelGroup))
                .children(
                  BILLING_CHANNELS.map((c) => {
                    const on = alert.channels.includes(c.id);
                    return h.button
                      .key(`${alert.id}-${c.id}`)
                      .attrs({ type: 'button', 'aria-pressed': on ? 'true' : 'false' })
                      .class(
                        css(
                          blockChrome.button,
                          on ? blockChrome.secondary : blockChrome.ghost,
                          web.channelBtn,
                          blockChromeWeb.interactive,
                          blockChromeWeb.hoverFill,
                        ),
                      )
                      .on('click', Message.ToggledChannel({ id: alert.id, channel: c.id }))
                      .children(Icon(h, { icon: c.icon, size: 14 }), c.label);
                  }),
                ),
              h.span.class(css(web.spacer)),
              h.button
                .attrs({ type: 'button', 'aria-label': `Remove the ${fmtUsd0(value)} alert` })
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.ghost,
                    web.iconBtn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.hoverFill,
                  ),
                )
                .on('click', Message.RemovedAlert({ id: alert.id }))
                .children(Icon(h, { icon: Trash2, size: 14 })),
            ),
            h.p
              .class(css(web.alertCaption))
              .children(
                `${Math.round((value / BILLING_BUDGET) * 100)}% of the budget. ${reachedOn(value)}`,
              ),
          );
      }),
    ),
    h.button
      .attr('type', 'button')
      .disabled(atMaxAlerts)
      .class(
        css(
          blockChrome.button,
          blockChrome.h8,
          blockChrome.ghost,
          web.addBtn,
          blockChromeWeb.interactive,
          blockChromeWeb.hoverFill,
          atMaxAlerts && blockChrome.disabled,
          atMaxAlerts && blockChromeWeb.disabled,
        ),
      )
      .on('click', Message.AddedAlert())
      .children(Icon(h, { icon: Plus, size: 14 }), 'Add an alert'),
  );
}

export function renderBillingInvoices(h: H, notice: string) {
  return h.div.class(css(web.rightPane)).children(
    h.div.children(
      h.h3.class(css(web.sectionTitle)).children('Past invoices'),
      h.ul.class(css(web.invoiceList)).children(
        BILLING_INVOICES.map((inv) =>
          h.li
            .key(inv.date)
            .class(css(web.invoiceRow))
            .children(
              h.div
                .class(css(web.invoiceLead))
                .children(
                  h.span.class(css(web.invoiceDate)).children(inv.date),
                  h.span.class(css(web.invoicePlan)).children('Practice, usage'),
                ),
              h.div
                .class(css(web.invoiceRight))
                .children(
                  h.span
                    .class(css(web.invoiceAmount))
                    .children(
                      RollingNumber(h, { key: `invoice-${inv.date}`, text: fmtUsd0(inv.amount) }),
                    ),
                  h.span.class(css(web.paid)).children(Icon(h, { icon: Check, size: 12 }), 'Paid'),
                ),
              h.button
                .attrs({ type: 'button', 'aria-label': `Download invoice, ${inv.date}` })
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.ghost,
                    web.iconBtn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.hoverFill,
                  ),
                )
                .on('click', Message.Downloaded({ date: inv.date }))
                .children(Icon(h, { icon: Download, size: 14 })),
            ),
        ),
      ),
      h.p.attr('role', 'status').class(css(web.notice)).children(notice),
    ),
  );
}
