import type { InputAttributes } from '@repo/design-system/ui/field-options';

/** What one slot of a one-time code field draws. */
export type InputOTPSlotState = {
  readonly char: string | null;
  readonly placeholderChar: string | null;
  readonly isActive: boolean;
  readonly hasFakeCaret: boolean;
};

/** What the field gives its slots: `OTPInputContext` in the `input-otp` library. */
export type InputOTPContext = { readonly slots: ReadonlyArray<InputOTPSlotState> };

export type InputOTPGroupOptions = { readonly className?: string | undefined };
export type InputOTPSlotOptions = { readonly className?: string | undefined };

/**
 * The options of `InputOTP`. Web and native take the same shape. `Content` is
 * what each host accepts as a child: the slots, groups and separators of `view`.
 *
 * `view` draws the slots from the context:
 * `view: (otp) => [InputOTPGroup(h).children(InputOTPSlot(h, otp, 0), ...)]`.
 */
export type InputOTPOptions<M, Content> = {
  /** Tells two fields in one view apart. */
  readonly key?: string | undefined;
  readonly maxLength: number;
  /** Controlled value. */
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  readonly onChange?: ((value: string) => M | undefined) | undefined;
  readonly onComplete?: ((value: string) => M | undefined) | undefined;
  /** A regular expression source such as `"^[0-9]+$"`. */
  readonly pattern?: string | RegExp | undefined;
  readonly placeholder?: string | undefined;
  /** The keyboard to ask for. Default `"numeric"`: a number pad on native. */
  readonly inputMode?: string | undefined;
  readonly textAlign?: 'left' | 'center' | 'right' | undefined;
  /** Turns pasted text into the text to insert, such as `(text) => text.replace(/\D/g, '')`. */
  readonly pasteTransformer?: ((content: string) => string) | undefined;
  /** Default `"increase-width"`: web makes room for a password manager's badge. `"none"` turns that off. */
  readonly pushPasswordManagerStrategy?: 'increase-width' | 'none' | undefined;
  /** Web only: the `<noscript>` style before the container. `null` draws none; the default is the library's. */
  readonly noScriptCSSFallback?: string | null | undefined;
  readonly disabled?: boolean | undefined;
  readonly className?: string | undefined;
  readonly containerClassName?: string | undefined;
  /** Attributes of the hidden input, such as `aria-label` and `name`. */
  readonly attrs?: InputAttributes | undefined;
  readonly view: (otp: InputOTPContext) => Content;
};
