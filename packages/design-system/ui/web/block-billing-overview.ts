import { int, INVOICES, PLANS, usd0 } from '@repo/design-system/ui/block-billing-overview-data';
import type { BlockBillingOverviewOptions } from '@repo/design-system/ui/block-billing-overview-options';
import {
  BlockBillingOverviewMessage as Message,
  blockBillingOverviewSpec,
  blockBillingOverviewState,
  blockBillingOverviewView,
} from '@repo/design-system/ui/block-billing-overview-state';
import { blockBillingLists as l } from '@repo/design-system/ui/styles/block-billing-lists';
import { blockBillingOverview as s } from '@repo/design-system/ui/styles/block-billing-overview';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import {
  cardArt,
  field,
  invoiceRow,
  meterRow,
  button,
  dimmed,
} from '@repo/design-system/ui/web/internal/block-billing-overview-parts';
import { blockBillingOverviewWeb as web } from '@repo/design-system/ui/web/internal/block-billing-overview.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { radioGroup } from '@repo/design-system/ui/web/radio-group';
import { rollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Html } from 'effect/ui/html';

const Control = Html.component(blockBillingOverviewSpec).make({
  ...blockBillingOverviewState,
  view: (h, model) => {
    const { plan, upgrade, atTop, meters, cardLabel } = blockBillingOverviewView(model);

    const chips = h.div
      .class(css(s.chips))
      .children(
        [
          `${plan.practitioners} ${plan.practitioners === 1 ? 'practitioner' : 'practitioners'}`,
          `${int(plan.texts)} texts a month`,
          `${plan.gb} GB of files`,
        ].map((t) => h.span.key(t).class(css(s.chip)).children(t)),
      );

    const plansPanel = h.div.class(css(s.plans)).children(
      h.p.attr('id', 'billing-switch').class(css(s.switchTitle)).children('Switch plan'),
      radioGroup(h, {
        key: 'billing-plan',
        value: model.pick,
        onValueChange: (next) => Message.PickedPlan({ plan: next }),
        attrs: { 'aria-labelledby': 'billing-switch' },
        view: (g) =>
          g.root().children(
            PLANS.map((p) => {
              const id = `billing-plan-${p.id}`;
              const on = model.pick === p.id;
              const current = p.id === model.plan ? ' (current)' : '';
              return h.label
                .key(p.id)
                .attr('for', id)
                .class(
                  css(
                    s.planOption,
                    on && s.planOptionOn,
                    on && web.planOptionOn,
                    web.cursor,
                    web.planOptionHover,
                  ),
                )
                .children(
                  g.item(p.id, { id, label: `${p.name}${current}` }),
                  h.span
                    .class(css(s.planCopy))
                    .children(
                      h.span.class(css(s.planOptionName)).children(p.name, current),
                      h.span
                        .class(css(s.planOptionDetail))
                        .children(
                          `${p.practitioners} practitioners, ${int(p.texts)} texts, ${p.gb} GB`,
                        ),
                    ),
                  h.span
                    .class(css(s.planOptionPrice, web.tabular))
                    .children(`${usd0(p.price)} a month`),
                );
            }),
          ),
      }),
      h.div.class(css(s.buttonRow)).children(
        h.button
          .attr('type', 'button')
          .disabled(model.pick === model.plan)
          .class(button(blockChrome.primary, s.h9, ...dimmed(model.pick === model.plan)))
          .on('click', Message.ConfirmedPlan())
          .children('Confirm plan'),
        h.button
          .attr('type', 'button')
          .class(button(blockChrome.ghost, s.h9, blockChromeWeb.hoverFill, blockChromeWeb.hoverInk))
          .on('click', Message.ClosedPlans())
          .children('Cancel'),
      ),
    );

    const planActions = h.div.class(css(s.actions)).children(
      h.button
        .attr('type', 'button')
        .disabled(atTop)
        .class(button(blockChrome.primary, s.h9, ...dimmed(atTop)))
        .on('click', Message.OpenedPlans({ plan: upgrade.id }))
        .children('Upgrade'),
      h.button
        .attr('type', 'button')
        .class(button(blockChrome.ghostOnFg, s.h9, blockChromeWeb.hoverFill))
        .on('click', Message.OpenedPlans({ plan: plan.id }))
        .children('See all plans'),
    );

    const planCell = h.div
      .class(css(s.planCell, web.ruleBeside))
      .children(
        h.div
          .class(css(s.planTop))
          .children(
            h.div.children(
              h.p.class(css(s.kicker)).children('Current plan'),
              h.h3.class(css(s.planName, web.tight)).children(plan.name),
            ),
            h.p
              .class(css(s.price))
              .children(
                h.span
                  .class(css(s.priceFigure, web.tabular))
                  .children(rollingNumber(h, { key: 'plan-price', text: usd0(plan.price) })),
                ' a month',
              ),
          ),
        h.p.class(css(s.renews)).children('Billed monthly, renews Dec 1, 2026'),
        chips,
        model.panel === 'plans' ? plansPanel : planActions,
        model.notice === null
          ? ''
          : h.p.attr('role', 'status').class(css(s.notice)).children(model.notice),
      );

    const cardForm = h.form
      .class(css(s.form))
      .attr('aria-label', 'Update card')
      .on('submit', Message.SavedCard(), { preventDefault: true })
      .children(
        field(h, {
          id: 'billing-number',
          label: 'Card number',
          value: model.draftNumber,
          invalid: model.cardError !== null,
          onInput: (value) => Message.EditedNumber({ value }),
          extra: { inputmode: 'numeric', placeholder: '•••• •••• •••• ••••', maxlength: '23' },
        }),
        h.div.class(css(s.formPair, web.formPair)).children(
          field(h, {
            id: 'billing-expiry',
            label: 'Expiry',
            value: model.draftExpiry,
            invalid: model.cardError !== null,
            onInput: (value) => Message.EditedExpiry({ value }),
            extra: { placeholder: 'MM/YY', maxlength: '5' },
          }),
          field(h, {
            id: 'billing-holder',
            label: 'Name on card',
            value: model.draftHolder,
            invalid: model.cardError !== null,
            onInput: (value) => Message.EditedHolder({ value }),
          }),
        ),
        model.cardError === null
          ? ''
          : h.p.attr('role', 'alert').class(css(s.errorText)).children(model.cardError),
        h.div.class(css(s.buttonRow)).children(
          h.button
            .attr('type', 'submit')
            .class(button(blockChrome.primary, s.h8))
            .children('Save card'),
          h.button
            .attr('type', 'button')
            .class(
              button(blockChrome.ghost, s.h8, blockChromeWeb.hoverFill, blockChromeWeb.hoverInk),
            )
            .on('click', Message.ClosedCard())
            .children('Cancel'),
        ),
      );

    const cardCell = h.div.class(css(s.cardCell)).children(
      h.h3.class(css(s.cardTitle)).children('Payment method'),
      model.panel === 'card'
        ? cardForm
        : h.div.class(css(s.cardRow)).children(
            cardArt(h, {
              label: cardLabel,
              last4: model.last4,
              holder: model.holder,
              expiry: model.expiry,
            }),
            h.button
              .attr('type', 'button')
              .class(button(blockChrome.outline, s.h9, s.updateCard, blockChromeWeb.hoverFill))
              .on('click', Message.OpenedCard())
              .children('Update card'),
          ),
    );

    const usageCell = h.div.class(css(l.usageCell, web.ruleBeside)).children(
      h.div
        .class(css(l.usageHead))
        .children(
          h.h3.class(css(l.usageTitle)).children('Usage this period'),
          h.p.class(css(l.usageRange)).children('Nov 1 to Nov 30'),
        ),
      meters.map((meter) => meterRow(h, meter)),
    );

    const invoiceCell = h.div.class(css(l.invoiceCell)).children(
      h.h3.class(css(l.invoiceTitle)).children('Invoices'),
      h.ul
        .attr('aria-label', 'Invoices')
        .class(css(l.invoices, web.listReset))
        .children(INVOICES.map((inv) => invoiceRow(h, inv))),
    );

    return h.section
      .attr('aria-labelledby', 'billing-title')
      .class(css(blockChrome.card, s.card))
      .children(
        h.header
          .class(css(s.head))
          .children(
            h.h2.attr('id', 'billing-title').class(css(s.title, web.tight)).children('Billing'),
            h.p.class(css(s.subtitle)).children('Harbour Street Physio'),
          ),
        h.div.class(css(web.grid)).children(planCell, cardCell, usageCell, invoiceCell),
      );
  },
});

/**
 * Billing overview: the plan, the card on file, usage against the plan's
 * limits and past invoices, with plan switching and a card update in place.
 */
export function blockBillingOverview<M>(h: Html.H<M>, options: BlockBillingOverviewOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
