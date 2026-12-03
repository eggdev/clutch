/** The semantic tone of an inline status element such as a Badge or Alert. */
export type Tone = 'neutral' | 'accent' | 'danger';

/** The visual variant of a Button. `primary: true` remains supported as a shorthand for `variant: 'primary'`. */
export type ButtonVariant = 'default' | 'primary' | 'danger' | 'ghost';

/** The options of the design-system components. Web and native take the same shape. */
export type ButtonOptions<M> = {
  readonly label: string;
  readonly onPress: M;
  readonly disabled?: boolean;
  readonly primary?: boolean;
  readonly variant?: ButtonVariant;
  /** A shorter control for a fine pointer. A touch screen keeps the full control height. */
  readonly small?: boolean;
  /** Optional keyboard shortcut hint shown in the button tooltip and `aria-keyshortcuts`. */
  readonly shortcut?: string;
};

export type TextFieldOptions<M> = {
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  readonly maxLength?: number;
  readonly kind?: 'text' | 'email' | 'password';
  readonly disabled?: boolean;
};

export type TextAreaOptions<M> = {
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  readonly placeholder?: string;
  readonly rows?: number;
  readonly maxLength?: number;
  readonly disabled?: boolean;
};

export type CheckboxOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => M;
  readonly indeterminate?: boolean;
  readonly disabled?: boolean;
  readonly name?: string;
};

export type SwitchOptions<M> = {
  readonly label: string;
  readonly checked: boolean;
  readonly onToggle: (checked: boolean) => M;
  readonly disabled?: boolean;
  readonly name?: string;
};

export type SelectOption = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
};

export type SelectOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly open: boolean;
  readonly value: string | null;
  readonly options: ReadonlyArray<SelectOption>;
  readonly placeholder?: string;
  readonly disabled?: boolean;
  readonly onOpenChange: (open: boolean) => M;
  readonly onSelect: (value: string) => M;
};

export type DialogOptions<M, Content = undefined> = {
  readonly key?: string;
  readonly open: boolean;
  readonly title: string;
  readonly description?: string;
  readonly closeLabel?: string;
  readonly onClose: M;
  readonly confirmLabel?: string;
  readonly onConfirm?: M;
  readonly destructive?: boolean;
  readonly content?: Content;
};

export type TabItem<Content = undefined> = {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
  readonly content?: Content;
};

export type TabsOptions<M, Content = undefined> = {
  readonly key?: string;
  readonly value: string | null;
  readonly tabs: ReadonlyArray<TabItem<Content>>;
  readonly onSelect: (value: string) => M;
};

export type BadgeOptions = {
  readonly label: string;
  readonly tone?: Tone;
};

export type CardOptions = {
  readonly raised?: boolean;
};

export type AlertOptions = {
  readonly title: string;
  readonly description?: string;
  readonly tone?: Tone;
};

export type MenuItemOption = {
  readonly value: string;
  readonly label: string;
  readonly shortcut?: string;
  readonly disabled?: boolean;
  readonly destructive?: boolean;
};

export type MenuOptions<M> = {
  readonly key?: string;
  readonly label: string;
  readonly open: boolean;
  readonly items: ReadonlyArray<MenuItemOption>;
  readonly disabled?: boolean;
  readonly onOpenChange: (open: boolean) => M;
  readonly onSelect: (value: string) => M;
};

export type SpinnerOptions = {
  readonly label?: string;
  readonly size?: 'small' | 'large';
};
