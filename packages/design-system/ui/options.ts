/** The options of the design-system components. Web and native take the same shape. */
export type ButtonOptions<M> = {
  readonly label: string;
  readonly onPress: M;
  readonly disabled?: boolean;
  readonly primary?: boolean;
  /** A shorter control for a fine pointer. A touch screen keeps the full control height. */
  readonly small?: boolean;
};

export type TextFieldOptions<M> = {
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  readonly maxLength?: number;
  readonly kind?: 'text' | 'email' | 'password';
};
