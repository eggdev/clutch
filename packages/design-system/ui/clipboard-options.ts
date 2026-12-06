export type CopyButtonOptions<M = never> = {
  readonly key?: string;
  readonly value: string;
  readonly timeout?: number;
  readonly disabled?: boolean;
  readonly label?: string;
  readonly className?: string;
  /**
   * `inline` sits in the right edge of a field, without border or fill. `plain` is a small square
   * with no border that fills on hover. Native always draws its own control.
   */
  readonly variant?: 'bordered' | 'inline' | 'plain';
  readonly onClick?: () => M | undefined;
  readonly attrs?: Readonly<Record<string, string>>;
  readonly writeText?: (value: string) => Promise<unknown>;
};
export type InputCopyOptions = {
  readonly key: string;
  readonly writeText?: (value: string) => Promise<unknown>;
  readonly value: string;
  readonly label?: string;
  readonly id?: string;
  readonly copiedTimeoutMs?: number;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly attrs?: Readonly<Record<string, string>>;
};
