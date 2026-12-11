import {
  CARD_ART,
  LIMIT_PILL,
  METER_FILL,
  cardGradientCss,
  usd0,
} from '@repo/design-system/ui/block-billing-overview-data';
import type {
  Invoice,
  Meter,
  UsageState,
} from '@repo/design-system/ui/block-billing-overview-data';
import { blockBillingLists as l } from '@repo/design-system/ui/styles/block-billing-lists';
import { blockBillingOverview as s } from '@repo/design-system/ui/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { textField } from '@repo/design-system/ui/styles/text-field';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { blockBillingOverviewWeb as web } from '@repo/design-system/ui/web/internal/block-billing-overview.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Download, TriangleAlert } from 'lucide';

/** The class of a block button: the shared chrome plus the looks it takes. */
export const button = (...looks: ReadonlyArray<stylex.StyleXStyles | false>) =>
  css(
    blockChrome.button,
    blockChromeWeb.buttonReset,
    blockChromeWeb.interactive,
    blockChromeWeb.nowrap,
    ...looks,
  );

/** The disabled look: dimmed and out of the pointer's reach. */
export const dimmed = (off: boolean): ReadonlyArray<stylex.StyleXStyles> =>
  off ? [blockChrome.disabled, blockChromeWeb.disabled] : [];

/** The payment card: the brand, the last four digits, the holder and the expiry, on a gradient. */
export const CardArt = <M>(
  h: Html.H<M>,
  card: {
    readonly label: string;
    readonly last4: string;
    readonly holder: string;
    readonly expiry: string;
  },
) =>
  h.div
    .attr('role', 'img')
    .attr('aria-label', card.label)
    .class(css(s.cardArt))
    .style({
      backgroundImage: cardGradientCss(),
      color: CARD_ART.ink,
      boxShadow: CARD_ART.shadow,
    })
    .children(
      h.div
        .class(css(s.artTop))
        .children(
          h.span.class(css(s.artBrand)).children('Fernhill billing'),
          h.span.class(css(s.artNetwork)).children('Visa'),
        ),
      h.p.class(css(s.artNumber, web.tabular, web.widest)).children(`•••• ${card.last4}`),
      h.div
        .class(css(s.artBottom))
        .children(
          h.span.children(card.holder),
          h.span.class(css(web.tabular)).children(card.expiry),
        ),
    );

/** A labelled single-line field on the design system's text field. */
export const Field = <M>(
  h: Html.H<M>,
  o: {
    readonly id: string;
    readonly label: string;
    readonly value: string;
    readonly invalid: boolean;
    readonly onInput: (value: string) => M | undefined;
    readonly extra?: Readonly<globalThis.Record<string, string>>;
  },
) =>
  h.div.class(css(s.field)).children(
    h.label.attr('for', o.id).class(css(s.fieldLabel)).children(o.label),
    h.input
      .class(stylex.props(textField.field, textField.sm, s.fieldInput).className ?? '')
      .attr('id', o.id)
      .attr('type', 'text')
      .attr('autocomplete', 'off')
      .attr('aria-invalid', o.invalid ? 'true' : undefined)
      .attrs(o.extra ?? {})
      .value(o.value)
      .on('input', ({ value }: { readonly value: string }) => o.onInput(value)),
  );

const LIMIT_TEXT: Readonly<globalThis.Record<Exclude<UsageState, 'ok'>, string>> = {
  near: 'Near the limit',
  over: 'Over the limit',
};

/** One usage meter: the label, the figures, a filled track and a pill when it nears or passes the limit. */
export const MeterRow = <M>(
  h: Html.H<M>,
  meter: Meter & { readonly pct: number; readonly state: UsageState },
) =>
  h.div
    .key(meter.id)
    .class(css(l.meter))
    .children(
      h.div
        .class(css(l.meterTop))
        .children(
          h.span.attr('id', `billing-${meter.id}`).class(css(l.meterLabel)).children(meter.label),
          h.span
            .class(css(l.meterFigures, web.tabular))
            .children(
              h.span.class(css(l.meterUsed)).children(meter.usedText),
              ` of ${meter.limitText}`,
            ),
        ),
      h.div
        .attr('role', 'progressbar')
        .attr('aria-labelledby', `billing-${meter.id}`)
        .attr('aria-valuemin', '0')
        .attr('aria-valuemax', '100')
        .attr('aria-valuenow', String(meter.pct))
        .class(css(l.track))
        .children(
          h.div
            .class(css(l.fill, web.fill))
            .style({ width: `${meter.pct}%`, backgroundColor: METER_FILL[meter.id] }),
        ),
      meter.state === 'ok'
        ? ''
        : h.div
            .class(css(l.limit))
            .style({ backgroundColor: LIMIT_PILL.bg, color: LIMIT_PILL.ink })
            .children(Icon(h, { icon: TriangleAlert, size: 12 }), LIMIT_TEXT[meter.state]),
    );

/** One invoice: its date, the amount, a Paid mark and a download of the receipt as text. */
export const InvoiceRow = <M>(h: Html.H<M>, inv: Invoice) => {
  const body = `Invoice ${inv.date}\n${inv.plan}\nAmount ${usd0(inv.amount)}\nStatus Paid\n`;
  return h.li
    .key(inv.id)
    .class(css(l.invoice))
    .children(
      h.div
        .class(css(l.invoiceCopy))
        .children(
          h.p.class(css(l.invoiceDate)).children(inv.date),
          h.p.class(css(blockChromeWeb.srOnly)).children(inv.plan),
        ),
      h.span
        .class(css(l.invoiceAmount, web.tabular))
        .children(RollingNumber(h, { key: `invoice-amount-${inv.id}`, text: usd0(inv.amount) })),
      h.span.class(css(l.paid)).children(Icon(h, { icon: CircleCheck, size: 14 }), 'Paid'),
      h.a
        .class(css(l.download, web.link, web.linkHover))
        .attr('href', `data:text/plain;charset=utf-8,${encodeURIComponent(body)}`)
        .attr('download', `invoice-${inv.id}.txt`)
        .attr('aria-label', `Download invoice for ${inv.date}`)
        .children(Icon(h, { icon: Download, size: 16 })),
    );
};
