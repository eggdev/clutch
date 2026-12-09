import type { IconShape } from '@repo/design-system/ui/options';

export type StatCardChange = {
  readonly value: string | number;
  readonly trend: 'up' | 'down' | 'neutral';
};

/** The words a screen reader hears for a trend, so it is not told by color alone. */
export type StatCardLabels = {
  readonly up: string;
  readonly down: string;
  readonly neutral: string;
  readonly loading: string;
  /** Shown in place of the value when it could not load. */
  readonly error: string;
};

export const statCardLabels: StatCardLabels = {
  up: 'Up',
  down: 'Down',
  neutral: 'No change',
  loading: 'Loading',
  error: 'Could not load',
};

export type StatCardOptions = {
  readonly label: string;
  /** A number prints in `locale`; a string prints as given. */
  readonly value: string | number;
  readonly change?: StatCardChange | undefined;
  readonly icon?: ReadonlyArray<IconShape> | undefined;
  readonly description?: string | undefined;
  /** `loading` draws a placeholder for the value, so the card keeps its size; `error` says the value could not load, never a stale or zero value. */
  readonly status?: 'ready' | 'loading' | 'error' | undefined;
  /** A BCP 47 tag for numbers, such as `"de-DE"`. Default: the runtime's locale. */
  readonly locale?: string | undefined;
  readonly labels?: Partial<StatCardLabels> | undefined;
  readonly className?: string | undefined;
};

/** A value as the card prints it. */
export const statCardValue = (value: string | number, locale: string | undefined) =>
  typeof value === 'number' ? new Intl.NumberFormat(locale).format(value) : value;
