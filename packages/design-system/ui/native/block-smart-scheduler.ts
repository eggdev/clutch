import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors } from '@repo/design-system/ui/block-colors';
import {
  DAY_END,
  DAY_START,
  PEOPLE,
  PERSON_COLOR,
  PLACEHOLDER,
  busyOn,
  dayLabel,
  peopleLabel,
  reasonOf,
  slotLabel,
} from '@repo/design-system/ui/block-smart-scheduler-data';
import type { BlockSmartSchedulerOptions } from '@repo/design-system/ui/block-smart-scheduler-options';
import {
  BlockSmartSchedulerMessage as Message,
  blockSmartSchedulerSpec,
  blockSmartSchedulerState,
} from '@repo/design-system/ui/block-smart-scheduler-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativeInviteCard,
  nativePersonChip,
} from '@repo/design-system/ui/native/internal/block-smart-scheduler-invite';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Sparkles, TriangleAlert } from 'lucide';

const sp = nativeMetrics.spacing;

const Control = Native.component({ ...blockSmartSchedulerSpec, reads: nativeThemeReads }).make({
  ...blockSmartSchedulerState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { parsed } = model;
    const working = model.phase === 'working';
    const picked = model.suggestions[model.chosen];

    const chips =
      parsed === null
        ? []
        : [
            { text: `${parsed.minutes} minutes`, icon: true },
            { text: peopleLabel(parsed.guests), icon: false },
            { text: parsed.rangeLabel, icon: false },
            { text: parsed.windowLabel, icon: false },
          ];
    const shown = working ? Math.min(chips.length, model.tick) : chips.length;

    const results = () => {
      if (parsed === null || picked === undefined) {
        return h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fgMuted,
            textAlign: 'center',
            paddingVertical: sp * 6,
          })
          .children(
            parsed === null
              ? 'Say who, how long and roughly when. Press Find times.'
              : 'No times fit. Try a longer window.',
          );
      }
      const inesFirst = PEOPLE['ines']?.first ?? 'Ines';
      return h.view.style({ gap: sp * 4 }).children(
        h.view.style({ gap: sp * 2 }).children(
          h.text
            .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fgMuted })
            .children(dayLabel(picked.day)),
          ...parsed.guests.map((g) => {
            const tone = PERSON_COLOR[g.color] ?? hueColors.sky;
            return h.view
              .key(`row-${g.id}`)
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
              .children(
                h.view
                  .style({
                    width: sp * 20,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: sp * 1.5,
                  })
                  .children(
                    nativePersonChip(h, theme, g),
                    h.text
                      .prop('numberOfLines', 1)
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fg,
                      })
                      .children(g.name === 'You' ? inesFirst : g.name),
                  ),
                h.view
                  .style({
                    flex: 1,
                    height: sp * 5,
                    borderRadius: sp * 1.5,
                    backgroundColor: theme.hover,
                    overflow: 'hidden',
                    position: 'relative',
                  })
                  .children(
                    g.linked
                      ? busyOn(g.id, picked.day).map((b, i) =>
                          h.view.key(`busy-${g.id}-${i}`).style({
                            position: 'absolute',
                            top: 2,
                            bottom: 2,
                            borderRadius: 3,
                            left: `${((b.from - DAY_START) / (DAY_END - DAY_START)) * 100}%`,
                            width: `${((b.to - b.from) / (DAY_END - DAY_START)) * 100}%`,
                            backgroundColor: nativeColor(tone.fill),
                            opacity: 0.85,
                          }),
                        )
                      : null,
                  ),
              );
          }),
        ),
        h.view
          .prop('accessibilityRole', 'radiogroup')
          .prop('accessibilityLabel', 'Suggested times')
          .style({ gap: sp })
          .children(
            model.suggestions.map((s, i) => {
              const on = i === model.chosen;
              return Pressable(h, { onPress: Message.Picked({ index: i }) })
                .key(`slot-${i}`)
                .prop('accessible', true)
                .prop('accessibilityRole', 'radio')
                .prop('accessibilityLabel', slotLabel(s, parsed.minutes))
                .prop('accessibilityState', { checked: on })
                .style({
                  paddingHorizontal: sp * 3,
                  paddingVertical: sp * 2.5,
                  borderRadius: sp * 3,
                  borderWidth: 1,
                  borderColor: on ? theme.accent : 'transparent',
                  backgroundColor: on ? theme.press : 'transparent',
                  gap: sp,
                })
                .children(
                  h.view
                    .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 14,
                          fontWeight: '500',
                          color: theme.fg,
                        })
                        .children(slotLabel(s, parsed.minutes)),
                      s.kind === 'best' &&
                        h.view
                          .style({
                            borderRadius: nativeMetrics.radiusPill,
                            backgroundColor: theme.successTint,
                            paddingHorizontal: sp * 2,
                            paddingVertical: 2,
                          })
                          .children(
                            h.text
                              .style({
                                fontFamily: nativeMetrics.fontFamily,
                                fontSize: 12,
                                color: theme.successFg,
                              })
                              .children('Best'),
                          ),
                    ),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(reasonOf(s, parsed.noun)),
                  ...s.conflicts.map((c) =>
                    h.view
                      .key(`hit-${c}`)
                      .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 1.5 })
                      .children(
                        Icon(h, { icon: TriangleAlert, size: 14, color: theme.warningFg }),
                        h.text
                          .style({
                            fontFamily: nativeMetrics.fontFamily,
                            fontSize: 12,
                            color: theme.warningFg,
                          })
                          .children(c),
                      ),
                  ),
                );
            }),
          ),
        h.view.style({ alignItems: 'flex-end' }).children(
          Pressable(h, { onPress: Message.Drafted() })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', 'Draft invite')
            .style({ ...chrome.button.view, ...chrome.h9.view, ...chrome.primary.view })
            .children(h.text.style(chrome.primary.text).children('Draft invite')),
        ),
      );
    };

    const bodyContent = () => {
      if (working) {
        return h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: 14,
            color: theme.fgMuted,
            textAlign: 'center',
            paddingVertical: sp * 6,
          })
          .children(
            parsed !== null && parsed.days.length === 1
              ? 'Looking across the day...'
              : 'Looking across the week...',
          );
      }
      if (model.invite !== 'none' && picked !== undefined && parsed !== null) {
        return nativeInviteCard(h, theme, {
          s: picked,
          p: parsed,
          sent: model.invite === 'sent',
          title: model.title,
          copied: model.copied,
        });
      }
      return results();
    };

    return h.view
      .key('smart-scheduler')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 4,
            gap: sp * 3,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.text
              .prop('accessibilityRole', 'header')
              .style(chrome.title.text)
              .children('Find a time'),
            h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 }).children(
              Input(h, {})
                .prop('accessibilityLabel', 'Describe the meeting')
                .prop('placeholder', PLACEHOLDER)
                .prop('value', model.text)
                .style({ flex: 1, backgroundColor: theme.bg })
                .on('input', ({ value }) => Message.Edited({ value })),
              (working ? h.view : Pressable(h, { onPress: Message.Submitted() }))
                .prop('accessible', true)
                .prop('accessibilityRole', 'button')
                .prop('accessibilityLabel', 'Find times')
                .prop('accessibilityState', { disabled: working })
                .style({
                  ...chrome.button.view,
                  ...chrome.h9.view,
                  ...chrome.primary.view,
                  ...(working && chrome.disabled.view),
                })
                .children(
                  Icon(h, { icon: Sparkles, size: 16, color: theme.onAccent }),
                  h.text.style(chrome.primary.text).children('Find times'),
                ),
            ),
            h.view
              .prop('accessibilityLiveRegion', 'polite')
              .style({
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: sp * 1.5,
              })
              .children(
                working &&
                  parsed !== null &&
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      color: theme.fgMuted,
                    })
                    .children(`Checking ${parsed.guests.length} calendars`),
                ...chips.slice(0, shown).map((c, i) =>
                  h.view
                    .key(`chip-${i}`)
                    .style({
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: sp,
                      borderRadius: nativeMetrics.radiusPill,
                      borderWidth: 1,
                      borderColor: theme.line,
                      paddingHorizontal: sp * 2,
                      paddingVertical: 2,
                    })
                    .children(
                      c.icon && Icon(h, { icon: Sparkles, size: 12, color: theme.accentText }),
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 12,
                          color: theme.fg,
                        })
                        .children(c.text),
                    ),
                ),
              ),
          ),
        h.view
          .style({ paddingHorizontal: sp * 5, paddingVertical: sp * 4 })
          .children(bodyContent()),
      );
  },
});

/**
 * Meeting finder: describe a meeting in one sentence, compare three ranked
 * times against everyone's calendar, and send the invite.
 */
export function BlockSmartScheduler<M>(h: ThemedH<M>, options: BlockSmartSchedulerOptions = {}) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: options.className === undefined ? {} : { className: options.className },
  });
}
