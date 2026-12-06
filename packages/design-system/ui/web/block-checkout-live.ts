import {
  ADDONS,
  PLANS,
  YEARLY_DISCOUNT,
  cents,
  usd,
} from '@repo/design-system/ui/block-checkout-live-data';
import type { Period } from '@repo/design-system/ui/block-checkout-live-data';
import type { BlockCheckoutLiveOptions } from '@repo/design-system/ui/block-checkout-live-options';
import {
  BlockCheckoutLiveMessage as Message,
  blockCheckoutLiveSpec,
  blockCheckoutLiveState,
  blockCheckoutLiveView,
} from '@repo/design-system/ui/block-checkout-live-state';
import { Button } from '@repo/design-system/ui/web/button';
import { Checkbox } from '@repo/design-system/ui/web/checkbox';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import {
  receiptCard,
  summaryAside,
} from '@repo/design-system/ui/web/internal/block-checkout-live-parts';
import { blockCheckoutLiveWeb as web } from '@repo/design-system/ui/web/internal/block-checkout-live.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { NumberInput } from '@repo/design-system/ui/web/number-input';
import { RadioGroup } from '@repo/design-system/ui/web/radio-group';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Separator } from '@repo/design-system/ui/web/separator';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CreditCard, Lock } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockCheckoutLiveSpec).make({
  ...blockCheckoutLiveState,
  view: (h, model) => {
    const order = blockCheckoutLiveView(model);
    if (model.paidWith !== null) {
      return receiptCard(h, model, order, model.paidWith, h.props.className);
    }

    const planLabelId = h.id('live-plan');
    const seatsId = h.id('live-seats');
    const emailId = h.id('live-email');
    const periodButton = (value: Period, label: string, badge?: string) =>
      Button(h, {
        variant: 'ghost',
        className: css(web.periodBtn, model.period === value && web.periodBtnOn),
      })
        .attr('type', 'button')
        .attr('aria-pressed', model.period === value ? 'true' : 'false')
        .on('click', Message.PickedPeriod({ period: value }))
        .children(
          label,
          badge === undefined ? null : h.span.class(css(web.saveTag)).children(badge),
        );

    const planGroupCls = css(web.planGrid);
    return h.div.class(css(web.root), h.props.className).children(
      h.div.class(css(web.mainCol)).children(
        h.div.class(css(web.sectionGap4)).children(
          h.div.class(css(web.payTop)).children(
            Button(h, { variant: 'outline', className: css(web.payTopBtn) })
              .attr('type', 'button')
              .on('click', Message.Paid({ method: 'wallet' }))
              .children('Pay with your wallet'),
            Button(h, { variant: 'outline', className: css(web.payTopBtn) })
              .attr('type', 'button')
              .on('click', Message.Paid({ method: 'bank account' }))
              .children('Pay from your bank'),
          ),
          h.div
            .class(css(web.divider))
            .children(
              Separator(
                h,
                css(web.dividerLine) === undefined ? {} : { className: css(web.dividerLine) },
              ),
              h.span.class(css(web.dividerText)).children('Or pay with a saved card'),
              Separator(
                h,
                css(web.dividerLine) === undefined ? {} : { className: css(web.dividerLine) },
              ),
            ),
        ),
        h.div.class(css(web.section)).children(
          h.div.class(css(web.planHead)).children(
            h.h3.class(css(web.sectionTitle)).attr('id', planLabelId).children('Plan'),
            h.div
              .class(css(web.periodGroup))
              .attr('role', 'group')
              .attr('aria-label', 'Billing period')
              .children(
                periodButton('monthly', 'Monthly'),
                periodButton('yearly', 'Yearly', 'Save 20%'),
              ),
          ),
          RadioGroup(h, {
            key: 'checkout-live-plan',
            value: model.plan,
            onValueChange: (plan) => Message.PickedPlan({ plan }),
            attrs: { 'aria-labelledby': planLabelId },
            ...(planGroupCls === undefined ? {} : { className: planGroupCls }),
            view: (g) =>
              g.root().children(
                PLANS.map((p) => {
                  const inputId = h.id(`live-plan-${p.id}`);
                  const price = cents(
                    model.period === 'yearly' ? p.monthly * (1 - YEARLY_DISCOUNT) : p.monthly,
                  );
                  const srCls = css(blockChromeWeb.srOnly);
                  return h.label
                    .key(p.id)
                    .attr('for', inputId)
                    .class(css(web.planCard, model.plan === p.id && web.planCardOn))
                    .children(
                      h.span.class(css(web.planName)).children(p.name),
                      h.span.class(css(web.planPriceRow)).children(
                        h.span.class(css(web.planPrice)).children(
                          RollingNumber(h, {
                            key: `plan-price-${p.id}-${price}`,
                            text: usd(price),
                          }),
                        ),
                        h.span.class(css(web.planUnit)).children('a seat a month'),
                      ),
                      h.span.class(css(web.planBlurb)).children(p.blurb),
                      g.item(p.id, {
                        id: inputId,
                        ...(srCls === undefined ? {} : { className: srCls }),
                      }),
                    );
                }),
              ),
          }),
          h.div.class(css(web.seatsCard)).children(
            h.div.children(
              h.label
                .attr('for', seatsId)
                .class(css(web.seatsLabel))
                .children('Practitioner seats'),
              h.p
                .class(css(web.seatsNote))
                .children(`${order.plan.name} holds up to ${order.plan.maxSeats}`),
            ),
            NumberInput(h, {
              value: model.seats,
              min: 1,
              max: order.plan.maxSeats,
              ...(css(web.seatsInput) === undefined ? {} : { className: css(web.seatsInput) }),
              attrs: { id: seatsId, 'aria-label': 'Practitioner seats' },
              onChange: (seats) => Message.ChangedSeats({ seats }),
            }),
          ),
        ),
        h.div.class(css(web.section)).children(
          h.h3.class(css(web.sectionTitle)).children('Add-ons'),
          h.div.class(css(web.addonsCard)).children(
            ADDONS.map((a, i) => {
              const id = h.id(`live-addon-${a.id}`);
              return h.div
                .key(a.id)
                .class(css(web.addonRow, i > 0 && web.addonRowBorder))
                .children(
                  Checkbox(h, {
                    key: a.id,
                    id,
                    checked: model.addons.includes(a.id),
                    onCheckedChange: (on) => Message.ToggledAddon({ id: a.id, on }),
                  }),
                  h.label
                    .attr('for', id)
                    .class(css(web.addonBody))
                    .children(
                      h.span.class(css(web.addonName)).children(a.name),
                      h.span.class(css(web.addonBlurb)).children(a.blurb),
                    ),
                  h.span
                    .class(css(web.addonPrice))
                    .children(
                      usd(a.monthly).replace('.00', ''),
                      h.span.class(css(web.addonUnit)).children('a month'),
                    ),
                );
            }),
          ),
        ),
        h.div.class(css(web.section)).children(
          h.h3.class(css(web.sectionTitle)).children('Payment'),
          h.div.class(css(web.paymentCard)).children(
            Icon(h, {
              icon: CreditCard,
              size: 18,
              className: css(web.paymentIcon) ?? '',
            }),
            h.div.children(
              h.p.class(css(web.cardName)).children('Visa ending 4242'),
              h.p.class(css(web.cardNote)).children('Saved on this account, expires 08/28'),
            ),
          ),
        ),
        h.div.class(css(web.section)).children(
          h.div.class(css(web.sectionGap2)).children(
            h.label
              .attr('for', emailId)
              .class(css(web.sectionTitle))
              .children('Send the receipt to'),
            Input(h, { className: css(web.emailInput) })
              .attr('id', emailId)
              .attr('type', 'email')
              .attr('autocomplete', 'off')
              .attr('aria-invalid', model.emailError ? 'true' : undefined)
              .value(model.email)
              .on('input', ({ value }) => Message.EditedEmail({ value })),
            model.emailError
              ? h.p
                  .class(css(web.emailError))
                  .attr('role', 'alert')
                  .children('Enter a valid email address.')
              : null,
          ),
          Button(h, { size: 'lg', className: css(web.payBtn) })
            .attr('type', 'button')
            .on('click', Message.Paid({ method: 'Visa ending 4242' }))
            .children(Icon(h, { icon: Lock, size: 14 }), `Pay ${usd(order.total)}`),
        ),
      ),
      summaryAside(h, model, order),
    );
  },
});

/** Live checkout with plan, seat, add-on, coupon, and instant order summary. */
export function BlockCheckoutLive<M>(h: Html.H<M>, options: BlockCheckoutLiveOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
