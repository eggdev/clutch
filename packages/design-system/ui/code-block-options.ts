export type CodeBlockOptions = {
  readonly key?: string;
  readonly code: string;
  readonly language?: string;
  readonly filename?: string;
  readonly showLineNumbers?: boolean;
  readonly className?: string;
  readonly writeText?: (value: string) => Promise<unknown>;
};
