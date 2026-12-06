import {
  CREDITS_PER_DAY,
  PACKS,
  SLIDER_MAX,
  SLIDER_MIN,
  TOPUP_BLUE,
  TOPUP_GREEN,
  USAGE,
  int,
  usd,
} from '@repo/design-system/ui/block-credit-topup-data';
import type { BlockCreditTopupOptions } from '@repo/design-system/ui/block-credit-topup-options';
import {
  BlockCreditTopupMessage as Message,
  blockCreditTopupSpec,
  blockCreditTopupState,
  blockCreditTopupView,
} from '@repo/design-system/ui/block-credit-topup-state';
import { Badge } from '@repo/design-system/ui/web/badge';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockCreditTopupWeb as web } from '@repo/design-system/ui/web/internal/block-credit-topup.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Separator } from '@repo/design-system/ui/web/separator';
import { Slider } from '@repo/design-system/ui/web/slider';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { CreditCard, TriangleAlert } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockCreditTopupSpec).make({
  ...blockCreditTopupState,
  view: (h, model) => {
    const { currentQuote, daysLeft, low, cardLabel } = blockCreditTopupView(model);

    const packs = h.div
      .attrs({ role: 'radiogroup', 'aria-labelledby': 'topup-choose' })
      .class(css(web.packGrid))
      .children(
        ...PACKS.map((pack) => {
          const selected = model.pack === pack.id;
          return h.button
            .key(pack.id)
            .attrs({
              type: 'button',
              role: 'radio',
              'aria-checked': selected ? 'true' : 'false',
            })
            .class(css(web.packCard, selected && web.packCardSelected))
            .on('click', Message.PickedPack({ pack: pack.id }))
            .children(
              h.span.class(css(web.packCredits)).children(`${int(pack.credits)} credits`),
              pack.bonus > 0
                ? Badge(h, { variant: 'success-light', label: `+${int(pack.bonus)} bonus` })
                : null,
              h.span.class(css(web.packPrice)).children(usd(pack.price).replace('.00', '')),
            );
        }),
      );

    const chart = h.div.class(css(web.chartWrap)).children(
      h.div
        .class(css(web.bars))
        .attrs({
          role: 'img',
          'aria-label': 'Reminders sent per day over the last 14 days, weekends in a second colour',
        })
        .children(
          ...USAGE.map((day, idx) =>
            h.div
              .key(`bar-${idx}`)
              .class(css(web.bar))
              .style({
                height: `${day.height}%`,
                backgroundColor: day.weekend ? TOPUP_GREEN : TOPUP_BLUE,
              }),
          ),
        ),
      h.div
        .class(css(web.chartFoot))
        .children(
          h.span.children('Oct 18'),
          h.span
            .class(css(web.legend))
            .children(
              h.span
                .class(css(web.legendItem))
                .children(
                  h.span.class(css(web.legendDot)).style({ backgroundColor: TOPUP_BLUE }),
                  'Weekday',
                ),
              h.span
                .class(css(web.legendItem))
                .children(
                  h.span.class(css(web.legendDot)).style({ backgroundColor: TOPUP_GREEN }),
                  'Weekend',
                ),
            ),
          h.span.children('Today'),
        ),
    );

    return h.div.class(css(web.shell)).children(
      h.div.class(css(web.grid)).children(
        h.div.class(css(web.colLeft)).children(
          h.div
            .class(css(web.stack1_5))
            .children(
              h.h2.class(css(web.title)).children('Reminder credits'),
              h.p
                .class(css(web.muted14))
                .children('Every text reminder to a patient uses one credit.'),
            ),
          h.div.class(css(web.stack1)).children(
            h.p.class(css(web.muted14)).children('Balance'),
            h.div.class(css(web.balanceRow)).children(
              h.p
                .class(css(web.balanceValueRow))
                .attr('aria-live', 'polite')
                .children(
                  h.span
                    .class(css(web.balanceBig))
                    .children(RollingNumber(h, { key: 'balance', text: int(model.balance) })),
                  h.span.class(css(web.muted14)).children('credits'),
                ),
              low
                ? Badge(h, {
                    variant: 'warning-light',
                    size: 'lg',
                    className: css(web.warnBadge),
                  }).children(Icon(h, { icon: TriangleAlert, size: 14 }), 'Running low')
                : Badge(h, { variant: 'success-light', size: 'lg', label: 'Well stocked' }),
            ),
          ),
          h.p
            .class(css(web.daysCopy))
            .children(
              'About ',
              h.span
                .class(css(web.daysBold))
                .children(`${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`),
              ` left at ${CREDITS_PER_DAY} credits a day.`,
            ),
          chart,
        ),
        h.div.class(css(web.colRight)).children(
          h.div
            .class(css(web.stack3))
            .children(
              h.h3
                .attr('id', 'topup-choose')
                .class(css(web.sectionHeading))
                .children('Choose a pack'),
              packs,
            ),
          h.div.class(css(web.stack3)).children(
            h.div
              .class(css(web.sliderHead))
              .children(
                h.label
                  .attr('id', 'topup-custom')
                  .class(css(web.sectionHeading))
                  .children('Or set your own amount'),
                h.span
                  .class(css(web.sliderVal))
                  .children(
                    RollingNumber(h, { key: 'custom-amount', text: int(model.custom) }),
                    ' credits',
                  ),
              ),
            Slider(h, {
              key: 'topup-amount',
              value: [model.custom],
              min: SLIDER_MIN,
              max: SLIDER_MAX,
              step: 500,
              onValueChange: ([credits]) =>
                credits === undefined ? undefined : Message.SlidAmount({ credits }),
              attrs: { 'aria-labelledby': 'topup-custom' },
            }),
          ),
          h.div.class(css(web.panelRow)).children(
            h.div.children(
              h.label
                .attr('for', 'topup-auto')
                .class(css(web.sectionHeading))
                .children('Top up on its own'),
              h.p
                .class(css(web.muted12))
                .children('Buy this amount again when the balance runs low.'),
            ),
            Switch(h, {
              key: 'topup-auto',
              id: 'topup-auto',
              checked: model.auto,
              onCheckedChange: (on) => Message.ToggledAuto({ on }),
            }),
          ),
          h.div.class(css(web.cardRow)).children(
            Icon(h, { icon: CreditCard, size: 18 }),
            h.span.class(css(web.cardName)).children(cardLabel),
            Button(h, {
              variant: 'ghost',
              onPress: Message.ChangedCard(),
              label: 'Change',
            }),
          ),
          Separator(h),
          h.div.class(css(web.totalRow)).children(
            h.div.children(
              h.p.class(css(web.sectionHeading)).children('Total'),
              h.p
                .class(css(web.muted12))
                .children(
                  currentQuote.bonus > 0
                    ? `${int(currentQuote.credits)} credits plus ${int(currentQuote.bonus)} bonus, no tax on credits`
                    : `${int(currentQuote.credits)} credits, no tax on credits`,
                ),
            ),
            h.p
              .class(css(web.totalBig))
              .attr('aria-live', 'polite')
              .children(RollingNumber(h, { key: 'quote-total', text: usd(currentQuote.total) })),
          ),
          Button(h, {
            size: 'lg',
            className: css(web.fullBtn),
            onPress: Message.Bought(),
            label: `Buy ${int(currentQuote.credits + currentQuote.bonus)} credits`,
          }),
          model.auto
            ? h.p
                .class(css(web.autoNote))
                .children(
                  `Auto top-up is on: ${int(currentQuote.credits)} credits will be bought again when the balance runs low.`,
                )
            : null,
          model.notice === null
            ? null
            : h.p.class(css(web.notice)).attr('role', 'status').children(model.notice),
        ),
      ),
    );
  },
});

export function BlockCreditTopup<M>(h: Html.H<M>, options: BlockCreditTopupOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
