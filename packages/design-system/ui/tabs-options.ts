import type { SurfacePartOptions } from '@repo/design-system/ui/options';

export type TabParts<Root, Trigger> = {
  readonly value: string | null;
  readonly root: (options?: SurfacePartOptions) => Root;
  readonly list: (options?: SurfacePartOptions) => Root;
  readonly trigger: (value: string, options?: SurfacePartOptions) => Trigger;
  readonly content: (value: string, options?: SurfacePartOptions) => Root | undefined;
};
export type CompoundTabsOptions<Message, Parts, Content> = {
  readonly key?: string;
  readonly tabs: ReadonlyArray<string | { readonly value: string; readonly disabled?: boolean }>;
  readonly value?: string | null;
  readonly defaultValue?: string;
  readonly orientation?: 'horizontal' | 'vertical';
  readonly activationMode?: 'automatic' | 'manual';
  readonly onValueChange?: (value: string) => Message | undefined;
  readonly view: (parts: Parts) => Content;
};
