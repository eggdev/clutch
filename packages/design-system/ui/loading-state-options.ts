export type LoadingStateVariant = 'Drive' | 'Dots' | 'Orbit';

export type LoadingStateOptions = {
  readonly label?: string | undefined;
  readonly variant?: LoadingStateVariant | undefined;
  /** When false, hides the elapsed counter. Default true. */
  readonly showElapsed?: boolean | undefined;
  readonly className?: string | undefined;
  /** Tells two loaders in one view apart. */
  readonly key?: string | undefined;
};
