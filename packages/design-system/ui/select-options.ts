import type { View } from 'effect/ui';
import type { Positioning } from 'effect/ui/kit';

export type SelectOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  /** A short muted note beside the label in the list, such as `Default` or `2 seats left`. */
  readonly hint?: string | undefined;
};

/**
 * A select the component draws whole: a visible label, the trigger with the
 * chosen label or the placeholder, and the list of `options`.
 */
export type LegacySelectOptions<M> = {
  readonly key?: string;
  /** The visible label above the trigger, tied to it. */
  readonly label: string;
  /** Controlled open state; leave it and `onOpenChange` out to keep it inside. */
  readonly open?: boolean | undefined;
  /** The chosen value. Controlled; leave it out to keep the choice inside, from `defaultValue`. */
  readonly value?: string | null | undefined;
  readonly defaultValue?: string | undefined;
  readonly options: ReadonlyArray<SelectOption>;
  /** The trigger's text before a choice. Default `Select an option`; it never stands in for the label. */
  readonly placeholder?: string;
  /** The row the open list shows when `options` is empty. Default `No options`. */
  readonly emptyLabel?: string | undefined;
  readonly disabled?: boolean;
  readonly onOpenChange?: ((open: boolean) => M) | undefined;
  readonly onSelect?: ((value: string) => M) | undefined;
};

export type SelectPartStyle = { readonly className?: string | undefined };
export type SelectParts<M, Box, Text, Button, R = never> = {
  readonly open: boolean;
  readonly selected: string | null;
  readonly trigger: (
    options?: SelectPartStyle & {
      readonly size?: 'default' | 'sm';
      readonly attrs?: Readonly<Record<string, string | undefined>>;
    },
    ...children: Array<View.Input<M, R>>
  ) => Button;
  readonly value: () => Text;
  readonly content: (
    options?: SelectPartStyle,
    ...children: Array<View.Input<M, R>>
  ) => Box | undefined;
  readonly group: (id: string, ...children: Array<View.Input<M, R>>) => Box;
  readonly label: (
    group: string,
    options?: SelectPartStyle,
    ...children: Array<View.Input<M, R>>
  ) => Box;
  readonly item: (
    options: SelectPartStyle & { readonly value: string },
    ...children: Array<View.Input<M, R>>
  ) => Box;
  readonly separator: (options?: SelectPartStyle) => Box;
};
export type CompoundSelectOptions<M, Parts, Content> = Positioning.PositionerOptions & {
  readonly key?: string | undefined;
  readonly items: ReadonlyArray<SelectOption>;
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly open?: boolean | undefined;
  readonly defaultOpen?: boolean | undefined;
  readonly disabled?: boolean | undefined;
  readonly id?: string | undefined;
  readonly placeholder?: string | undefined;
  readonly onValueChange?: ((value: string) => M | undefined) | undefined;
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined;
  readonly view: (parts: Parts) => Content;
};
export type SelectOptions<M, Parts = never, Content = never> =
  | LegacySelectOptions<M>
  | ([Parts] extends [never] ? never : CompoundSelectOptions<M, Parts, Content>);
export type NativeSelectOptions<M, R = never> = {
  readonly key?: string;
  readonly error?: boolean;
  readonly className?: string;
  readonly value?: string;
  readonly onChange?: (value: string) => M | undefined;
  readonly disabled?: boolean;
  readonly attrs?: Readonly<Record<string, string | undefined>>;
  readonly children: ReadonlyArray<SelectOption | View.Content<M, R>>;
};
export type MultiSelectOptions<M> = {
  readonly key?: string;
  readonly options: ReadonlyArray<SelectOption>;
  readonly value?: ReadonlyArray<string>;
  readonly onChange?: (value: Array<string>) => M | undefined;
  readonly placeholder?: string;
  readonly className?: string;
  readonly disabled?: boolean;
};
export type ComboboxDemoOptions = { readonly key?: string };

export type ComboboxOptions = {
  readonly key?: string;
  readonly options: ReadonlyArray<SelectOption>;
  readonly placeholder?: string;
  readonly searchPlaceholder?: string;
  readonly emptyText?: string;
  readonly className?: string;
};
