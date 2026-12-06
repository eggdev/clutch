import {
  defaultComparisonFeatures,
  defaultComparisonPlans,
} from '@repo/design-system/ui/comparison-table-options';
import type { ComparisonTableOptions } from '@repo/design-system/ui/comparison-table-options';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

/** A feature grid: a header of tiers, then a yes or no mark per feature and tier. */
export const ComparisonTable = <M>(h: ThemedH<M>, options: ComparisonTableOptions = {}) => {
  const { theme } = h.reads;
  const tiers = options.tiers ?? options.plans ?? defaultComparisonPlans;
  const features = options.features ?? defaultComparisonFeatures;
  const cell = { flex: 1, padding: 10 };
  return h.view
    .style({
      borderWidth: 1,
      borderColor: theme.line,
      borderRadius: 12,
      overflow: 'hidden',
      backgroundColor: theme.surface,
    })
    .children(
      h.view.style({ flexDirection: 'row', backgroundColor: theme.press }).children(
        h.text.style({ ...cell, color: theme.fgMuted }).children('Feature'),
        tiers.map((tier) =>
          h.text
            .key(tier)
            .style({ ...cell, color: theme.fgMuted })
            .children(tier),
        ),
      ),
      features.map((feature) =>
        h.view
          .key(feature.label)
          .style({ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: theme.line })
          .children(
            h.text.style({ ...cell, color: theme.fg }).children(feature.label),
            tiers.map((tier, index) => {
              const yes = feature.values[index] ?? false;
              return h.text
                .key(tier)
                .prop('accessibilityLabel', yes ? 'Yes' : 'No')
                .style({ ...cell, color: yes ? theme.successFg : theme.fgMuted })
                .children(yes ? '✓' : '×');
            }),
          ),
      ),
    );
};
