import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  ACCOUNT,
  PERIODS,
  SIGNALS,
  SPARK,
  band,
  deltaText,
  elapsedPercent,
  scoreDrop,
  sparkPath,
} from '@repo/design-system/ui/block-account-health-data';
import type { Signal } from '@repo/design-system/ui/block-account-health-data';
import type { BlockAccountHealthOptions } from '@repo/design-system/ui/block-account-health-options';
import {
  BlockAccountHealthMessage as Message,
  blockAccountHealthSpec,
  blockAccountHealthState,
  blockAccountHealthView,
} from '@repo/design-system/ui/block-account-health-state';
import { statusDot, statusLabel } from '@repo/design-system/ui/block-colors';
import type { Status } from '@repo/design-system/ui/block-colors';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  chartPath as path,
  chartSurface as surface,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockAccountHealth,
  blockAccountHealthNative,
} from '@repo/design-system/ui/native/styles/block-account-health';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ArrowDown, ArrowUp, Check, Plus, RotateCw, Sparkles } from 'lucide';

const Control = Native.component({ ...blockAccountHealthSpec, reads: nativeThemeReads }).make({
  ...blockAccountHealthState,
  view: (h, model) => {
    const { theme } = h.reads;
    const own = blockAccountHealth(theme);
    const over = blockAccountHealthNative(theme);
    const chrome = blockChrome(theme);
    const s = {
      ...own,
      header: { ...own.header, view: { ...own.header.view, ...over.header.view } },
      score: { ...own.score, view: { ...own.score.view, ...over.score.view } },
      signal: { ...own.signal, view: { ...own.signal.view, ...over.signal.view } },
      notes: { ...own.notes, view: { ...own.notes.view, ...over.notes.view } },
      cellRule: { ...own.cellRule, view: { ...own.cellRule.view, ...over.cellRule.view } },
    };
    const { period, summary, writing, added } = blockAccountHealthView(model);
    const status = band(ACCOUNT.score);
    const elapsed = elapsedPercent();
    const dot = (value: Status) =>
      h.view
        .prop('accessible', false)
        .style({ ...s.dot.view, backgroundColor: nativeColor(statusDot[value]) });

    const spark = (signal: Signal) =>
      surface
        .style({ ...s.spark.view, height: SPARK.height })
        .prop('vbWidth', SPARK.width)
        .prop('vbHeight', SPARK.height)
        .prop('bbWidth', SPARK.width)
        .prop('bbHeight', SPARK.height)
        .children(
          path
            .prop('d', sparkPath(signal, period))
            .prop('fill', 'none')
            .prop('stroke', theme.fgMuted)
            .prop('strokeOpacity', 0.75)
            .prop('strokeWidth', 1.25),
        );

    const signalRow = (signal: Signal) => {
      const delta = signal.delta[period];
      const up = delta >= 0;
      return h.view
        .key(`signal-${signal.id}`)
        .prop('accessible', true)
        .prop(
          'accessibilityLabel',
          `${signal.label}, ${signal.value}, ${up ? 'up' : 'down'} ${deltaText(delta)}, ${statusLabel[signal.status]}`,
        )
        .style(s.signal.view)
        .children(
          h.view.style(s.signalTop.view).children(
            Icon(h, { icon: signal.icon, size: 16, color: theme.fgMuted }),
            h.text
              .prop('numberOfLines', 1)
              .style({ ...s.signalName.text, flexGrow: 1 })
              .children(signal.label),
            h.view
              .style(s.statusCell.view)
              .children(
                dot(signal.status),
                h.text.style(s.statusText.text).children(statusLabel[signal.status]),
              ),
          ),
          h.view
            .style(s.signalSub.view)
            .children(
              h.text
                .style({ ...s.signalValue.text, flexGrow: 1, textAlign: 'left' })
                .children(signal.value),
              spark(signal),
              h.view
                .style(s.delta.view)
                .children(
                  Icon(h, { icon: up ? ArrowUp : ArrowDown, size: 12, color: theme.fgMuted }),
                  h.text
                    .style(s.deltaText.text)
                    .children(
                      RollingNumber(h, { key: `delta-${signal.id}`, text: deltaText(delta) }),
                    ),
                ),
            ),
        );
    };

    const button = (look: 'outline' | 'secondary' | 'primary', off: boolean) => ({
      view: {
        ...chrome.button.view,
        ...chrome.h9.view,
        ...s.action.view,
        ...chrome[look].view,
        ...(off && chrome.disabled.view),
      },
      text: { ...chrome.button.text, ...chrome[look].text },
    });
    const writeLook = button('outline', writing);
    const addedLook = button('secondary', true);
    const addLook = button('primary', false);
    const iconColor = (look: { text: { color?: string | undefined } }) =>
      look.text.color ?? theme.fg;

    return h.view
      .key('account-health')
      .style(chrome.card.view)
      .children(
        h.view.style(s.header.view).children(
          h.view
            .style(s.titleBlock.view)
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children(ACCOUNT.name),
              h.text.style(chrome.subtitle.text).children(ACCOUNT.plan),
            ),
          BlockRangePicker(h, {
            key: 'account-health-period',
            label: 'Trend period',
            options: PERIODS,
            value: period,
            onChange: (value) => Message.ChangedPeriod({ value }),
          }),
        ),
        h.view.style(s.score.view).children(
          h.view.style(s.figure.view).children(
            h.view
              .style(s.figureLine.view)
              .children(
                h.text
                  .style({ ...s.scoreNumber.text, fontVariant: ['tabular-nums'] })
                  .children(String(ACCOUNT.score)),
                h.text.style(s.ofHundred.text).children('of 100'),
              ),
            h.view
              .prop('accessible', true)
              .prop(
                'accessibilityLabel',
                `${statusLabel[status]}. Down ${scoreDrop(period)} points in ${period} days.`,
              )
              .style(s.statusLine.view)
              .children(dot(status), h.text.style(s.statusText.text).children(statusLabel[status])),
          ),
          h.view.style(s.renewal.view).children(
            h.text
              .style(s.renewText.text)
              .children(`Renews ${ACCOUNT.renews.label}, ${ACCOUNT.renews.daysLeft} days left`),
            h.view
              .prop('accessible', true)
              .prop('accessibilityRole', 'image')
              .prop('accessibilityLabel', `${elapsed.toFixed(0)}% of the plan term has passed`)
              .style(s.track.view)
              .children(
                h.view.style({ ...s.fill.view, width: `${elapsed}%` }),
                h.view.style({ ...s.tick.view, left: `${elapsed}%` }),
              ),
          ),
        ),
        h.view
          .prop('accessibilityLabel', 'Signals')
          .style(s.signals.view)
          .children(SIGNALS.map(signalRow)),
        h.view.style(s.notes.view).children(
          h.view.style({ ...s.cell.view, ...s.cellRule.view }).children(
            h.view.style(s.summaryRow.view).children(
              Icon(h, { icon: Sparkles, size: 16, color: theme.fgMuted }),
              h.text
                .prop('accessibilityLiveRegion', 'polite')
                .style({ ...s.summary.text, ...(writing && s.summaryDim.view) })
                .children(summary),
            ),
            h.view.style(s.actions.view).children(
              (writing
                ? h.view
                : Pressable(h, {
                    onPress: Message.Rewrite(),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
              )
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', writing ? 'Writing a new summary' : 'Write again')
                .prop('accessibilityState', { disabled: writing, busy: writing })
                .style(writeLook.view)
                .children(
                  Icon(h, { icon: RotateCw, size: 16, color: iconColor(writeLook) }),
                  h.text.style(writeLook.text).children(writing ? 'Writing' : 'Write again'),
                ),
            ),
          ),
          h.view.style(s.cell.view).children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(s.nextStep.text)
              .children(ACCOUNT.nextStep),
            h.view.style(s.actions.view).children(
              added
                ? h.view
                    .key('added')
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Added to my tasks')
                    .prop('accessibilityState', { disabled: true })
                    .style(addedLook.view)
                    .children(
                      Icon(h, { icon: Check, size: 16, color: iconColor(addedLook) }),
                      h.text.style(addedLook.text).children('Added to my tasks'),
                    )
                : Pressable(h, {
                    onPress: Message.AddedTask(),
                    props: { pressedStyle: { opacity: 0.85 } },
                  })
                    .key('add')
                    .prop('accessible', true)
                    .prop('accessibilityRole', 'button')
                    .prop('accessibilityLabel', 'Add to my tasks')
                    .style(addLook.view)
                    .children(
                      Icon(h, { icon: Plus, size: 16, color: iconColor(addLook) }),
                      h.text.style(addLook.text).children('Add to my tasks'),
                    ),
            ),
          ),
        ),
      );
  },
});

/**
 * One account's health: a score, the renewal date and five signals with a
 * trend each, a written summary and a next step. The 30 and 90 day picker
 * changes every figure and trend; "Write again" writes a new summary.
 */
export function BlockAccountHealth<M>(h: ThemedH<M>, options: BlockAccountHealthOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
