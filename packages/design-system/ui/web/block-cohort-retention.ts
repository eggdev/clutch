import {
  COHORT_SEGMENT_OPTIONS,
  COHORT_VIEW_OPTIONS,
  fmtInt,
  fmtPct,
} from '@repo/design-system/ui/block-cohort-retention-data';
import type { BlockCohortRetentionOptions } from '@repo/design-system/ui/block-cohort-retention-options';
import {
  BlockCohortRetentionMessage as Message,
  blockCohortRetentionSpec,
  blockCohortRetentionState,
  blockCohortRetentionView,
} from '@repo/design-system/ui/block-cohort-retention-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { BlockRangePicker } from '@repo/design-system/ui/web/block-range-picker';
import {
  renderCohortCurves,
  renderCohortHeatmap,
} from '@repo/design-system/ui/web/internal/block-cohort-retention-parts';
import { blockCohortRetentionWeb as web } from '@repo/design-system/ui/web/internal/block-cohort-retention.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockCohortRetentionSpec).make({
  ...blockCohortRetentionState,
  view: (h, model) => {
    const { seg, stats, headline, curveFocused, heatFocused, summaryFor } =
      blockCohortRetentionView(model);

    const stat = (id: string, label: string, value: string, sub: string, last = false) =>
      h.div
        .key(id)
        .class(css(web.statCell, !last && web.statRule))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span
            .class(css(web.statValue))
            .children(RollingNumber(h, { key: `cohort-${id}`, text: value })),
          h.span.class(css(web.statSub)).children(sub),
        );

    return h.section
      .attr('aria-labelledby', 'cohort-retention-title')
      .class(css(blockChrome.card))
      .children(
        h.div.class(css(blockChrome.header)).children(
          h.div
            .class(css(blockChrome.headerLead))
            .children(
              h.h2
                .attr('id', 'cohort-retention-title')
                .class(css(blockChrome.title))
                .children('Clinic retention'),
              h.p.class(css(blockChrome.subtitle)).children('Signups, Feb to Oct 2026'),
            ),
          h.div.class(css(web.pickers)).children(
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
        h.div
          .class(css(web.statsGrid))
          .children(
            ...stats.map((s, i) =>
              stat(
                `after-${s.m}`,
                `After ${s.m} month${s.m === 1 ? '' : 's'}`,
                fmtPct(s.pct, 1),
                `${fmtInt(s.kept)} of ${fmtInt(s.size)}`,
                i === stats.length - 1,
              ),
            ),
          ),
        model.view === 'curves'
          ? renderCohortCurves(h, {
              seg,
              headline,
              cohort: model.cohort,
              month: model.month,
              curveFocused,
              summaryFor,
            })
          : renderCohortHeatmap(h, {
              seg,
              headline,
              heatCohort: model.heatCohort,
              heatMonth: model.heatMonth,
              heatFocused,
              summaryFor,
            }),
      );
  },
});

export function BlockCohortRetention<M>(h: Html.H<M>, options: BlockCohortRetentionOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
