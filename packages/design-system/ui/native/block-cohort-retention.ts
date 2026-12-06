import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  COHORT_BLUE,
  COHORT_MONTHS,
  COHORT_SEGMENT_OPTIONS,
  COHORT_SHADES,
  COHORT_VIEW_OPTIONS,
  COHORTS,
  curveXOf,
  curveYOf,
  fmtInt,
  fmtPct,
  pctOf,
  roundedPct,
  shadeOf,
} from '@repo/design-system/ui/block-cohort-retention-data';
import type { BlockCohortRetentionOptions } from '@repo/design-system/ui/block-cohort-retention-options';
import {
  BlockCohortRetentionMessage as Message,
  blockCohortRetentionSpec,
  blockCohortRetentionState,
  blockCohortRetentionView,
} from '@repo/design-system/ui/block-cohort-retention-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { BlockRangePicker } from '@repo/design-system/ui/native/block-range-picker';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  chartPath,
  chartSurface,
  chartText,
} from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

const CURVE_W = 320;
const CURVE_H = 200;
const PAD_L = 36;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 24;

const Control = Native.component({ ...blockCohortRetentionSpec, reads: nativeThemeReads }).make({
  ...blockCohortRetentionState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const { seg, stats, headline, curveFocused, heatFocused, summaryFor } =
      blockCohortRetentionView(model);
    const blue = nativeColor(COHORT_BLUE);

    const muted12 = {
      fontFamily: nativeMetrics.fontFamily,
      fontSize: 12,
      lineHeight: 16,
      color: theme.fgMuted,
    };

    const renderSummaryBar = (cohort: number, month: number, label: string) => {
      const s = summaryFor(cohort, month);
      return h.view
        .prop('role', 'status')
        .style({
          marginHorizontal: 16,
          marginBottom: 12,
          padding: 12,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor: theme.surfaceRaised,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 12,
        })
        .children(
          h.view.style({ gap: 2 }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: 13,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(`${s.title} · ${label} ${s.month}`),
            h.text.style(muted12).children(`${s.clinicsText} clinics`),
          ),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: 16,
              fontWeight: '600',
              fontVariant: ['tabular-nums'],
              color: blue,
            })
            .children(s.pctText),
        );
    };

    const heat = () =>
      h.view
        .key('heatmap')
        .style({ gap: 12, paddingBottom: 16 })
        .children(
          h.text.style({ ...muted12, paddingHorizontal: 20, fontSize: 13 }).children(headline),
          heatFocused ? renderSummaryBar(model.heatCohort, model.heatMonth, 'Month') : null,
          h.scroll
            .horizontal()
            .style({ paddingHorizontal: 16 })
            .children(
              h.view.style({ gap: 4 }).children(
                h.view
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 24 })
                  .children(
                    h.text
                      .style({ ...muted12, width: 72, fontWeight: '500' })
                      .children('Signed up'),
                    h.text.style({ ...muted12, width: 44, textAlign: 'right' }).children('Clinics'),
                    ...Array.from({ length: COHORT_MONTHS }, (_, m) =>
                      h.text
                        .key(`hm-${m}`)
                        .style({ ...muted12, width: 46, textAlign: 'center' })
                        .children(String(m)),
                    ),
                  ),
                ...COHORTS.map((cohort, r) =>
                  h.view
                    .key(cohort)
                    .style({ flexDirection: 'row', alignItems: 'center', gap: 4, height: 32 })
                    .children(
                      h.text
                        .style({
                          fontFamily: nativeMetrics.fontFamily,
                          fontSize: 12,
                          fontWeight: '500',
                          color: theme.fg,
                          width: 72,
                        })
                        .children(cohort),
                      h.text
                        .style({
                          ...muted12,
                          width: 44,
                          textAlign: 'right',
                          fontVariant: ['tabular-nums'],
                        })
                        .children(String(seg.size[r] ?? 0)),
                      ...Array.from({ length: COHORT_MONTHS }, (_, m) => {
                        const keptVal = seg.kept[r]?.[m];
                        if (keptVal === undefined) {
                          return h.view.key(`empty-${m}`).style({ width: 46, height: 28 });
                        }
                        const pct = pctOf(seg, r, m);
                        const active =
                          heatFocused && model.heatCohort === r && model.heatMonth === m;
                        return Pressable(h, {
                          onPress: Message.CellFocused({ cohort: r, month: m }),
                          element: h.view
                            .key(`c-${r}-${m}`)
                            .prop('accessible', true)
                            .prop('accessibilityRole', 'button')
                            .prop(
                              'accessibilityLabel',
                              `${cohort} signups, month ${m}: ${fmtPct(pct, 1)} still booking`,
                            )
                            .style({
                              width: 46,
                              height: 28,
                              borderRadius: 6,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: shadeOf(pct),
                              borderWidth: active ? 2 : 0,
                              borderColor: theme.fg,
                            }),
                        }).children(
                          h.text
                            .style({
                              fontFamily: nativeMetrics.fontFamily,
                              fontSize: 11,
                              fontVariant: ['tabular-nums'],
                              color: '#f8fafc',
                            })
                            .children(roundedPct(pct)),
                        );
                      }),
                    ),
                ),
              ),
            ),
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: 20 })
            .children(
              ...COHORT_SHADES.map((s) =>
                h.view
                  .key(s.label)
                  .style({ flexDirection: 'row', alignItems: 'center', gap: 6 })
                  .children(
                    h.view.style({
                      width: 12,
                      height: 12,
                      borderRadius: 3,
                      backgroundColor: s.color,
                    }),
                    h.text.style(muted12).children(s.label),
                  ),
              ),
            ),
        );

    const curves = () => {
      const plotW = CURVE_W - PAD_L - PAD_R;
      const plotH = CURVE_H - PAD_T - PAD_B;
      const px = (m: number) => PAD_L + curveXOf(m) * plotW;
      const py = (pct: number) => PAD_T + curveYOf(pct) * plotH;
      const ticks = [100, 80, 60, 40, 20];
      return h.view
        .key('curves')
        .style({ gap: 12, paddingBottom: 16 })
        .children(
          h.text.style({ ...muted12, paddingHorizontal: 20, fontSize: 13 }).children(headline),
          curveFocused ? renderSummaryBar(model.cohort, model.month, 'Month') : null,
          h.view.style({ paddingHorizontal: 16, alignItems: 'center' }).children(
            chartSurface
              .prop('vbWidth', CURVE_W)
              .prop('vbHeight', CURVE_H)
              .prop('bbWidth', CURVE_W)
              .prop('bbHeight', CURVE_H)
              .style({ width: CURVE_W, height: CURVE_H })
              .children(
                ...ticks.map((t) =>
                  chartPath
                    .key(`grid-${t}`)
                    .prop('d', `M ${PAD_L} ${py(t)} L ${CURVE_W - PAD_R} ${py(t)}`)
                    .prop('stroke', theme.line)
                    .prop('strokeWidth', 1)
                    .prop('fill', 'none'),
                ),
                ...ticks.map((t) =>
                  chartText(PAD_L - 6, py(t) + 3, `${t}%`, theme.fgMuted, 'end', 10),
                ),
                ...Array.from({ length: COHORT_MONTHS }, (_, m) =>
                  chartText(px(m), CURVE_H - 6, String(m), theme.fgMuted, 'middle', 10),
                ),
                ...seg.kept.map((row, i) =>
                  chartPath
                    .key(COHORTS[i] ?? String(i))
                    .prop(
                      'd',
                      `M ${row.map((_, m) => `${px(m)} ${py(pctOf(seg, i, m))}`).join(' L ')}`,
                    )
                    .prop('fill', 'none')
                    .prop('stroke', i === model.cohort ? blue : theme.fgMuted)
                    .prop('strokeWidth', i === model.cohort ? 2.5 : 1.2)
                    .prop(
                      'strokeOpacity',
                      (() => {
                        if (i === model.cohort) {
                          return 1;
                        }
                        return model.cohort >= 0 ? 0.35 : 0.75;
                      })(),
                    ),
                ),
              ),
          ),
          h.scroll
            .horizontal()
            .style({ paddingHorizontal: 16 })
            .children(
              h.view.style({ flexDirection: 'row', gap: 6 }).children(
                ...COHORTS.map((cohort, i) => {
                  const selected = model.cohort === i;
                  const month = Math.min(3, (seg.kept[i]?.length ?? 1) - 1);
                  return Pressable(h, {
                    onPress: Message.CurveFocus({ cohort: i, month }),
                    element: h.view
                      .key(`pick-${cohort}`)
                      .prop('accessible', true)
                      .prop('accessibilityRole', 'button')
                      .prop('accessibilityLabel', `Inspect ${cohort}`)
                      .style({
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 999,
                        borderWidth: 1,
                        borderColor: selected ? blue : theme.line,
                        backgroundColor: selected ? theme.hover : theme.surface,
                      }),
                  }).children(
                    h.text
                      .style({
                        fontFamily: nativeMetrics.fontFamily,
                        fontSize: 12,
                        color: selected ? theme.fg : theme.fgMuted,
                      })
                      .children(cohort),
                  );
                }),
              ),
            ),
        );
    };

    return h.view
      .key('cohort-retention')
      .prop('accessibilityLabel', 'Clinic retention')
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            paddingHorizontal: 20,
            paddingVertical: 16,
            gap: 12,
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            h.view
              .style({ gap: 2 })
              .children(
                h.text
                  .prop('accessibilityRole', 'header')
                  .style(chrome.title.text)
                  .children('Clinic retention'),
                h.text.style(chrome.subtitle.text).children('Signups, Feb to Oct 2026'),
              ),
            h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }).children(
              BlockRangePicker(h, {
                key: 'cohort-retention-segment',
                label: 'Clinics',
                options: COHORT_SEGMENT_OPTIONS,
                value: model.segment,
                onChange: (id) => Message.PickedSegment({ id }),
              }),
              BlockRangePicker(h, {
                key: 'cohort-retention-view',
                label: 'View',
                options: COHORT_VIEW_OPTIONS,
                value: model.view,
                onChange: (id) => Message.PickedView({ id }),
              }),
            ),
          ),
        h.view
          .style({
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderColor: theme.line,
          })
          .children(
            ...stats.map((s, i) =>
              h.view
                .key(`after-${s.m}`)
                .style({
                  flex: 1,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRightWidth: i === stats.length - 1 ? 0 : 1,
                  borderColor: theme.line,
                })
                .children(
                  h.text.style(muted12).children(`After ${s.m} month${s.m === 1 ? '' : 's'}`),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: 22,
                      lineHeight: 28,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(
                      RollingNumber(h, { key: `cohort-after-${s.m}`, text: fmtPct(s.pct, 1) }),
                    ),
                  h.text.style(muted12).children(`${fmtInt(s.kept)} of ${fmtInt(s.size)}`),
                ),
            ),
          ),
        model.view === 'curves' ? curves() : heat(),
      );
  },
});

export function BlockCohortRetention<M>(h: ThemedH<M>, options: BlockCohortRetentionOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
