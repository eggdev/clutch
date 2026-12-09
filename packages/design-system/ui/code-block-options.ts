export type CodeBlockOptions<M = never> = {
  readonly key?: string;
  readonly code: string;
  readonly language?: string;
  readonly filename?: string;
  readonly showLineNumbers?: boolean;
  /** The copy button's name. Default "Copy". */
  readonly copyLabel?: string;
  /** The listing's accessible name when it has no filename or language. Default "Code". */
  readonly label?: string;
  /** The code was copied. */
  readonly onCopy?: (() => M | undefined) | undefined;
  readonly className?: string;
  readonly writeText?: (value: string) => Promise<unknown>;
};
