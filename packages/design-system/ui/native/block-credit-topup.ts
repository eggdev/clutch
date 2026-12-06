import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Badge } from '@repo/design-system/ui/native/badge';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { Separator } from '@repo/design-system/ui/native/separator';
import { Slider } from '@repo/design-system/ui/native/slider';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CreditCard, TriangleAlert } from 'lucide';

const Control = Native.component({ ...blockCreditTopupSpec, reads: nativeThemeReads }).make({
  ...blockCreditTopupState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { currentQuote, daysLeft, low, cardLabel } = blockCreditTopupView(model);
    const blue = nativeColor(TOPUP_BLUE);
    const green = nativeColor(TOPUP_GREEN);

    const muted14 = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      color: theme.fgMuted,
    };
    const muted12 = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };
    const sectionHeading = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 14,
      lineHeight: 20,
      fontWeight: '500' as const,
      color: theme.fg,
    };

    const chart = h.view.style({ gap: 8 }).children(
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'image')
        .prop(
          'accessibilityLabel',
          'Reminders sent per day over the last 14 days, weekends in a second colour',
        )
        .style({ flexDirection: 'row', alignItems: 'flex-end', height: 96, gap: 6 })
        .children(
          ...USAGE.map((day, idx) =>
            h.view.key(`bar-${idx}`).style({
              flex: 1,
              height: `${day.height}%`,
              borderRadius: 3,
              backgroundColor: day.weekend ? green : blue,
            }),
          ),
        ),
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.text.style(muted12).children('Oct 18'),
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: 12 })
            .children(
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  h.view.style({ width: 8, height: 8, borderRadius: 4, backgroundColor: blue }),
                  h.text.style(muted12).children('Weekday'),
                ),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                .children(
                  h.view.style({ width: 8, height: 8, borderRadius: 4, backgroundColor: green }),
                  h.text.style(muted12).children('Weekend'),
                ),
            ),
          h.text.style(muted12).children('Today'),
        ),
    );

    return h.view
      .key('credit-topup')
      .prop('accessibilityLabel', 'Reminder credits')
      .style({ ...chrome.card.view, padding: 20, gap: 20 })
      .children(
        h.view.style({ gap: 6 }).children(
          h.text
            .prop('accessibilityRole', 'header')
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 18,
              lineHeight: 24,
              fontWeight: '500',
              color: theme.fg,
            })
            .children('Reminder credits'),
          h.text.style(muted14).children('Every text reminder to a patient uses one credit.'),
        ),
        h.view.style({ gap: 4 }).children(
          h.text.style(muted14).children('Balance'),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              gap: 12,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 32,
                    lineHeight: 36,
                    fontWeight: '600',
                    fontVariant: ['tabular-nums'],
                    color: theme.fg,
                  })
                  .children(RollingNumber(h, { key: 'balance', text: int(model.balance) })),
                h.text.style(muted14).children('credits'),
              ),
              low
                ? Badge(h, { variant: 'warning-light', size: 'lg' }).children(
                    Icon(h, { icon: TriangleAlert, size: 14, color: theme.warningFg }),
                    ' Running low',
                  )
                : Badge(h, { variant: 'success-light', size: 'lg', label: 'Well stocked' }),
            ),
        ),
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 14,
            lineHeight: 20,
            color: theme.fg,
          })
          .children(
            `About ${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left at ${CREDITS_PER_DAY} credits a day.`,
          ),
        chart,
        h.view.style({ gap: 12 }).children(
          h.text.style(sectionHeading).children('Choose a pack'),
          h.view
            .prop('accessibilityRole', 'radiogroup')
            .prop('accessibilityLabel', 'Choose a pack')
            .style({ flexDirection: 'row', gap: 10 })
            .children(
              ...PACKS.map((pack) => {
                const selected = model.pack === pack.id;
                return Pressable(h, {
                  onPress: Message.PickedPack({ pack: pack.id }),
                  element: h.view
                    .key(pack.id)
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'radio')
                    .prop('accessibilityLabel', `${int(pack.credits)} credits`)
                    .prop('accessibilityState', { checked: selected })
                    .style({
                      flex: 1,
                      padding: 12,
                      borderRadius: 8,
                      borderWidth: 1,
                      borderColor: selected ? blue : theme.line,
                      backgroundColor: selected ? theme.hover : theme.surface,
                      gap: 4,
                    }),
                }).children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 14,
                      lineHeight: 20,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(`${int(pack.credits)} credits`),
                  pack.bonus > 0
                    ? Badge(h, { variant: 'success-light', label: `+${int(pack.bonus)} bonus` })
                    : null,
                  h.text.style(muted14).children(usd(pack.price).replace('.00', '')),
                );
              }),
            ),
        ),
        h.view.style({ gap: 10 }).children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
            .children(
              h.text.style(sectionHeading).children('Or set your own amount'),
              h.text
                .style({ ...muted14, fontVariant: ['tabular-nums'] })
                .children(`${int(model.custom)} credits`),
            ),
          Slider(h, {
            key: 'topup-amount',
            value: [model.custom],
            min: SLIDER_MIN,
            max: SLIDER_MAX,
            step: 500,
            onValueChange: ([credits]) =>
              credits === undefined ? undefined : Message.SlidAmount({ credits }),
            attrs: { 'aria-label': 'Or set your own amount' },
          }),
        ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.surface,
            paddingHorizontal: 14,
            paddingVertical: 12,
          })
          .children(
            h.view
              .style({ flex: 1, gap: 2 })
              .children(
                h.text.style(sectionHeading).children('Top up on its own'),
                h.text.style(muted12).children('Buy this amount again when the balance runs low.'),
              ),
            Switch(h, {
              key: 'topup-auto',
              attrs: { 'aria-label': 'Top up on its own' },
              checked: model.auto,
              onCheckedChange: (on) => Message.ToggledAuto({ on }),
            }),
          ),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            borderRadius: 8,
            borderWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.surface,
            paddingHorizontal: 14,
            paddingVertical: 10,
          })
          .children(
            Icon(h, { icon: CreditCard, size: 18, color: blue }),
            h.text.style({ ...sectionHeading, flex: 1 }).children(cardLabel),
            Button(h, {
              variant: 'ghost',
              size: 'sm',
              onPress: Message.ChangedCard(),
              label: 'Change',
            }),
          ),
        Separator(h),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: 12,
          })
          .children(
            h.view
              .style({ flex: 1, gap: 2 })
              .children(
                h.text.style(sectionHeading).children('Total'),
                h.text
                  .style(muted12)
                  .children(
                    currentQuote.bonus > 0
                      ? `${int(currentQuote.credits)} credits plus ${int(currentQuote.bonus)} bonus, no tax on credits`
                      : `${int(currentQuote.credits)} credits, no tax on credits`,
                  ),
              ),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 28,
                lineHeight: 32,
                fontWeight: '600',
                fontVariant: ['tabular-nums'],
                color: theme.fg,
              })
              .children(RollingNumber(h, { key: 'quote-total', text: usd(currentQuote.total) })),
          ),
        Button(h, {
          size: 'lg',
          onPress: Message.Bought(),
          label: `Buy ${int(currentQuote.credits + currentQuote.bonus)} credits`,
        }),
        model.auto
          ? h.text
              .style(muted12)
              .children(
                `Auto top-up is on: ${int(currentQuote.credits)} credits will be bought again when the balance runs low.`,
              )
          : null,
        model.notice === null
          ? null
          : h.text
              .prop('role', 'status')
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 12,
                lineHeight: 16,
                color: theme.successFg,
              })
              .children(model.notice),
      );
  },
});

export function BlockCreditTopup<M>(h: ThemedH<M>, options: BlockCreditTopupOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
