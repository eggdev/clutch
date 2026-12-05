import type { IconShape } from '@repo/design-system/ui/options';

export type StatCardChange = {
  readonly value: string | number;
  readonly trend: 'up' | 'down' | 'neutral';
};

export type StatCardOptions = {
  readonly label: string;
  readonly value: string | number;
  readonly change?: StatCardChange | undefined;
  readonly icon?: ReadonlyArray<IconShape> | undefined;
  readonly description?: string | undefined;
  readonly className?: string | undefined;
};
