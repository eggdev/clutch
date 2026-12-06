import {
  defaultComparisonFeatures,
  defaultComparisonPlans,
} from '@repo/design-system/ui/comparison-table-options';
import type { ComparisonTableOptions } from '@repo/design-system/ui/comparison-table-options';
import { comparisonTable as s } from '@repo/design-system/ui/styles/comparison-table';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

const cls = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className ?? '';

/** A feature grid: a header of tiers, then a yes or no mark per feature and tier. */
export const ComparisonTable = <M>(h: Html.H<M>, options: ComparisonTableOptions = {}) => {
  const tiers = options.tiers ?? options.plans ?? defaultComparisonPlans;
  const features = options.features ?? defaultComparisonFeatures;
  return h.div.class(cls(s.root), options.className).children(
    h.div.class(cls(s.row, s.head)).children(
      h.div.class(cls(s.cell)).children('Feature'),
      tiers.map((tier) => h.div.key(tier).class(cls(s.cell)).children(tier)),
    ),
    features.map((feature) =>
      h.div
        .key(feature.label)
        .class(cls(s.row))
        .children(
          h.div.class(cls(s.cell, s.label)).children(feature.label),
          tiers.map((tier, index) => {
            const yes = feature.values[index] ?? false;
            return h.div
              .key(tier)
              .class(cls(s.cell, yes ? s.yes : s.no))
              .attr('aria-label', yes ? 'Yes' : 'No')
              .children(yes ? '✓' : '×');
          }),
        ),
    ),
  );
};
