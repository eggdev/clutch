import * as Native from '@effect/ui-native/Native';
import { INVOICES, PLANS, int, usd0 } from '@repo/design-system/ui/block-billing-overview-data';
import type { BlockBillingOverviewOptions } from '@repo/design-system/ui/block-billing-overview-options';
import {
  BlockBillingOverviewMessage as Message,
  blockBillingOverviewSpec,
  blockBillingOverviewState,
  blockBillingOverviewView,
} from '@repo/design-system/ui/block-billing-overview-state';
import { Input } from '@repo/design-system/ui/native/input';
import { TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import {
  CardArt,
  InvoiceRow,
  MeterRow,
} from '@repo/design-system/ui/native/internal/block-billing-overview-parts';
import { RadioGroup } from '@repo/design-system/ui/native/radio-group';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockBillingLists,
  blockBillingListsNative,
} from '@repo/design-system/ui/native/styles/block-billing-lists';
import {
  blockBillingOverview,
  blockBillingOverviewNative,
} from '@repo/design-system/ui/native/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...blockBillingOverviewSpec, reads: nativeThemeReads }).make({
  ...blockBillingOverviewState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockBillingOverview(theme);
    const lists = blockBillingLists(theme);
    const listsOver = blockBillingListsNative(theme);
    const over = blockBillingOverviewNative(theme);
    const chrome = blockChrome(theme);
    const { plan, upgrade, atTop, meters, cardLabel } = blockBillingOverviewView(model);

    const field = (
      id: string,
      label: string,
      value: string,
      onInput: (value: string) => typeof Message.Type,
      look: { readonly placeholder: string; readonly numeric: boolean; readonly max: number },
    ) =>
      h.view
        .key(id)
        .style(own.field.view)
        .children(
          h.text.style(own.fieldLabel.text).children(label),
          Input(h, { size: 'sm' })
            .prop('accessibilityLabel', label)
            .prop('autoCorrect', false)
            .prop('autoCapitalize', 'none')
            .prop('placeholder', look.placeholder)
            .prop('keyboardType', look.numeric ? 'number-pad' : 'default')
            .prop('maxLength', look.max)
            .value(value)
            .on('input', ({ value: next }: { readonly value: string }) => onInput(next))
            .on('submit', () => Message.SavedCard()),
        );

    const plansPanel = h.view.style(own.plans.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(own.switchTitle.text)
        .children('Switch plan'),
      RadioGroup(h, {
        key: 'billing-plan',
        value: model.pick,
        variant: 'card',
        attrs: { 'aria-label': 'Switch plan' },
        onValueChange: (next) => Message.PickedPlan({ plan: next }),
        view: (g) =>
          g.root().children(
            PLANS.map((p) =>
              g.item(p.id, {
                label: `${p.name}${p.id === model.plan ? ' (current)' : ''}`,
                description: `${p.practitioners} practitioners, ${int(p.texts)} texts, ${p.gb} GB, ${usd0(p.price)} a month`,
              }),
            ),
          ),
      }),
      h.view.style(own.buttonRow.view).children(
        TextButton(h, {
          label: 'Confirm plan',
          variant: 'primary',
          disabled: model.pick === model.plan,
          onPress: Message.ConfirmedPlan(),
        }),
        TextButton(h, {
          label: 'Cancel plan change',
          text: 'Cancel',
          variant: 'ghost',
          onPress: Message.ClosedPlans(),
        }),
      ),
    );

    const planActions = h.view.style(own.actions.view).children(
      TextButton(h, {
        label: 'Upgrade',
        variant: 'primary',
        disabled: atTop,
        onPress: Message.OpenedPlans({ plan: upgrade.id }),
      }),
      TextButton(h, {
        label: 'See all plans',
        variant: 'ghost',
        onPress: Message.OpenedPlans({ plan: plan.id }),
      }),
    );

    const practitioners = `${plan.practitioners} ${plan.practitioners === 1 ? 'practitioner' : 'practitioners'}`;
    const planCell = h.view.style(own.planCell.view).children(
      h.view.style({ ...own.planTop.view, ...over.planTop.view }).children(
        h.view.children(
          h.text.style(own.kicker.text).children('Current plan'),
          h.text
            .prop('accessibilityRole', 'header')
            .style({ ...own.planName.view, ...own.planName.text })
            .children(plan.name),
        ),
        h.text
          .style(own.price.text)
          .children(
            h.text
              .style({ ...own.priceFigure.text, fontVariant: ['tabular-nums'] })
              .children(RollingNumber(h, { key: 'plan-price', text: usd0(plan.price) })),
            ' a month',
          ),
      ),
      h.text.style(own.renews.text).children('Billed monthly, renews Dec 1, 2026'),
      h.view
        .style(own.chips.view)
        .children(
          [practitioners, `${int(plan.texts)} texts a month`, `${plan.gb} GB of files`].map((t) =>
            h.view.key(t).style(own.chip.view).children(h.text.style(own.chip.text).children(t)),
          ),
        ),
      model.panel === 'plans' ? plansPanel : planActions,
      model.notice === null
        ? null
        : h.text
            .prop('accessibilityLiveRegion', 'polite')
            .style(own.notice.text)
            .children(model.notice),
    );

    const cardForm = h.view
      .prop('accessibilityLabel', 'Update card')
      .style(own.form.view)
      .children(
        field(
          'billing-number',
          'Card number',
          model.draftNumber,
          (value) => Message.EditedNumber({ value }),
          { placeholder: '•••• •••• •••• ••••', numeric: true, max: 23 },
        ),
        h.view.style(own.formPair.view).children(
          field(
            'billing-expiry',
            'Expiry',
            model.draftExpiry,
            (value) => Message.EditedExpiry({ value }),
            { placeholder: 'MM/YY', numeric: false, max: 5 },
          ),
          field(
            'billing-holder',
            'Name on card',
            model.draftHolder,
            (value) => Message.EditedHolder({ value }),
            { placeholder: '', numeric: false, max: 80 },
          ),
        ),
        model.cardError === null
          ? null
          : h.text
              .prop('accessibilityLiveRegion', 'assertive')
              .style(own.errorText.text)
              .children(model.cardError),
        h.view.style(own.buttonRow.view).children(
          TextButton(h, { label: 'Save card', variant: 'primary', onPress: Message.SavedCard() }),
          TextButton(h, {
            label: 'Cancel card update',
            text: 'Cancel',
            variant: 'ghost',
            onPress: Message.ClosedCard(),
          }),
        ),
      );

    const cardCell = h.view.style(own.cardCell.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(own.cardTitle.text)
        .children('Payment method'),
      model.panel === 'card'
        ? cardForm
        : h.view.style({ ...own.cardRow.view, ...over.cardRow.view }).children(
            CardArt(h, {
              label: cardLabel,
              last4: model.last4,
              holder: model.holder,
              expiry: model.expiry,
            }),
            TextButton(h, {
              label: 'Update card',
              variant: 'outline',
              onPress: Message.OpenedCard(),
            }),
          ),
    );

    const usageCell = h.view
      .style({ ...lists.usageCell.view, ...listsOver.usageCell.view })
      .children(
        h.view
          .style(lists.usageHead.view)
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(lists.usageTitle.text)
              .children('Usage this period'),
            h.text.style(lists.usageRange.text).children('Nov 1 to Nov 30'),
          ),
        meters.map((meter) => MeterRow(h, meter)),
      );

    const invoiceCell = h.view.style(lists.invoiceCell.view).children(
      h.text
        .prop('accessibilityRole', 'header')
        .style(lists.invoiceTitle.text)
        .children('Invoices'),
      h.view
        .prop('accessibilityLabel', 'Invoices')
        .style(lists.invoices.view)
        .children(INVOICES.map((inv) => InvoiceRow(h, inv))),
    );

    return h.view
      .key('billing-overview')
      .prop('accessibilityLabel', 'Billing')
      .style({ ...chrome.card.view, ...own.card.view })
      .children(
        h.view
          .style(own.head.view)
          .children(
            h.text.prop('accessibilityRole', 'header').style(own.title.text).children('Billing'),
            h.text.style(own.subtitle.text).children('Harbour Street Physio'),
          ),
        planCell,
        cardCell,
        usageCell,
        invoiceCell,
      );
  },
});

/**
 * Billing overview: the plan, the card on file, usage against the plan's
 * limits and past invoices, with plan switching and a card update in place.
 */
export function BlockBillingOverview<M>(h: ThemedH<M>, options: BlockBillingOverviewOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
