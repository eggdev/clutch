import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  GOAL_QUARTERS,
  GOAL_STATUS,
  GOAL_TONE_HUE,
  fmtGoalValue,
  goalBarHue,
  goalKrPct,
} from '@repo/design-system/ui/block-goal-tracker-data';
import type { GoalKeyResult, GoalObjective } from '@repo/design-system/ui/block-goal-tracker-data';
import type { BlockGoalTrackerOptions } from '@repo/design-system/ui/block-goal-tracker-options';
import {
  BlockGoalTrackerMessage as Message,
  blockGoalTrackerSpec,
  blockGoalTrackerState,
  blockGoalTrackerView,
} from '@repo/design-system/ui/block-goal-tracker-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeGoalBar,
  nativeGoalCheckInForm,
} from '@repo/design-system/ui/native/internal/block-goal-tracker-parts';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide';

const Control = Native.component({ ...blockGoalTrackerSpec, reads: nativeThemeReads }).make({
  ...blockGoalTrackerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const { quarter, current, valueOf, objPct, statusOf, overall } = blockGoalTrackerView(model);

    const mutedSmall = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: nativeMetrics.textCaption,
      lineHeight: sp * 4,
      color: theme.fgMuted,
    };

    const krRow = (kr: GoalKeyResult, obj: GoalObjective) => {
      const value = valueOf(kr);
      const editing = model.draft?.id === kr.id;
      const note = model.notes.find((n) => n.id === kr.id)?.note;
      return h.view
        .key(kr.id)
        .style({ flexDirection: 'column', gap: sp * 2 })
        .children(
          h.view
            .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3, flexWrap: 'wrap' })
            .children(
              h.text
                .style({
                  flex: 1,
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  color: theme.fg,
                })
                .children(kr.label),
              h.text
                .style({ ...mutedSmall, fontVariant: ['tabular-nums'] })
                .children(
                  `${fmtGoalValue(value)}${kr.unit} of ${fmtGoalValue(kr.target)}${kr.unit}`,
                ),
              current && !editing
                ? Button(h, {
                    variant: 'outline',
                    size: 'sm',
                    onPress: Message.OpenedCheckIn({ id: kr.id }),
                  })
                    .prop('accessibilityLabel', `Check in on ${kr.label}`)
                    .children('Check in')
                : undefined,
            ),
          editing && model.draft !== null
            ? nativeGoalCheckInForm(h, theme, kr, model.draft, value)
            : h.view
                .style({ flexDirection: 'row' })
                .children(
                  nativeGoalBar(
                    h,
                    goalKrPct(kr, value),
                    `${kr.label} progress`,
                    goalBarHue(kr.id, obj.hue),
                  ),
                ),
          note !== undefined && !editing
            ? h.text.style(mutedSmall).children(`Last check-in: ${note}`)
            : undefined,
        );
    };

    const objective = (o: GoalObjective, index: number, total: number) => {
      const open = model.open.includes(o.id);
      const status = statusOf(o);
      const toneHue = GOAL_TONE_HUE[GOAL_STATUS[status].tone];
      const ownerColor = hueColors[o.hue];
      return h.view
        .key(o.id)
        .style({
          borderWidth: 0,
          borderBottomWidth: index === total - 1 ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          Pressable(h, {
            onPress: Message.ToggledObjective({ id: o.id }),
            props: { pressedStyle: { backgroundColor: theme.panelTint } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${o.title}, ${GOAL_STATUS[status].label}`)
            .prop('accessibilityState', { expanded: open })
            .style({
              flexDirection: 'column',
              gap: sp * 2,
              paddingHorizontal: sp * 5,
              paddingVertical: sp * 3,
            })
            .children(
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
                Icon(h, {
                  icon: open ? ChevronDown : ChevronRight,
                  size: 16,
                  color: theme.fgMuted,
                }),
                h.text
                  .style({
                    flex: 1,
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textLabel,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(o.title),
                h.view
                  .style({
                    width: sp * 7,
                    height: sp * 7,
                    borderRadius: nativeMetrics.radiusPill,
                    borderWidth: 2,
                    borderStyle: 'solid',
                    borderColor: nativeColor(ownerColor.fill),
                    backgroundColor: nativeColor(withAlpha(ownerColor.fill, 0.2)),
                    alignItems: 'center',
                    justifyContent: 'center',
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: nativeMetrics.textCaption,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(o.initials),
                  ),
                h.view
                  .style({
                    borderRadius: nativeMetrics.radiusPill,
                    paddingHorizontal: sp * 2,
                    paddingVertical: 2,
                    backgroundColor: nativeColor(withAlpha(hueColors[toneHue].fill, 0.15)),
                  })
                  .children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: nativeMetrics.textCaption,
                        fontWeight: '500',
                        color: nativeColor(hueColors[toneHue].ink),
                      })
                      .children(GOAL_STATUS[status].label),
                  ),
              ),
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: sp * 3,
                  paddingLeft: sp * 7,
                })
                .children(
                  nativeGoalBar(h, objPct(o), `${o.title} progress`, goalBarHue(o.id, o.hue)),
                  h.view.style({ width: sp * 10, alignItems: 'flex-end' }).children(
                    RollingNumber(h, {
                      key: `pct-${o.id}`,
                      text: `${Math.round(objPct(o))}%`,
                    }),
                  ),
                ),
            ),
          open
            ? h.view
                .key(`panel-${o.id}`)
                .style({
                  flexDirection: 'column',
                  gap: sp * 3,
                  paddingBottom: sp * 4,
                  paddingLeft: sp * 12,
                  paddingRight: sp * 5,
                })
                .children(o.krs.map((k) => krRow(k, o)))
            : undefined,
        );
    };

    return h.view
      .prop('accessible', false)
      .prop('accessibilityLabel', 'Team goals')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            ...chrome.header.view,
            flexWrap: 'wrap',
            gap: sp * 3,
          })
          .children(
            h.view
              .style(chrome.headerLead.view)
              .children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'baseline', gap: sp * 2 })
                  .children(
                    h.text.style(chrome.title.text).children('Clinic growth goals'),
                    RollingNumber(h, { key: 'overall-pct', text: `${overall}%` }),
                  ),
                h.text.style(chrome.subtitle.text).children(quarter.sub),
              ),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp }).children(
              Button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === 0,
                onPress: Message.Stepped({ delta: -1 }),
              })
                .prop('accessibilityLabel', 'Previous quarter')
                .children(Icon(h, { icon: ChevronLeft, size: 16 })),
              h.text
                .style({
                  minWidth: 80,
                  textAlign: 'center',
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                  fontVariant: ['tabular-nums'],
                })
                .children(quarter.label),
              Button(h, {
                variant: 'ghost',
                size: 'icon-sm',
                disabled: model.quarter === GOAL_QUARTERS.length - 1,
                onPress: Message.Stepped({ delta: 1 }),
              })
                .prop('accessibilityLabel', 'Next quarter')
                .children(Icon(h, { icon: ChevronRight, size: 16 })),
            ),
          ),
        quarter.note === null
          ? undefined
          : h.view
              .style({
                paddingHorizontal: sp * 5,
                paddingVertical: sp * 2,
                borderWidth: 0,
                borderBottomWidth: 1,
                borderStyle: 'solid',
                borderColor: theme.line,
              })
              .children(h.text.style(mutedSmall).children(quarter.note)),
        ...quarter.objectives.map((o, i) => objective(o, i, quarter.objectives.length)),
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderWidth: 0,
            borderTopWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.text
              .style(mutedSmall)
              .children(
                current
                  ? 'Next check-in Monday, Nov 16'
                  : `${quarter.objectives.length} objectives`,
              ),
            current
              ? Button(h, { onPress: Message.OpenedNextCheckIn() }).children('Check in')
              : undefined,
          ),
      );
  },
});

export function BlockGoalTracker<M>(h: ThemedH<M>, options: BlockGoalTrackerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
