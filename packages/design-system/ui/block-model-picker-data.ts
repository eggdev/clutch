import { MODELS } from '@repo/design-system/ui/block-reply-data';
import type { ReplyModel } from '@repo/design-system/ui/block-reply-data';

export const MAKERS = ['Kestrel', 'Brightwater', 'Tamarind'] as const;

export type PickerModel = ReplyModel & {
  /** Context window in thousands of tokens. */
  readonly context: number;
  /** Sample prices in dollars per million tokens. Not quotes. */
  readonly input: number;
  readonly output: number;
};

const SPECS: Readonly<
  Record<string, { readonly context: number; readonly input: number; readonly output: number }>
> = {
  'juniper-3': { context: 400, input: 3, output: 15 },
  'larch-flash': { context: 200, input: 0.4, output: 1.6 },
  'moss-2': { context: 256, input: 2, output: 10 },
  'juniper-3-mini': { context: 128, input: 0.8, output: 3.2 },
  'larch-pro': { context: 300, input: 2.5, output: 12 },
  'moss-2-lite': { context: 64, input: 0.15, output: 0.6 },
};

export const PICKER_MODELS: ReadonlyArray<PickerModel> = MODELS.map((m) => {
  const spec = SPECS[m.id] ?? { context: 200, input: 1, output: 4 };
  return { ...m, ...spec };
});

export const pickerModelOf = (id: string): PickerModel =>
  PICKER_MODELS.find((m) => m.id === id) ??
  PICKER_MODELS[0] ?? {
    id,
    name: id,
    maker: '',
    blurb: '',
    dot: 'oklch(70.7% 0.165 254.624)',
    context: 400,
    input: 3,
    output: 15,
  };

/** `$3.00` */
export const dollars = (n: number): string => `$${n.toFixed(2)}`;

/** `400K` for 400 thousand tokens. */
export const contextText = (k: number): string => `${k}K`;
