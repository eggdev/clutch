import {
  COHORT_BLUE,
  COHORT_MONTHS,
  COHORT_SHADES,
  COHORTS,
  curveXOf,
  curveYOf,
  fmtPct,
  pctOf,
  roundedPct,
  shadeOf,
} from '@repo/design-system/ui/block-cohort-retention-data';
import type { CohortSegment } from '@repo/design-system/ui/block-cohort-retention-data';
import { BlockCohortRetentionMessage as Message } from '@repo/design-system/ui/block-cohort-retention-state';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  cohortCurveHover,
  cohortGridKeys,
} from '@repo/design-system/ui/web/internal/block-cohort-retention-mount';
import { blockCohortRetentionWeb as web } from '@repo/design-system/ui/web/internal/block-cohort-retention.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

type H = Html.H<typeof Message.Type>;

function renderCohortTooltip(
  h: H,
  summary: {
    readonly title: string;
    readonly month: string;
    readonly pctText: string;
    readonly clinicsText: string;
  },
) {
  return h.div.children(
    h.p.class(css(web.tipTitle)).children(summary.title),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children('Month'),
        h.span.class(css(web.tipVal)).children(summary.month),
      ),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children('Still booking'),
        h.span.class(css(web.tipVal)).style({ color: COHORT_BLUE }).children(summary.pctText),
      ),
    h.div
      .class(css(web.tipRow))
      .children(
        h.span.class(css(web.tipLabel)).children('Clinics'),
        h.span.class(css(web.tipVal)).children(summary.clinicsText),
      ),
  );
}

export function renderCohortHeatmap(
  h: H,
  args: {
    readonly seg: CohortSegment;
    readonly headline: string;
    readonly heatCohort: number;
    readonly heatMonth: number;
    readonly heatFocused: boolean;
    readonly summaryFor: (
      cohort: number,
      month: number,
    ) => {
      readonly title: string;
      readonly month: string;
      readonly pctText: string;
      readonly clinicsText: string;
    };
  },
) {
  const { seg, headline, heatCohort, heatMonth, heatFocused, summaryFor } = args;
  return h.div
    .key('heatmap')
    .class(css(web.panel))
    .children(
      h.p.class(css(web.headline)).attr('aria-live', 'polite').children(headline),
      h.div
        .class(css(web.gridWrap))
        .attrs({
          role: 'grid',
          'aria-label': `${seg.label} clinics still booking, by signup month and months since signup`,
        })
        .onMount(cohortGridKeys({ segment: seg.id }))
        .children(
          h.div
            .key('head')
            .attr('role', 'row')
            .class(css(web.gridHeadRow))
            .children(
              h.span.key('signed').attr('role', 'columnheader').children('Signed up'),
              h.span
                .key('clinics')
                .attr('role', 'columnheader')
                .class(css(web.colRight))
                .children('Clinics'),
              h.span.key('gap').attr('aria-hidden', 'true'),
              ...Array.from({ length: COHORT_MONTHS }, (_, m) =>
                h.span
                  .key(`m${m}`)
                  .attr('role', 'columnheader')
                  .class(css(web.colCenter))
                  .children(String(m)),
              ),
            ),
          ...COHORTS.map((cohort, r) =>
            h.div
              .key(cohort)
              .attr('role', 'row')
              .class(css(web.gridRow))
              .children(
                h.span
                  .key('name')
                  .attr('role', 'rowheader')
                  .class(css(web.rowName))
                  .children(cohort),
                h.span
                  .key('size')
                  .attr('role', 'gridcell')
                  .class(css(web.rowSize))
                  .children(String(seg.size[r] ?? 0)),
                h.span.key('gap').attr('aria-hidden', 'true'),
                ...Array.from({ length: COHORT_MONTHS }, (_, m) => {
                  const keptVal = seg.kept[r]?.[m];
                  if (keptVal === undefined) {
                    return h.span
                      .key(`m${m}`)
                      .attr('role', 'gridcell')
                      .children(
                        h.span.class(css(blockChromeWeb.srOnly)).children('Not reached yet'),
                      );
                  }
                  const pct = pctOf(seg, r, m);
                  const active = heatFocused && heatCohort === r && heatMonth === m;
                  return h.div
                    .key(`m${m}`)
                    .attr('role', 'gridcell')
                    .class(css(web.cellWrap))
                    .children(
                      h.button
                        .key('cell')
                        .attrs({
                          type: 'button',
                          'data-r': String(r),
                          'data-c': String(m),
                          tabindex: r === 0 && m === 0 ? '0' : '-1',
                          'aria-label': `${cohort} signups, month ${m}: ${fmtPct(pct, 1)} still booking, ${keptVal} of ${seg.size[r] ?? 0} clinics`,
                        })
                        .class(css(web.cellBtn))
                        .style({ background: shadeOf(pct) })
                        .on('pointerenter', Message.CellFocused({ cohort: r, month: m }))
                        .on('focus', Message.CellFocused({ cohort: r, month: m }))
                        .on('pointerleave', Message.CellFocused({ cohort: -1, month: -1 }))
                        .on('blur', Message.CellFocused({ cohort: -1, month: -1 }))
                        .children(roundedPct(pct)),
                      active
                        ? h.div
                            .key('tip')
                            .attr('role', 'tooltip')
                            .class(css(web.tipBox, m >= 5 ? web.tipLeft : web.tipRight))
                            .children(renderCohortTooltip(h, summaryFor(r, m)))
                        : null,
                    );
                }),
              ),
          ),
        ),
      h.div
        .class(css(web.legend))
        .attr('aria-hidden', 'true')
        .children(
          ...COHORT_SHADES.map((s) =>
            h.span
              .key(s.label)
              .class(css(web.legendItem))
              .children(
                h.span.key('sw').class(css(web.legendSwatch)).style({ background: s.color }),
                s.label,
              ),
          ),
        ),
    );
}

const movedCurveKey = ({ key }: { readonly key: string }) => {
  let msg: typeof Message.Type | undefined;
  if (key === 'ArrowRight') {
    msg = Message.CurveMoved({ dCohort: 0, dMonth: 1 });
  } else if (key === 'ArrowLeft') {
    msg = Message.CurveMoved({ dCohort: 0, dMonth: -1 });
  } else if (key === 'ArrowDown') {
    msg = Message.CurveMoved({ dCohort: 1, dMonth: 0 });
  } else if (key === 'ArrowUp') {
    msg = Message.CurveMoved({ dCohort: -1, dMonth: 0 });
  } else if (key === 'Escape') {
    msg = Message.CurveLeft();
  }
  return msg;
};

export function renderCohortCurves(
  h: H,
  args: {
    readonly seg: CohortSegment;
    readonly headline: string;
    readonly cohort: number;
    readonly month: number;
    readonly curveFocused: boolean;
    readonly summaryFor: (
      cohort: number,
      month: number,
    ) => {
      readonly title: string;
      readonly month: string;
      readonly pctText: string;
      readonly clinicsText: string;
    };
  },
) {
  const { seg, headline, cohort, month, curveFocused, summaryFor } = args;
  const fx = curveFocused ? curveXOf(month) : 0;
  const fy = curveFocused ? curveYOf(pctOf(seg, cohort, month)) : 0;
  const ticks = [100, 80, 60, 40, 20];

  return h.div
    .key('curves')
    .class(css(web.panel))
    .children(
      h.p.class(css(web.headline)).attr('aria-live', 'polite').children(headline),
      h.div.class(css(web.plotOuter)).children(
        h.div
          .key('plot')
          .class(css(web.plot))
          .attrs({
            role: 'application',
            tabindex: '0',
            'aria-label':
              'Retention curves, one per signup month. Arrow keys move between months and curves.',
          })
          .on('keydown', movedCurveKey, { preventDefault: true })
          .on('focus', Message.CurveMoved({ dCohort: 0, dMonth: 0 }))
          .on('blur', Message.CurveLeft())
          .onMount(cohortCurveHover({ segment: seg.id }))
          .children(
            ...ticks.map((t) =>
              h.div
                .key(`tick-${t}`)
                .attr('aria-hidden', 'true')
                .class(css(web.tickLine))
                .style({ top: `${curveYOf(t) * 100}%` }),
            ),
            h.svg
              .key('lines')
              .attrs({
                viewBox: '0 0 100 100',
                preserveAspectRatio: 'none',
                'aria-hidden': 'true',
                class: css(web.svgLines),
              })
              .children(
                ...seg.kept
                  .map((row, i) => ({ row, i }))
                  .toSorted((a, b) => Number(a.i === cohort) - Number(b.i === cohort))
                  .map(({ row, i }) => {
                    const baseOpacity = cohort >= 0 ? '0.4' : '0.75';
                    return h.path.key(COHORTS[i] ?? String(i)).attrs({
                      d: `M ${row.map((_, m) => `${curveXOf(m) * 100} ${curveYOf(pctOf(seg, i, m)) * 100}`).join(' L ')}`,
                      fill: 'none',
                      stroke: i === cohort ? COHORT_BLUE : 'var(--fg-muted)',
                      'stroke-opacity': i === cohort ? '1' : baseOpacity,
                      'stroke-width': i === cohort ? '2.25' : '1',
                      'stroke-linejoin': 'round',
                      'vector-effect': 'non-scaling-stroke',
                    });
                  }),
              ),
            ...ticks.map((t) =>
              h.span
                .key(`ylabel-${t}`)
                .attr('aria-hidden', 'true')
                .class(css(web.yLabel))
                .style({ top: `${curveYOf(t) * 100}%` })
                .children(`${t}%`),
            ),
            ...Array.from({ length: COHORT_MONTHS }, (_, m) =>
              h.span
                .key(`xlabel-${m}`)
                .attr('aria-hidden', 'true')
                .class(css(web.xLabel))
                .style({ left: `${curveXOf(m) * 100}%` })
                .children(String(m)),
            ),
            h.span
              .key('axis-caption')
              .attr('aria-hidden', 'true')
              .class(css(web.axisCaption))
              .children('Months since signup'),
            curveFocused
              ? h.div
                  .key('cross')
                  .attr('aria-hidden', 'true')
                  .class(css(web.crosshair))
                  .style({ left: `${fx * 100}%` })
              : null,
            curveFocused
              ? h.span
                  .key('dot')
                  .attr('aria-hidden', 'true')
                  .class(css(web.focusDot))
                  .style({ left: `${fx * 100}%`, top: `${fy * 100}%`, borderColor: COHORT_BLUE })
              : null,
            curveFocused
              ? h.div
                  .key('tip')
                  .attr('role', 'status')
                  .class(css(web.tipBox))
                  .style({
                    left: fx > 0.6 ? `calc(${fx * 100}% - 16px)` : `calc(${fx * 100}% + 16px)`,
                    top: `max(0px, calc(${fy * 100}% - 60px))`,
                    transform: fx > 0.6 ? 'translateX(-100%)' : undefined,
                  })
                  .children(renderCohortTooltip(h, summaryFor(cohort, month)))
              : null,
          ),
      ),
    );
}
