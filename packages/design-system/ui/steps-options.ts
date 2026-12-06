export type Step = {
  readonly title: string;
  readonly description?: string | undefined;
};

export type StepsOptions = {
  readonly steps: ReadonlyArray<Step>;
  readonly currentStep: number;
  readonly orientation?: 'horizontal' | 'vertical' | undefined;
  readonly className?: string | undefined;
};

export function stepState(index: number, current: number) {
  if (index < current) {
    return 'completed';
  }
  return index === current ? 'current' : 'inactive';
}
