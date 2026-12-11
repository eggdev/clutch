import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  BILLING_BLUE,
  BILLING_BUDGET,
  BILLING_DAY,
  BILLING_DAYS,
  BILLING_ORANGE,
  BILLING_PROJECTED,
  BILLING_SPENT,
  buildBillingGeometry,
  fmtNum,
  fmtUsd0,
} from '@repo/design-system/ui/block-usage-billing-data';
import type { BlockUsageBillingOptions } from '@repo/design-system/ui/block-usage-billing-options';
import {
  BlockUsageBillingMessage as Message,
  blockUsageBillingSpec,
  blockUsageBillingState,
  blockUsageBillingView,
} from '@repo/design-system/ui/block-usage-billing-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  renderNativeBillingAlerts,
  renderNativeBillingInvoices,
  renderNativeBillingMeter,
} from '@repo/design-system/ui/native/internal/block-usage-billing-parts';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { rollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const Control = Native.component({ ...blockUsageBillingSpec, reads: nativeThemeReads }).make({
  ...blockUsageBillingState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const blue = nativeColor(BILLING_BLUE);
    const orange = nativeColor(BILLING_ORANGE);
    const { plan, over, thresholds, yMax, yTicks, alertSummary, meters } =
      blockUsageBillingView(model);
    const width = model.plotWidth;
    const height = model.plotHeight;
    const geom = buildBillingGeometry(yMax, width, height);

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

    const stat = (label: string, value: string, caption: string, warn = false, last = false) =>
      h.view
        .key(label)
        .style({
          paddingHorizontal: 20,
          paddingVertical: 14,
          gap: 4,
          borderBottomWidth: last ? 0 : 1,
          borderColor: theme.line,
        })
        .children(
          h.text.style(mutedText).children(label),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 24,
              lineHeight: 32,
              fontWeight: '600',
              color: theme.fg,
            })
            .children(rollingNumber(h, { key: `stat-${label}`, text: value })),
          h.text.style({ ...smallMuted, ...(warn ? { color: orange } : {}) }).children(caption),
        );

    return h.view
      .key('usage-billing')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 2,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children('Usage and spend'),
            h.text.style(chrome.subtitle.text).children('Fernhill Physio Group, Nov 1 to Nov 30'),
          ),
        h.view
          .style({ borderBottomWidth: 1, borderColor: theme.line })
          .children(
            stat('Spent so far', fmtUsd0(BILLING_SPENT), `Day ${BILLING_DAY} of ${BILLING_DAYS}`),
            stat(
              'Projected for the period',
              fmtUsd0(BILLING_PROJECTED),
              over > 0 ? `${fmtUsd0(over)} over budget` : 'Within budget',
              over > 0,
            ),
            stat('Budget', fmtUsd0(BILLING_BUDGET), 'Resets Dec 1', false, true),
          ),
        h.view
          .style({ padding: 20, gap: 12, borderBottomWidth: 1, borderColor: theme.line })
          .children(
            h.text.prop('accessibilityLiveRegion', 'polite').style(bodyText).children(alertSummary),
            h.view.style({ flexDirection: 'row', gap: 8 }).children(
              h.view
                .prop('accessible', false)
                .style({
                  width: 42,
                  height: 200,
                  justifyContent: 'space-between',
                  alignItems: 'flex-end',
                })
                .children(
                  yTicks
                    .toReversed()
                    .map((t) => h.text.key(`y-${t}`).style(smallMuted).children(fmtUsd0(t))),
                ),
              h.view.style({ flex: 1, gap: 6 }).children(
                h.view
                  .style({ height: 200, width: '100%' })
                  .on('layout', ({ layout }) =>
                    Message.Measured({ width: layout.width, height: layout.height }),
                  )
                  .children(
                    chartSurface
                      .style({ position: 'absolute', left: 0, top: 0, width, height })
                      .prop('vbWidth', width)
                      .prop('vbHeight', height)
                      .prop('bbWidth', width)
                      .prop('bbHeight', height)
                      .children(
                        yTicks.map((t) => {
                          const y = geom.yAtValue(t);
                          return chartPath
                            .key(`grid-${t}`)
                            .prop('d', `M 0,${y} L ${width},${y}`)
                            .prop('stroke', theme.line)
                            .prop('strokeOpacity', 0.7)
                            .prop('strokeWidth', 1);
                        }),
                        thresholds.flatMap((t) => {
                          const y = geom.yAtValue(t.value);
                          const tint = nativeColor(t.color);
                          return [
                            chartPath
                              .key(`line-${t.key}`)
                              .prop('d', `M 0,${y} L ${width},${y}`)
                              .prop('stroke', tint)
                              .prop('strokeWidth', 1)
                              .prop('strokeDasharray', [3, 3]),
                            chartText(
                              width,
                              Math.max(12, y - 5),
                              fmtUsd0(t.value),
                              tint,
                              'end',
                              11,
                            ).key(`label-${t.key}`),
                          ];
                        }),
                        chartPath
                          .key('spend')
                          .prop('d', geom.spendLine)
                          .prop('fill', 'none')
                          .prop('stroke', blue)
                          .prop('strokeWidth', 2),
                        chartPath
                          .key('proj')
                          .prop('d', geom.projLine)
                          .prop('fill', 'none')
                          .prop('stroke', blue)
                          .prop('strokeWidth', 2)
                          .prop('strokeDasharray', [2, 3]),
                      ),
                  ),
                h.view
                  .prop('accessible', false)
                  .style({ flexDirection: 'row', justifyContent: 'space-between' })
                  .children(
                    h.text.style(smallMuted).children('Nov 1'),
                    h.text.style(smallMuted).children(`Today, Nov ${BILLING_DAY}`),
                    h.text.style(smallMuted).children('Nov 30'),
                  ),
              ),
            ),
          ),
        h.view
          .style({ padding: 20, gap: 18, borderBottomWidth: 1, borderColor: theme.line })
          .children(
            h.view
              .style({
                borderRadius: 8,
                borderWidth: 1,
                borderColor: theme.line,
                padding: 16,
                gap: 12,
              })
              .children(
                h.view
                  .style({
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'baseline',
                  })
                  .children(
                    h.text.style({ ...bodyText, fontWeight: '600' }).children(`${plan.name} plan`),
                    h.text
                      .style({ ...bodyText, fontWeight: '600' })
                      .children(
                        rollingNumber(h, { key: 'plan-price', text: fmtUsd0(plan.price) }),
                        h.text.style(mutedText).children(' a month'),
                      ),
                  ),
                h.view.style({ gap: 6 }).children(
                  ...(
                    [
                      ['Reminder texts', `${fmtNum(plan.texts)} texts`],
                      ['Video visit minutes', `${fmtNum(plan.minutes)} min`],
                      ['Patient files', `${fmtNum(plan.gb)} GB`],
                    ] as const
                  ).map(([k, v]) =>
                    h.view
                      .key(k)
                      .style({ flexDirection: 'row', justifyContent: 'space-between' })
                      .children(
                        h.text.style(mutedText).children(k),
                        h.text.style({ ...bodyText, fontVariant: ['tabular-nums'] }).children(v),
                      ),
                  ),
                ),
                Pressable(h, {
                  onPress: model.plan === 'practice' ? Message.Upgraded() : Message.Downgraded(),
                  props: { pressedStyle: { opacity: 0.85 } },
                })
                  .key(model.plan === 'practice' ? 'upgrade' : 'downgrade')
                  .prop('accessible', true)
                  .prop('accessibilityRole', 'button')
                  .prop(
                    'accessibilityLabel',
                    model.plan === 'practice' ? 'Upgrade to Network' : 'Switch back to Practice',
                  )
                  .style({
                    ...chrome.button.view,
                    ...chrome.h9.view,
                    ...(model.plan === 'practice' ? chrome.primary.view : chrome.secondary.view),
                  })
                  .children(
                    h.text
                      .style({
                        ...chrome.button.text,
                        ...(model.plan === 'practice'
                          ? chrome.primary.text
                          : chrome.secondary.text),
                      })
                      .children(
                        model.plan === 'practice'
                          ? 'Upgrade to Network'
                          : 'Switch back to Practice',
                      ),
                  ),
              ),
            ...meters.map((m) => renderNativeBillingMeter(h, m)),
          ),
        renderNativeBillingAlerts(h, model.alerts),
        renderNativeBillingInvoices(h, model.notice),
      );
  },
});

/**
 * Usage and spend: cumulative spend vs. budget with projection line, editable
 * spend alerts, plan upgrade card with usage meters, and past invoices.
 */
export function blockUsageBilling<M>(h: ThemedH<M>, options: BlockUsageBillingOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
