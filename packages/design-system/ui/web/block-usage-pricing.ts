import {
  BOOKING_STOPS,
  MAX_PRACTITIONERS,
  PLANS,
  SEGMENT_COLORS,
  count,
  money,
  plural,
} from '@repo/design-system/ui/block-usage-pricing-data';
import type { BlockUsagePricingOptions } from '@repo/design-system/ui/block-usage-pricing-options';
import {
  BlockUsagePricingMessage as Message,
  blockUsagePricingSpec,
  blockUsagePricingState,
  blockUsagePricingView,
} from '@repo/design-system/ui/block-usage-pricing-state';
import { toggleProps } from '@repo/design-system/ui/choice-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { blockUsagePricingWeb as web } from '@repo/design-system/ui/web/internal/block-usage-pricing.stylex';
import {
  ChoiceControl,
  choiceNavigation,
} from '@repo/design-system/ui/web/internal/choice-control';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Slider } from '@repo/design-system/ui/web/slider';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronRight } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockUsagePricingSpec).make({
  ...blockUsagePricingState,
  view: (h, model) => {
    const { bookings, quote, spec, planIndex, capPlan, capPos, bookingPos, reason } =
      blockUsagePricingView(model);

    const line = (key: string, label: string, value: string, mutedValue = false) =>
      h.div
        .key(key)
        .class(css(web.lineRow))
        .children(
          h.span.class(css(web.lineLabel)).children(label),
          h.span.class(css(mutedValue ? web.lineAmountMuted : web.lineAmount)).children(value),
        );

    const specRow = (label: string, value: string) =>
      h.div
        .key(label)
        .class(css(web.specRow))
        .children(
          h.dt.class(css(web.specTerm)).children(label),
          h.dd.class(css(web.specVal)).children(value),
        );

    const sliderControl = (
      key: string,
      label: string,
      valueText: string,
      index: number,
      max: number,
      onIndex: (next: number) => typeof Message.Type,
      labels: ReadonlyArray<{ readonly text: string; readonly pos: number }>,
    ) =>
      h.div
        .key(key)
        .class(css(web.control))
        .children(
          h.div
            .class(css(web.controlHead))
            .children(
              h.span.class(css(web.controlLabel)).children(label),
              h.span.class(css(web.controlValue)).children(valueText),
            ),
          Slider(h, {
            key: `usage-pricing-${key}`,
            value: [index],
            min: 0,
            max,
            step: 1,
            onValueChange: (values) => {
              const first = values[0];
              return first === undefined ? undefined : onIndex(first);
            },
            attrs: { 'aria-label': label },
          }),
          h.div
            .attr('aria-hidden', 'true')
            .class(css(web.scale))
            .children(
              labels.map((tick) =>
                h.span
                  .key(tick.text)
                  .class(
                    css(
                      web.tick,
                      tick.pos > 0 && tick.pos < 100 && web.tickCenter,
                      tick.pos >= 100 && web.tickEnd,
                    ),
                  )
                  .style({ left: `${tick.pos}%` })
                  .children(tick.text),
              ),
            ),
        );

    const billingToggle = ChoiceControl(h, {
      key: 'usage-pricing-period',
      props: toggleProps({ type: 'single', value: model.yearly ? 'yearly' : 'monthly' }),
      onEmit: {
        Changed: ({ values }) => {
          const [value = ''] = values;
          return value === '' ? undefined : Message.ChangedPeriod({ yearly: value === 'yearly' });
        },
      },
      view: (p) =>
        h.div
          .class(css(web.toggleGroup))
          .attrs({
            role: 'radiogroup',
            'aria-label': 'Billing period',
            'data-choice-group': '',
            tabindex: '0',
          })
          .onMount(choiceNavigation({ mode: 'single' }))
          .children(
            (['monthly', 'yearly'] as const).map((period) => {
              const checked = p.values.includes(period);
              return p
                .button(h.button, period, false)
                .key(period)
                .class(
                  css(
                    web.toggleItem,
                    checked && web.toggleItemOn,
                    blockChromeWeb.interactive,
                    blockChromeWeb.buttonReset,
                  ),
                )
                .attrs({
                  type: 'button',
                  role: 'radio',
                  'aria-checked': checked ? 'true' : 'false',
                  'data-choice-item': '',
                  'data-state': checked ? 'on' : 'off',
                  tabindex: '-1',
                })
                .children(
                  h.span
                    .attr('aria-hidden', 'true')
                    .class(css(web.toggleIndicator, checked && web.toggleIndicatorOn)),
                  h.span
                    .class(css(web.toggleLabel))
                    .children(
                      period === 'monthly' ? 'Monthly' : 'Yearly',
                      period === 'yearly'
                        ? h.span.class(css(web.saveNote)).children('Save 20%')
                        : undefined,
                    ),
                );
            }),
          ),
    });

    const lastBooking = BOOKING_STOPS.at(-1) ?? 75_000;

    return h.section
      .attr('aria-labelledby', 'usage-pricing-title')
      .class(css(blockChrome.card), h.props.className)
      .children(
        h.div.class(css(web.grid)).children(
          h.div.class(css(web.left)).children(
            h.header
              .class(css(web.header))
              .children(
                h.h2
                  .attr('id', 'usage-pricing-title')
                  .class(css(web.title))
                  .children('Find your Fernhill plan'),
                h.p
                  .class(css(web.subtitle))
                  .children(
                    'Tell us how big your clinic is. We pick the cheapest plan and show how the price adds up.',
                  ),
              ),
            h.div.class(css(web.sliders)).children(
              sliderControl(
                'seats',
                'Practitioners',
                plural(model.seats, 'practitioner', 'practitioners'),
                model.seats - 1,
                MAX_PRACTITIONERS - 1,
                (i) => Message.ChangedSeats({ value: i + 1 }),
                [
                  { text: '1', pos: 0 },
                  { text: `${capPlan.name} up to ${count(capPlan.cap)}`, pos: capPos },
                  { text: String(MAX_PRACTITIONERS), pos: 100 },
                ],
              ),
              sliderControl(
                'bookings',
                'Bookings a month',
                count(bookings),
                model.bookingIndex,
                BOOKING_STOPS.length - 1,
                (index) => Message.ChangedBookings({ index }),
                [
                  { text: count(BOOKING_STOPS[0]), pos: 0 },
                  { text: count(10_000), pos: bookingPos(7) },
                  { text: count(lastBooking), pos: 100 },
                ],
              ),
            ),
            billingToggle,
            h.div.class(css(web.breakdown)).children(
              line(
                'seats',
                `${quote.plan.name} seats, ${plural(quote.seats, 'seat', 'seats')} at ${money(quote.plan.monthlyCents)}`,
                money(quote.seatsCents),
              ),
              quote.discountCents > 0
                ? line(
                    'discount',
                    'Yearly billing, 20% off seats',
                    `-${money(quote.discountCents)}`,
                    true,
                  )
                : undefined,
              quote.extra > 0
                ? line(
                    'extra',
                    `${count(quote.extra)} extra bookings at $0.03`,
                    money(quote.extraCents),
                    true,
                  )
                : undefined,
              h.div.key('rule').attr('role', 'none').class(css(web.rule)),
              h.div
                .key('total')
                .class(css(web.lineRow))
                .children(
                  h.span.class(css(web.totalLabel)).children('Estimated a month'),
                  h.span
                    .class(css(web.totalAmount))
                    .children(
                      RollingNumber(h, { key: 'pricing-total', text: money(quote.totalCents) }),
                    ),
                ),
            ),
          ),
          h.aside.class(css(web.aside)).children(
            h.div.class(css(web.tierWrap)).children(
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.tierGrid))
                .children(
                  PLANS.map((plan, index) => {
                    const segColor = SEGMENT_COLORS[index] ?? 'accent';
                    const activeColor = segColor === 'accent' ? 'var(--accent)' : segColor;
                    const fill = index <= planIndex ? activeColor : undefined;
                    return h.span
                      .key(plan.id)
                      .class(css(web.segment))
                      .style(fill === undefined ? {} : { backgroundColor: fill });
                  }),
                ),
              h.div
                .attr('aria-hidden', 'true')
                .class(css(web.tierGrid))
                .children(
                  PLANS.map((plan, index) =>
                    h.span
                      .key(plan.id)
                      .class(css(web.tierLabel, index === planIndex && web.tierLabelOn))
                      .children(plan.name),
                  ),
                ),
              h.p
                .attr('aria-live', 'polite')
                .class(css(blockChromeWeb.srOnly))
                .children(`Recommended: ${quote.plan.name}`),
            ),
            h.div
              .class(css(web.planHead))
              .children(
                h.h3.class(css(web.planName)).children(quote.plan.name),
                h.p.class(css(web.planReason)).children(reason),
              ),
            h.p
              .class(css(web.priceLine))
              .children(
                h.span
                  .class(css(web.priceFigure))
                  .children(
                    RollingNumber(h, { key: 'pricing-hero', text: money(quote.totalCents) }),
                  ),
                h.span
                  .class(css(web.priceUnit))
                  .children(model.yearly ? 'a month, billed yearly' : 'a month'),
              ),
            h.dl
              .class(css(web.specList))
              .children(
                specRow(
                  'Practitioners',
                  Number.isFinite(quote.plan.cap) ? `Up to ${count(quote.plan.cap)}` : 'No limit',
                ),
                specRow('Bookings a month', count(spec.bookings)),
                specRow('Room calendars', spec.rooms),
                specRow('Reminders', spec.reminders),
                spec.frontDesk ? specRow('Front desk check-in', 'Included') : undefined,
                spec.reports ? specRow('Reports across clinics', 'Included') : undefined,
              ),
            h.div.class(css(web.ctaWrap)).children(
              h.button
                .attr('type', 'button')
                .class(
                  css(
                    blockChrome.button,
                    blockChrome.primary,
                    web.cta,
                    blockChromeWeb.interactive,
                    blockChromeWeb.nowrap,
                  ),
                )
                .children(
                  `Start a free trial of ${quote.plan.name}`,
                  Icon(h, { icon: ChevronRight, size: 16 }),
                ),
              h.p
                .class(css(web.ctaNote))
                .children('14 days free. Fernhill asks for no card until the trial ends.'),
            ),
          ),
        ),
      );
  },
});

/**
 * Usage pricing plan finder: choose team size, monthly bookings and billing
 * cadence to get the cheapest Fernhill plan with a line-by-line estimate.
 */
export function BlockUsagePricing<M>(h: Html.H<M>, options: BlockUsagePricingOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
