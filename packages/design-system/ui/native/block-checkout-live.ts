import * as Native from '@effect/ui-native/Native';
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Checkbox } from '@repo/design-system/ui/native/checkbox';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import {
  receiptView,
  summaryCard,
} from '@repo/design-system/ui/native/internal/block-checkout-live-parts';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { NumberInput } from '@repo/design-system/ui/native/number-input';
import { RadioGroup } from '@repo/design-system/ui/native/radio-group';
import { Separator } from '@repo/design-system/ui/native/separator';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CreditCard, Lock } from 'lucide';

const Control = Native.component({ ...blockCheckoutLiveSpec, reads: nativeThemeReads }).make({
  ...blockCheckoutLiveState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const order = blockCheckoutLiveView(model);
    if (model.paidWith !== null) {
      return receiptView(h, model, order, model.paidWith);
    }

    const blue = nativeColor('oklch(0.707 0.165 254.624)');
    const sectionTitle = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500' as const,
      color: theme.fg,
    };
    const mutedSmall = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const periodButton = (value: Period, label: string) =>
      Button(h, {
        variant: model.period === value ? 'secondary' : 'ghost',
        size: 'sm',
        label,
        onPress: Message.PickedPeriod({ period: value }),
      });

    return h.view.style({ gap: 20, width: '100%' }).children(
      h.view.style({ gap: 12 }).children(
        h.view.style({ flexDirection: 'row', gap: 8 }).children(
          h.view.style({ flex: 1 }).children(
            Button(h, {
              variant: 'outline',
              label: 'Pay with your wallet',
              onPress: Message.Paid({ method: 'wallet' }),
            }),
          ),
          h.view.style({ flex: 1 }).children(
            Button(h, {
              variant: 'outline',
              label: 'Pay from your bank',
              onPress: Message.Paid({ method: 'bank account' }),
            }),
          ),
        ),
        h.view
          .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
          .children(
            h.view.style({ flex: 1 }).children(Separator(h)),
            h.text.style(mutedSmall).children('Or pay with a saved card'),
            h.view.style({ flex: 1 }).children(Separator(h)),
          ),
      ),
      h.view.style({ gap: 12 }).children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          })
          .children(
            h.text.style(sectionTitle).children('Plan'),
            h.view
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                borderRadius: 9999,
                backgroundColor: theme.press,
                padding: 4,
              })
              .children(
                periodButton('monthly', 'Monthly'),
                periodButton('yearly', 'Yearly Save 20%'),
              ),
          ),
        RadioGroup(h, {
          key: 'checkout-live-plan',
          variant: 'card',
          value: model.plan,
          onValueChange: (plan) => Message.PickedPlan({ plan }),
          attrs: { 'aria-label': 'Plan' },
          view: (g) =>
            g.root().children(
              PLANS.map((p) => {
                const price = cents(
                  model.period === 'yearly' ? p.monthly * (1 - YEARLY_DISCOUNT) : p.monthly,
                );
                return g.item(p.id, {
                  label: `${p.name} · ${usd(price)} a seat a month`,
                  description: p.blurb,
                });
              }),
            ),
        }),
        h.view
          .style({
            ...chrome.card.view,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 12,
            paddingVertical: 10,
            gap: 12,
          })
          .children(
            h.view
              .style({ flex: 1, minWidth: 0 })
              .children(
                h.text.style(sectionTitle).children('Practitioner seats'),
                h.text
                  .style(mutedSmall)
                  .children(`${order.plan.name} holds up to ${order.plan.maxSeats}`),
              ),
            NumberInput(h, {
              value: model.seats,
              min: 1,
              max: order.plan.maxSeats,
              attrs: { 'aria-label': 'Practitioner seats' },
              onChange: (seats) => Message.ChangedSeats({ seats }),
            }),
          ),
      ),
      h.view.style({ gap: 10 }).children(
        h.text.style(sectionTitle).children('Add-ons'),
        h.view.style(chrome.card.view).children(
          ADDONS.map((a, i) =>
            h.view
              .key(a.id)
              .style({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                padding: 12,
                ...(i > 0
                  ? { borderTopWidth: 1, borderStyle: 'solid', borderColor: theme.line }
                  : {}),
              })
              .children(
                Checkbox(h, {
                  key: a.id,
                  checked: model.addons.includes(a.id),
                  onCheckedChange: (on) => Message.ToggledAddon({ id: a.id, on }),
                  attrs: { 'aria-label': a.name },
                }),
                h.view
                  .style({ flex: 1, minWidth: 0 })
                  .children(
                    h.text.style(sectionTitle).children(a.name),
                    h.text.style(mutedSmall).children(a.blurb),
                  ),
                h.text
                  .style({ ...sectionTitle, fontVariant: ['tabular-nums'] })
                  .children(`${usd(a.monthly).replace('.00', '')} a month`),
              ),
          ),
        ),
      ),
      h.view.style({ gap: 10 }).children(
        h.text.style(sectionTitle).children('Payment'),
        h.view
          .style({
            ...chrome.card.view,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            padding: 12,
          })
          .children(
            Icon(h, { icon: CreditCard, size: 18, color: blue }),
            h.view.children(
              h.text.style(sectionTitle).children('Visa ending 4242'),
              h.text.style(mutedSmall).children('Saved on this account, expires 08/28'),
            ),
          ),
      ),
      h.view.style({ gap: 8 }).children(
        h.text.style(sectionTitle).children('Send the receipt to'),
        Input(h, {})
          .prop('value', model.email)
          .prop('accessibilityLabel', 'Send the receipt to')
          .prop('keyboardType', 'email-address')
          .on('input', ({ value }) => Message.EditedEmail({ value })),
        model.emailError
          ? h.text
              .style({ ...mutedSmall, color: theme.errorFg })
              .children('Enter a valid email address.')
          : null,
        Button(h, {
          size: 'lg',
          label: `Pay ${usd(order.total)}`,
          onPress: Message.Paid({ method: 'Visa ending 4242' }),
        }).children(Icon(h, { icon: Lock, size: 14, color: theme.onAccent })),
      ),
      summaryCard(h, model, order),
    );
  },
});

/** Live checkout with plan, seat, add-on, coupon, and instant order summary. */
export function BlockCheckoutLive<M>(h: ThemedH<M>, options: BlockCheckoutLiveOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
