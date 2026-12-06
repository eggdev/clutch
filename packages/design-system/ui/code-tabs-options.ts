export type CodeTab = { readonly label: string; readonly lang: string; readonly code: string };
export type CodeTabsOptions = {
  readonly key?: string;
  readonly tabs: ReadonlyArray<CodeTab>;
  readonly defaultTab?: number;
  readonly className?: string;
  readonly writeText?: (value: string) => Promise<unknown>;
};
