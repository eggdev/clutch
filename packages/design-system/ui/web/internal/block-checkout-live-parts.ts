import { COUPONS, usd } from '@repo/design-system/ui/block-checkout-live-data';
import type {
  BlockCheckoutLiveModel,
  blockCheckoutLiveView,
} from '@repo/design-system/ui/block-checkout-live-state';
import { BlockCheckoutLiveMessage as Message } from '@repo/design-system/ui/block-checkout-live-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { blockCheckoutLivePartsWeb as web } from '@repo/design-system/ui/web/internal/block-checkout-live-parts.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Plus } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type Order = ReturnType<typeof blockCheckoutLiveView>;

function sumRow(h: Html.H<typeof Message.Type>, label: string, value: string, success = false) {
  return h.div
    .key(label)
    .class(css(web.sumRow))
    .children(
      h.span.class(css(web.sumLabel)).children(label),
      h.span
        .class(css(success ? web.sumValueSuccess : web.sumValue))
        .children(RollingNumber(h, { key: `sum-${label}`, text: value })),
    );
}

function lineItem(h: Html.H<typeof Message.Type>, title: string, detail: string, amount: string) {
  return h.div
    .key(title)
    .class(css(web.lineRow))
    .children(
      h.div.children(
        h.p.class(css(web.lineTitle)).children(title),
        h.p.class(css(web.lineDetail)).children(detail),
      ),
      h.p
        .class(css(web.lineAmount))
        .children(RollingNumber(h, { key: `line-${title}`, text: amount })),
    );
}

function summaryLinesFor(
  h: Html.H<typeof Message.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const unit = order.months === 1 ? 'month' : 'months';
  const rows = [
    lineItem(
      h,
      `${order.plan.name} plan`,
      `${model.seats} ${model.seats === 1 ? 'seat' : 'seats'} at ${usd(order.seatPrice)} for ${order.months} ${unit}`,
      usd(order.planTotal),
    ),
    ...order.addons.map((a) =>
      lineItem(
        h,
        a.name,
        `${usd(a.monthly).replace('.00', '')} a month for ${order.months} ${unit}`,
        usd(a.total),
      ),
    ),
  ];
  return rows.flatMap((l, i) => (i === 0 ? [l] : [Separator(h), l]));
}

export function summaryAside(
  h: Html.H<typeof Message.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
) {
  const couponBlock = (() => {
    if (model.coupon !== null) {
      return h.div.class(css(web.couponStatus)).children(
        h.span.children(`${model.coupon} applied, ${(COUPONS[model.coupon] ?? 0) * 100}% off`),
        Button(h, { variant: 'ghost', size: 'sm', className: css(web.couponRemove) })
          .attr('type', 'button')
          .on('click', Message.RemovedCoupon())
          .children('Remove'),
      );
    }
    if (model.couponOpen) {
      return h.form
        .attr('aria-label', 'Apply coupon')
        .class(css(web.couponForm))
        .on('submit', Message.AppliedCoupon(), { preventDefault: true })
        .children(
          h.div.class(css(web.couponFormRow)).children(
            Input(h, { size: 'sm' })
              .attr('type', 'text')
              .attr('aria-label', 'Coupon code')
              .attr('placeholder', 'Coupon code (try WELCOME10)')
              .attr('autocomplete', 'off')
              .value(model.couponDraft)
              .on('input', ({ value }) => Message.EditedCoupon({ value })),
            Button(h, { variant: 'secondary', size: 'sm' })
              .attr('type', 'submit')
              .children('Apply'),
          ),
          model.couponError === null
            ? null
            : h.p.class(css(web.couponError)).attr('role', 'alert').children(model.couponError),
        );
    }
    return Button(h, { variant: 'ghost', className: css(web.couponAddBtn) })
      .attr('type', 'button')
      .on('click', Message.OpenedCoupon())
      .children(Icon(h, { icon: Plus, size: 14 }), 'Add a coupon');
  })();

  return h.aside
    .class(css(web.aside))
    .attr('aria-label', 'Order summary')
    .children(
      h.h2.class(css(web.asideTitle)).children('Order summary'),
      h.div.children(summaryLinesFor(h, model, order)),
      Separator(h),
      couponBlock,
      h.div
        .class(css(web.sumList))
        .children(
          sumRow(h, 'Subtotal', usd(order.subtotal)),
          order.discount > 0
            ? sumRow(h, `Coupon ${model.coupon}`, `-${usd(order.discount)}`, true)
            : null,
          sumRow(h, 'Sales tax, 8%', usd(order.tax)),
        ),
      Separator(h),
      h.div.class(css(web.totalRow)).children(
        h.span.class(css(web.totalLabel)).children('Due today'),
        h.span
          .class(css(web.totalValue))
          .attr('aria-live', 'polite')
          .children(RollingNumber(h, { key: 'order-total', text: usd(order.total) })),
      ),
    );
}

export function receiptCard(
  h: Html.H<typeof Message.Type>,
  model: BlockCheckoutLiveModel,
  order: Order,
  method: string,
  className?: string,
) {
  return h.div.class(css(web.receiptWrap), className).children(
    h.div
      .class(css(web.receiptCard))
      .attr('role', 'status')
      .children(
        h.div.class(css(web.receiptHead)).children(
          h.div
            .class(css(web.receiptBadge))
            .attr('aria-hidden', 'true')
            .children(Icon(h, { icon: CircleCheck, size: 24 })),
          h.h2.class(css(web.receiptTitle)).children('Payment received'),
          h.p.class(css(web.receiptSub)).children(`Receipt sent to ${model.email.trim()}`),
        ),
        Separator(h),
        h.div.children(summaryLinesFor(h, model, order)),
        Separator(h),
        h.div
          .class(css(web.sumListCompact))
          .children(
            sumRow(h, 'Subtotal', usd(order.subtotal)),
            order.discount > 0
              ? sumRow(h, `Coupon ${model.coupon}`, `-${usd(order.discount)}`)
              : null,
            sumRow(h, 'Sales tax, 8%', usd(order.tax)),
            sumRow(h, 'Paid with', method),
            h.div
              .class(css(web.totalRowCompact))
              .children(
                h.span.class(css(web.totalLabel)).children('Total paid'),
                h.span
                  .class(css(web.totalValue))
                  .children(RollingNumber(h, { key: 'order-total', text: usd(order.total) })),
              ),
          ),
        Button(h, { variant: 'outline' })
          .attr('type', 'button')
          .on('click', Message.Reset())
          .children('Start a new order'),
      ),
  );
}
