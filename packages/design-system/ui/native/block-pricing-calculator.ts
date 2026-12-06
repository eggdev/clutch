import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { SEAT_STOPS, SEAT_TICKS } from '@repo/design-system/ui/block-pricing-calculator-data';
import type { BlockPricingCalculatorOptions } from '@repo/design-system/ui/block-pricing-calculator-options';
import {
  BlockPricingCalculatorMessage as Message,
  blockPricingCalculatorSpec,
  blockPricingCalculatorState,
  blockPricingCalculatorView,
} from '@repo/design-system/ui/block-pricing-calculator-state';
import { count, money, plural } from '@repo/design-system/ui/block-usage-pricing-data';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Badge } from '@repo/design-system/ui/native/badge';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Minus, Plus } from 'lucide';

const Control = Native.component({ ...blockPricingCalculatorSpec, reads: nativeThemeReads }).make({
  ...blockPricingCalculatorState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { seats, cards } = blockPricingCalculatorView(model);

    const bodyText = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fg,
    };
    const mutedText = { ...bodyText, color: theme.fgMuted };
    const smallMuted = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const periodButton = (yearly: boolean, label: string, note?: string) => {
      const checked = model.yearly === yearly;
      return Pressable(h, {
        onPress: () => Message.ChangedPeriod({ yearly }),
      })
        .key(yearly ? 'yearly' : 'monthly')
        .prop('accessible', true)
        .prop('accessibilityRole', 'radio')
        .prop('accessibilityState', { checked })
        .prop('accessibilityLabel', note === undefined ? label : `${label}, ${note}`)
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 16,
          paddingVertical: 8,
          borderRadius: nativeMetrics.radiusPill,
          backgroundColor: checked ? theme.bg : 'transparent',
        })
        .children(
          h.text
            .style({ ...bodyText, fontWeight: '500', color: checked ? theme.fg : theme.fgMuted })
            .children(label),
          note === undefined
            ? undefined
            : h.text
                .style({ ...smallMuted, fontWeight: '500', color: theme.successFg })
                .children(note),
        );
    };

    return h.view
      .key('pricing-calculator')
      .style(chrome.card.view)
      .children(
        h.view.style({ padding: 20, gap: 20 }).children(
          h.view.style({ gap: 4 }).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textTitle,
                lineHeight: 28,
                fontWeight: '600',
                color: theme.fg,
              })
              .children('Pay for the practitioners you have'),
            h.text
              .style(mutedText)
              .children(
                'Every plan includes the booking page, reminders and patient records. Front desk staff are free.',
              ),
          ),
          h.view.style({ gap: 10 }).children(
            h.view
              .style({
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'baseline',
                gap: 12,
              })
              .children(
                h.text
                  .style({ ...bodyText, fontWeight: '500' })
                  .children('Practitioners on your team'),
                h.text
                  .style({ ...mutedText, fontVariant: ['tabular-nums'] })
                  .children(plural(seats, 'practitioner', 'practitioners')),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 12 }).children(
              Button(h, {
                variant: 'outline',
                size: 'icon',
                disabled: model.index === 0,
                onPress: Message.ChangedSeats({ index: model.index - 1 }),
              })
                .prop('accessibilityLabel', 'Fewer practitioners')
                .children(Icon(h, { icon: Minus, size: 16, color: theme.fg })),
              h.view.style({ flex: 1, gap: 6 }).children(
                Slider(h, {
                  key: 'pricing-calculator-seats',
                  value: [model.index],
                  min: 0,
                  max: SEAT_STOPS.length - 1,
                  step: 1,
                  onValueChange: (values) => {
                    const first = values[0];
                    return first === undefined ? undefined : Message.ChangedSeats({ index: first });
                  },
                }),
                h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
                  SEAT_TICKS.map((tick) =>
                    h.text
                      .key(`tick-${tick}`)
                      .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                      .children(String(SEAT_STOPS[tick])),
                  ),
                ),
              ),
              Button(h, {
                variant: 'outline',
                size: 'icon',
                disabled: model.index === SEAT_STOPS.length - 1,
                onPress: Message.ChangedSeats({ index: model.index + 1 }),
              })
                .prop('accessibilityLabel', 'More practitioners')
                .children(Icon(h, { icon: Plus, size: 16, color: theme.fg })),
            ),
          ),
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', 'Billing period')
            .style({ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start' })
            .children(periodButton(false, 'Monthly'), periodButton(true, 'Yearly', 'Save 20%')),
          h.view.style({ gap: 14 }).children(
            cards.map((card) => {
              let actionBtn;
              if (!card.fit) {
                actionBtn = Button(h, {
                  variant: 'secondary',
                  onPress: Message.UsedSeats({ seats: card.plan.cap }),
                })
                  .prop('accessibilityLabel', `Use ${count(card.plan.cap)} seats`)
                  .children(
                    h.text
                      .style({ ...chrome.button.text, color: theme.fgMuted })
                      .children(`Use ${count(card.plan.cap)} seats`),
                  );
              } else if (card.isChosen) {
                actionBtn = Button(h, {
                  variant: 'default',
                })
                  .prop('accessibilityLabel', `${card.plan.name} chosen`)
                  .children(
                    Icon(h, { icon: Check, size: 16, color: theme.onAccent }),
                    h.text
                      .style({ ...chrome.button.text, ...chrome.primary.text })
                      .children(`${card.plan.name} chosen`),
                  );
              } else {
                actionBtn = Button(h, {
                  variant: 'outline',
                  onPress: Message.ChosePlan({ plan: card.plan.id }),
                })
                  .prop('accessibilityLabel', `Choose ${card.plan.name}`)
                  .children(
                    h.text
                      .style({ ...chrome.button.text, color: theme.fg })
                      .children(`Choose ${card.plan.name}`),
                  );
              }
              return h.view
                .key(card.plan.id)
                .style({
                  borderRadius: 12,
                  borderWidth: card.isChosen ? 2 : 1,
                  borderStyle: 'solid',
                  borderColor: card.isChosen ? '#60a5fa' : theme.line,
                  padding: 16,
                  gap: 12,
                })
                .children(
                  h.view
                    .style({
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 12,
                    })
                    .children(
                      h.view.style({ flexShrink: 1, gap: 2 }).children(
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 16,
                            lineHeight: 22,
                            fontWeight: '600',
                            color: theme.fg,
                          })
                          .children(card.plan.name),
                        h.text.style(mutedText).children(card.copy.tagline),
                      ),
                      card.isRecommended
                        ? Badge(h, { label: 'Recommended', variant: 'secondary' })
                        : undefined,
                    ),
                  h.view.style({ gap: 4 }).children(
                    h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 6 }).children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 28,
                          lineHeight: 34,
                          fontWeight: '600',
                          fontVariant: ['tabular-nums'],
                          color: theme.fg,
                        })
                        .children(money(card.perSeat, true)),
                      h.text.style(mutedText).children('per seat a month'),
                    ),
                    card.fit
                      ? h.view
                          .style({ gap: 2 })
                          .children(
                            h.text
                              .style({ ...bodyText, fontWeight: '500' })
                              .children(
                                `${money(card.total)} a month for ${plural(seats, 'seat', 'seats')}`,
                              ),
                            h.text
                              .style(mutedText)
                              .children(
                                model.yearly
                                  ? `Billed ${money(card.total * 12)} a year`
                                  : 'Billed every month',
                              ),
                          )
                      : h.text
                          .style(mutedText)
                          .children(`Holds up to ${count(card.plan.cap)} practitioners.`),
                  ),
                  actionBtn,
                  h.view.style({ gap: 6 }).children(
                    card.features.map((f) =>
                      h.view
                        .key(f)
                        .style({ flexDirection: 'row', alignItems: 'center', gap: 8 })
                        .children(
                          Icon(h, { icon: Check, size: 16, color: theme.fgMuted }),
                          h.text.style({ ...bodyText, flexShrink: 1 }).children(f),
                        ),
                    ),
                  ),
                );
            }),
          ),
        ),
      );
  },
});

/**
 * Team-size pricing calculator: step or slide through practitioner counts, switch
 * monthly/yearly billing, and compare or pick the plan that fits.
 */
export function BlockPricingCalculator<M>(
  h: ThemedH<M>,
  options: BlockPricingCalculatorOptions = {},
) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
