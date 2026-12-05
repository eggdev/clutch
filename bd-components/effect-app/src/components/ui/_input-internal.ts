// Private to the form components in this folder: sets the caller's plain
// attributes (`placeholder`, `disabled`, ...) on an input builder, as the
// original's `{...props}` does. `undefined` leaves an attribute out.
export const withAttrs = <B extends { readonly attr: (name: string, value: string | undefined) => any }>(
  builder: B,
  attrs: Readonly<Record<string, string | undefined>> | undefined
): B =>
  Object.entries(attrs ?? {}).reduce(
    (b, [name, value]) => b.attr(name, value),
    builder
  )
