import { Pressable } from '@effect/ui-native/kit';
import {
  BILLING_BUDGET,
  BILLING_CHANNELS,
  BILLING_INVOICES,
  MAX_ALERTS,
  fmtNum,
  fmtUnitPrice,
  fmtUsd0,
  reachedOn,
} from '@repo/design-system/ui/block-usage-billing-data';
import type { MeterItem } from '@repo/design-system/ui/block-usage-billing-data';
import {
  BlockUsageBillingMessage as Message,
  alertValue,
} from '@repo/design-system/ui/block-usage-billing-state';
import type { BillingAlert } from '@repo/design-system/ui/block-usage-billing-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Download, Plus, Trash2, TriangleAlert } from 'lucide';

type H = ThemedH<typeof Message.Type>;

export function renderNativeBillingMeter(h: H, m: MeterItem) {
  const { theme } = h.reads;
  const pct = Math.min(100, Math.round((m.used / m.limit) * 100));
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

  return h.view
    .key(m.id)
    .style({ gap: 8 })
    .children(
      h.text.style({ ...bodyText, fontWeight: '500' }).children(m.label),
      h.text
        .style(bodyText)
        .children(
          `${fmtNum(m.used)} ${m.unit}`,
          h.text.style(mutedText).children(` of ${fmtNum(m.limit)} ${m.unit}`),
        ),
      h.view
        .prop('accessible', true)
        .prop('accessibilityRole', 'progressbar')
        .prop('accessibilityLabel', `${m.label}: ${fmtNum(m.used)} of ${fmtNum(m.limit)} ${m.unit}`)
        .prop('accessibilityValue', { min: 0, max: 100, now: pct })
        .style({
          height: 8,
          borderRadius: nativeMetrics.radiusPill,
          backgroundColor: theme.press,
          overflow: 'hidden',
        })
        .children(
          h.view.style({
            height: 8,
            width: `${pct}%`,
            borderRadius: nativeMetrics.radiusPill,
            backgroundColor: nativeColor(m.color),
          }),
        ),
      h.view
        .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
        .children(
          m.tone === 'ok'
            ? undefined
            : h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: theme.warningTint,
                })
                .children(
                  Icon(h, { icon: TriangleAlert, size: 12, color: theme.warningFg }),
                  h.text
                    .style({ ...smallMuted, fontWeight: '500', color: theme.warningFg })
                    .children(m.tone === 'over' ? 'Over the limit' : 'Near the limit'),
                ),
          h.text
            .style(smallMuted)
            .children(
              m.tone === 'over'
                ? `${fmtNum(m.used - m.limit)} ${m.unit} over. Then ${fmtUnitPrice(m.overPrice)} a ${m.per}.`
                : `Then ${fmtUnitPrice(m.overPrice)} a ${m.per}`,
            ),
        ),
    );
}

export function renderNativeBillingAlerts(h: H, alerts: ReadonlyArray<BillingAlert>) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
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
  const atMaxAlerts = alerts.length >= MAX_ALERTS;

  return h.view
    .style({ padding: 20, gap: 14, borderBottomWidth: 1, borderColor: theme.line })
    .children(
      h.view
        .style({ gap: 2 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '600' }).children('Spend alerts'),
          h.text.style(mutedText).children('We tell you when spend passes each amount.'),
        ),
      ...alerts.map((alert) => {
        const value = alertValue(alert);
        return h.view
          .key(`alert-${alert.id}`)
          .style({ gap: 8 })
          .children(
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
              .children(
                h.text.style(mutedText).children('$'),
                h.input
                  .value(alert.amount)
                  .prop('accessibilityLabel', `Alert amount, ${fmtUsd0(value)}`)
                  .prop('keyboardType', 'number-pad')
                  .style({
                    height: 36,
                    width: 84,
                    paddingHorizontal: 10,
                    borderRadius: 6,
                    backgroundColor: theme.bg,
                    color: theme.fg,
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 16,
                    fontVariant: ['tabular-nums'],
                  })
                  .on('input', ({ value: next }: { readonly value: string }) =>
                    Message.EditedAlert({ id: alert.id, value: next }),
                  ),
                h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 4, flex: 1 }).children(
                  BILLING_CHANNELS.map((c) => {
                    const on = alert.channels.includes(c.id);
                    return Pressable(h, {
                      onPress: Message.ToggledChannel({ id: alert.id, channel: c.id }),
                      props: { pressedStyle: { opacity: 0.85 } },
                    })
                      .key(`${alert.id}-${c.id}`)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', c.label)
                      .prop('accessibilityState', { selected: on })
                      .style({
                        ...chrome.button.view,
                        ...(on ? chrome.secondary.view : chrome.ghost.view),
                        height: 32,
                        paddingHorizontal: 8,
                        gap: 6,
                      })
                      .children(
                        Icon(h, { icon: c.icon, size: 14, color: theme.fg }),
                        h.text.style({ ...bodyText, fontWeight: '500' }).children(c.label),
                      );
                  }),
                ),
                Pressable(h, {
                  onPress: Message.RemovedAlert({ id: alert.id }),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop('accessibilityLabel', `Remove the ${fmtUsd0(value)} alert`)
                  .style({ ...chrome.button.view, ...chrome.ghost.view, width: 32, height: 32 })
                  .children(Icon(h, { icon: Trash2, size: 14, color: theme.fg })),
              ),
            h.text
              .style(smallMuted)
              .children(
                `${Math.round((value / BILLING_BUDGET) * 100)}% of the budget. ${reachedOn(value)}`,
              ),
          );
      }),
      (atMaxAlerts
        ? h.view
        : Pressable(h, {
            onPress: Message.AddedAlert(),
            props: { pressedStyle: { opacity: 0.85 } },
          })
      )
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', 'Add an alert')
        .prop('accessibilityState', { disabled: atMaxAlerts })
        .style({
          ...chrome.button.view,
          ...chrome.h8.view,
          ...chrome.ghost.view,
          alignSelf: 'flex-start',
          ...(atMaxAlerts && chrome.disabled.view),
        })
        .children(
          Icon(h, { icon: Plus, size: 14, color: theme.fg }),
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Add an alert'),
        ),
    );
}

export function renderNativeBillingInvoices(h: H, notice: string) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const bodyText = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  return h.view.style({ padding: 20, gap: 12 }).children(
    h.text.style({ ...bodyText, fontWeight: '600' }).children('Past invoices'),
    ...BILLING_INVOICES.map((inv) =>
      h.view
        .key(inv.date)
        .style({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 })
        .children(
          h.view
            .style({ flex: 1, minWidth: 0 })
            .children(
              h.text.style({ ...bodyText, fontWeight: '500' }).children(inv.date),
              h.text.style(smallMuted).children('Practice, usage'),
            ),
          h.view
            .style({ alignItems: 'flex-end' })
            .children(
              h.text
                .style({ ...bodyText, fontWeight: '500' })
                .children(
                  RollingNumber(h, { key: `invoice-${inv.date}`, text: fmtUsd0(inv.amount) }),
                ),
              h.view
                .style({ flexDirection: 'row', alignItems: 'center', gap: 4 })
                .children(
                  Icon(h, { icon: Check, size: 12, color: theme.successFg }),
                  h.text.style({ ...smallMuted, color: theme.successFg }).children('Paid'),
                ),
            ),
          Pressable(h, {
            onPress: Message.Downloaded({ date: inv.date }),
            props: { pressedStyle: { opacity: 0.85 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `Download invoice, ${inv.date}`)
            .style({ ...chrome.button.view, ...chrome.ghost.view, width: 32, height: 32 })
            .children(Icon(h, { icon: Download, size: 14, color: theme.fg })),
        ),
    ),
    h.text.prop('accessibilityLiveRegion', 'polite').style(smallMuted).children(notice),
  );
}
