# Forms, Fields, and Validation

Source of truth: [field.ts](../../packages/design-system/ui/web/field.ts), [input.ts](../../packages/design-system/ui/web/input.ts), [password-input.ts](../../packages/design-system/ui/web/password-input.ts), [text-field.ts](../../packages/design-system/ui/web/text-field.ts), [select.ts](../../packages/design-system/ui/web/select.ts), and [alert.ts](../../packages/design-system/ui/web/alert.ts).

## Field + Input vs TextField

Use `Field` wrapping `Input` (or `PasswordInput`, `TextArea`, `Select`) for every form field on settings, auth, modal, and creation forms.
`Field` renders a persistent `<label for>`, connects `aria-describedby`, sets `aria-invalid="true"`, and renders inline errors with an icon and `role="alert"`.

Reserve `TextField` for single-line inline editors where the surrounding row supplies the context. Examples include editing a note title in place or a quick-add bar under an explicit heading.
Never build a multi-field form out of bare `TextField` rows inside a `List`.

### Control decision tree

```text
What kind of user input is this?
 ├── Free-form single line in a form -> Field + Input (or PasswordInput for secrets)
 ├── Inline single-line edit inside a list row -> TextField with explicit aria-label
 ├── Multi-line text -> Field + TextArea
 ├── Choose 1 of 2-5 visible options -> RadioGroup or Segmented / ToggleGroup
 ├── Choose 1 of 5-15 options -> Field + Select
 ├── Choose from >15 options or searchable list -> Combobox (or MultiSelect)
 ├── Immediate on/off setting -> Switch
 └── Form consent or multi-item selection -> Checkbox
```

### Examples

```ts
// Correct: persistent visible label, wired id, inline error icon and text
Field(h, {
  label: 'Email',
  htmlFor: 'auth-email',
  error: emailError,
  children: Input(h, { disabled: model.busy })
    .attr('type', 'email')
    .attr('autocomplete', 'email')
    .attr('placeholder', 'you@company.com')
    .value(model.email)
    .on('input', ({ value }) => AuthMessage.TypedEmail({ value })),
});

// Incorrect: bare TextField inside a List uses placeholder as the only label
List(h).children(
  ListItem(h).children(
    TextField(h, {
      label: 'Email',
      kind: 'email',
      value: model.email,
      onUpdate: (value) => AuthMessage.TypedEmail({ value }),
    }),
  ),
);
```

## Form layout and validation rules

- Group form controls inside a `Card` (`CardHeader`, `CardContent`, `CardFooter`) with `gap-4` between fields, never inside a `List` with `1px` dividers between inputs.
- Show field validation errors inline under the offending field through `Field`'s `error` option.
- Show form-level submission failures in an `Alert` with `variant: 'destructive'` (red hairline border, icon, and specific recovery message).
- Write actionable error copy: `"Password must be at least 8 characters."`, never `"Invalid input"`.
- Keep the primary submit button at the bottom of the form with `variant: 'primary'`, and disable it while submitting with a clear busy label (`"Signing in…"`).
- Always wire `autocomplete` (`email`, `name`, `current-password`, `new-password`) and `type` (`email`, `password`) so browsers and password managers work cleanly.
- On touch devices (`pointer: coarse`), `apps/web/global.css` keeps inputs at `16px` so iOS Safari never zooms on focus.
