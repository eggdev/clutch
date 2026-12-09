/**
 * A multi-line text field: a visible label, the box, and a note under it for
 * the description or the error, with a character count when it has a limit.
 */
export type TextAreaFieldOptions<M> = {
  /** The visible label above the box, and the box's accessible name. */
  readonly label: string;
  readonly value: string;
  readonly onUpdate: (value: string) => M;
  /** The box's id, which a label elsewhere or a focus rule can name. Default: one from the label. */
  readonly id?: string | undefined;
  /** An example of the text to write. It never stands in for the label. */
  readonly placeholder?: string | undefined;
  /** A note under the box, such as what the text is for. An error takes its place. */
  readonly description?: string | undefined;
  /** The error under the box, with an icon; it marks the box invalid. */
  readonly error?: string | undefined;
  readonly required?: boolean | undefined;
  readonly optional?: boolean | undefined;
  /** The height in lines. Default 4. */
  readonly rows?: number | undefined;
  /** The most characters the box takes. With it, a count such as `12/280` shows under the box. */
  readonly maxLength?: number | undefined;
  /** Default `true` when `maxLength` is set: show the count of characters used. */
  readonly showCount?: boolean | undefined;
  /** The locale the count's numbers print in, such as `de-DE`. Default: the runtime's. */
  readonly locale?: string | undefined;
  readonly disabled?: boolean | undefined;
  /** Focus the box when it mounts, as on a screen that asks only for this text. */
  readonly autoFocus?: boolean | undefined;
  /** Sent on Cmd+Enter or Ctrl+Enter on web, and on the return key on native, which then ends the line instead of adding one. */
  readonly onSubmit?: M | undefined;
  /**
   * Hide the label and keep it as the accessible name. Only for a composer
   * whose purpose the screen already shows, such as a reply box under its
   * conversation. A form field keeps the visible label (DESIGN.md rule 4).
   */
  readonly hideLabel?: boolean | undefined;
};

/** The count under a text area with a limit, such as `12/280`, in the given locale. */
export function textAreaCount(value: string, maxLength: number, locale?: string) {
  const format = new Intl.NumberFormat(locale);
  return `${format.format(value.length)}/${format.format(maxLength)}`;
}
