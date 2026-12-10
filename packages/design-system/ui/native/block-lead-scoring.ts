import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { hueColors, withAlpha } from '@repo/design-system/ui/block-colors';
import {
  LEADS,
  LEAD_PARTS,
  LEAD_STRONG,
  leadAgeLabel,
  leadOverall,
  leadRingTone,
} from '@repo/design-system/ui/block-lead-scoring-data';
import type { Lead } from '@repo/design-system/ui/block-lead-scoring-data';
import type { BlockLeadScoringOptions } from '@repo/design-system/ui/block-lead-scoring-options';
import {
  BlockLeadScoringMessage as Message,
  blockLeadScoringSpec,
  blockLeadScoringState,
} from '@repo/design-system/ui/block-lead-scoring-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronDown, ChevronUp, RotateCw, Share2 } from 'lucide';

const Control = Native.component({ ...blockLeadScoringSpec, reads: nativeThemeReads }).make({
  ...blockLeadScoringState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const rescoring = model.mode === 'rescoring';
    const scores = model.parts.map(leadOverall);
    const strong = scores.filter((s) => s >= LEAD_STRONG).length;
    const subtitle = rescoring
      ? `Rescoring ${LEADS.length} leads`
      : `${LEADS.length} new this week, ${strong} strong fits`;

    const ringStroke = {
      good: theme.successFill,
      mid: theme.infoFg,
      low: theme.warningFill,
    } as const;

    const sortTab = (by: 'score' | 'newest', label: string) => {
      const active = model.sort === by;
      return Pressable(h, {
        onPress: Message.Sort({ by }),
        props: { pressedStyle: { opacity: 0.8 } },
      })
        .key(`sort-${by}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', `Sort by ${label}`)
        .prop('accessibilityState', { selected: active })
        .style({
          height: 32,
          paddingHorizontal: 14,
          borderRadius: 999,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: active ? theme.press : 'transparent',
        })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 13,
              fontWeight: active ? '600' : '400',
              color: active ? theme.fg : theme.fgMuted,
            })
            .children(label),
        );
    };

    const scoreBadge = (score: number, key: string) => {
      const radius = 15;
      const stroke = ringStroke[leadRingTone(score)];
      return h.view
        .key(`ring-${key}`)
        .style({
          width: 36,
          height: 36,
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
        })
        .children(
          chartSurface
            .style({ position: 'absolute', width: 36, height: 36 })
            .prop('vbWidth', 36)
            .prop('vbHeight', 36)
            .prop('bbWidth', 36)
            .prop('bbHeight', 36)
            .children(
              chartPath
                .prop(
                  'd',
                  `M ${18 - radius},18 a ${radius},${radius} 0 1,0 ${2 * radius},0 a ${radius},${radius} 0 1,0 ${-2 * radius},0`,
                )
                .prop('fill', 'none')
                .prop('stroke', stroke)
                .prop('strokeWidth', 3),
            ),
          RollingNumber(h, { key: `score-${key}`, text: String(score) }),
        );
    };

    const detail = (lead: Lead, i: number) => {
      const parts = model.parts[i] ?? [];
      const sent = model.sent.includes(lead.id);
      const sending = model.sending === lead.id;
      return h.view
        .key(`detail-${lead.id}`)
        .prop('role', 'region')
        .style({ paddingLeft: 52, paddingRight: 16, paddingBottom: 16, gap: 12 })
        .children(
          h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }).children(
            ...lead.tags.map((t) =>
              h.view
                .key(t)
                .style({
                  borderRadius: 999,
                  borderWidth: 1,
                  borderStyle: 'solid',
                  borderColor: theme.line,
                  paddingHorizontal: 10,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({ fontFamily: nativeMetrics.fontFamily, fontSize: 12, color: theme.fg })
                    .children(t),
                ),
            ),
          ),
          h.view.style({ gap: 8 }).children(
            ...LEAD_PARTS.map((p, j) => {
              const val = parts[j] ?? 0;
              return h.view
                .key(p.label)
                .style({ gap: 4 })
                .children(
                  h.view.style({ flexDirection: 'row', justifyContent: 'space-between' }).children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: theme.fgMuted,
                      })
                      .children(p.label),
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        fontWeight: '600',
                        color: theme.fg,
                      })
                      .children(String(val)),
                  ),
                  h.view
                    .style({
                      height: 4,
                      borderRadius: 999,
                      backgroundColor: theme.press,
                      overflow: 'hidden',
                    })
                    .children(
                      h.view.style({
                        height: 4,
                        width: `${val}%`,
                        borderRadius: 999,
                        backgroundColor: nativeColor(p.color),
                      }),
                    ),
                );
            }),
          ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 10 }).children(
            Pressable(h, {
              onPress: Message.Send({ id: lead.id }),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key(`send-${lead.id}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop(
                'accessibilityLabel',
                sent ? `${lead.name} was sent to Pipeway` : `Send ${lead.name} to Pipeway`,
              )
              .style({
                ...chrome.button.view,
                ...chrome.h8.view,
                ...chrome.primary.view,
                ...(sent || sending ? { opacity: 0.6 } : {}),
              })
              .children(
                Icon(h, {
                  icon: sent ? Check : Share2,
                  size: 14,
                  color: theme.onAccent,
                }),
                h.text
                  .style({ ...chrome.button.text, ...chrome.primary.text })
                  .children(sent ? 'Sent to Pipeway' : 'Send to Pipeway'),
              ),
            sent
              ? h.text
                  .prop('role', 'status')
                  .style({ fontSize: 12, color: theme.fgMuted })
                  .children('Deal created in the New leads stage')
              : null,
          ),
        );
    };

    const row = (i: number, idx: number) => {
      const lead = LEADS[i];
      if (lead === undefined) {
        return null;
      }
      const isOpen = model.open === lead.id;
      const hue = hueColors[lead.hue];
      const isLast = idx === model.order.length - 1;
      return h.view
        .key(`lead-${lead.id}`)
        .style({
          borderBottomWidth: isLast ? 0 : 1,
          borderStyle: 'solid',
          borderColor: theme.line,
        })
        .children(
          Pressable(h, {
            onPress: Message.Toggled({ id: lead.id }),
            props: { pressedStyle: { opacity: 0.8 } },
          })
            .prop('accessible', true)
            .prop('accessibilityRole', 'button')
            .prop('accessibilityLabel', `${lead.name}, ${lead.role}, score ${scores[i] ?? 0}`)
            .prop('accessibilityState', { expanded: isOpen })
            .style({
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: 10,
              paddingHorizontal: 16,
              paddingVertical: 12,
            })
            .children(
              h.view
                .style({
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: nativeColor(withAlpha(hue.fill, 0.18)),
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 12,
                      fontWeight: '600',
                      color: nativeColor(hue.ink),
                    })
                    .children(lead.initials),
                ),
              h.view.style({ flex: 1, minWidth: 0, gap: 2 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 14,
                    fontWeight: '600',
                    color: theme.fg,
                  })
                  .children(lead.name),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 12,
                    color: theme.fgMuted,
                  })
                  .children(lead.role),
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: 13,
                    color: theme.fgMuted,
                  })
                  .children(lead.why),
              ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: 12,
                  color: theme.fgMuted,
                  marginTop: 8,
                })
                .children(leadAgeLabel(lead.age)),
              scoreBadge(scores[i] ?? 0, lead.id),
              Icon(h, {
                icon: isOpen ? ChevronUp : ChevronDown,
                size: 16,
                color: theme.fgMuted,
              }),
            ),
          isOpen ? detail(lead, i) : null,
        );
    };

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          flexDirection: 'column',
          alignItems: 'flex-start',
          gap: 10,
        })
        .children(
          h.view
            .style({ gap: 2 })
            .children(
              h.text
                .prop('accessibilityRole', 'header')
                .style(chrome.title.text)
                .children('Inbound leads'),
              h.text.prop('role', 'status').style(chrome.subtitle.text).children(subtitle),
            ),
          h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
            sortTab('score', 'Score'),
            sortTab('newest', 'Newest'),
            Pressable(h, {
              onPress: rescoring ? Message.Stopped() : Message.Rescore(),
              props: { pressedStyle: { opacity: 0.85 } },
            })
              .key('rescore')
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', rescoring ? 'Stop rescoring' : 'Rescore the leads')
              .style({
                ...chrome.button.view,
                ...chrome.h8.view,
                ...chrome.outline.view,
                marginLeft: 4,
              })
              .children(
                Icon(h, { icon: RotateCw, size: 14, color: theme.fg }),
                h.text
                  .style({ ...chrome.button.text, ...chrome.outline.text })
                  .children(rescoring ? 'Rescoring' : 'Rescore'),
              ),
          ),
        ),
      h.view.children(...model.order.map(row)),
    );
  },
});

export function BlockLeadScoring<M>(h: ThemedH<M>, options: BlockLeadScoringOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
