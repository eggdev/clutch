export type ComparisonFeature = { readonly label: string; readonly values: ReadonlyArray<boolean> };

export type ComparisonTableOptions = {
  readonly plans?: ReadonlyArray<string>;
  readonly features?: ReadonlyArray<ComparisonFeature>;
  readonly tiers?: ReadonlyArray<string>;
  readonly className?: string;
};

export const defaultComparisonPlans = ['Personal', 'Enterprise'];

export const defaultComparisonFeatures: ReadonlyArray<ComparisonFeature> = [
  { label: 'Unlimited projects', values: [true, true] },
  { label: 'All components', values: [true, true] },
  { label: 'Team-wide usage', values: [false, true] },
  { label: 'Priority support', values: [false, true] },
];
