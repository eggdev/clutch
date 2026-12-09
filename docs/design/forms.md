# Forms, fields and choices

Source of truth: [field.ts](../../packages/design-system/ui/web/field.ts), [field-options.ts](../../packages/design-system/ui/field-options.ts), [select-options.ts](../../packages/design-system/ui/select-options.ts) and [choice-options.ts](../../packages/design-system/ui/choice-options.ts).

## Choose the control

```text
Is it a value the user types?
 ├── One line in a form -> Field + Input
 ├── A password -> Field + Input with type 'password', or PasswordInput
 ├── Several lines -> TextArea (it draws its own Field)
 ├── A search over the list on screen -> SearchInput
 ├── A number with steps -> NumberInput
 ├── A one-time code -> InputOTP
 └── An inline edit of a row's own title -> TextField
Is it a choice of one?
 ├── 2 to 5 options, all worth seeing -> RadioGroup
 ├── 2 to 5 views or filters of one list -> ToggleGroup, type 'single'
 └── 6 or more options -> Select
Is it a choice of several?
 ├── Up to 7 options -> Checkbox per option
 └── 8 or more -> MultiSelect
Is it on or off, and does it take effect at once?
 └── Yes -> Switch
Is it on or off, but only saved with the form?
 └── Yes -> Checkbox
Is it a range or a level?
 └── Yes -> Slider
Is it free tags?
 └── Yes -> TagInput
```

## Field + Input

Use `Field` around every `Input` in a form: settings, sign-in, a dialog, a create flow. `TextArea` draws its own.
`Field` renders a persistent `<label for>`, and wires `id`, `aria-describedby`, `aria-invalid` and `aria-required` onto its child.
An `error` replaces the description with an icon and text under the field, with `role="alert"`, and turns the border `danger`.
`Field` takes `label`, `htmlFor`, `description`, `error`, `required`, `optional`, `disabled`, `count` and `children`. It has no variant. `count`, such as `12/280`, ends the note row and is read with the note.

`Input` takes `size` `default` (`36px`) or `sm` (`32px`), and `disabled`. Nothing else exists.
It wires no value or handler. Chain `.attr`, `.value` and `.on` yourself.

```ts
// Correct: from features/auth/web/auth-screens.ts
Field(h, {
  label: 'Email',
  htmlFor: 'auth-email',
  children: Input(h, { disabled: model.busy })
    .attr('type', 'email')
    .attr('autocomplete', 'email')
    .value(model.email)
    .on('input', ({ value }) => AuthMessage.TypedEmail({ value })),
});

// Incorrect: TextField in a form. Its label is only a placeholder, which vanishes on the first keystroke.
TextField(h, {
  label: 'Email',
  kind: 'email',
  value: model.email,
  onUpdate: (value) => AuthMessage.TypedEmail({ value }),
});
```

## TextField and TextArea

`TextField` sets its `label` as both `aria-label` and `placeholder`, so no visible label exists.
Use it only where the row names the field: an inline title edit, or a quick-add bar under a visible heading.
`features/notes/web/note-row.ts` and the "New note" bar in `notes-screen.ts` are the two uses.
`kind` is `text` (the default), `email` or `password`. `maxLength` defaults to `200`.
`TextArea` takes several lines. It composes `Field`, so it draws a visible label, the `description` or the `error`, and a count when it has a `maxLength` (no default). Never wrap it in another `Field`.
It takes `label`, `value`, `onUpdate`, `placeholder` (an example only, never the label), `description`, `error`, `required`, `optional`, `rows` (default `4`), `maxLength`, `showCount`, `locale` and `autoFocus`.
`onSubmit` fires on the chord that `submitShortcut` passes from the app's shortcut registry on web, and on the return key on native only with `returnKeySends`.
`hideLabel` keeps the label as the accessible name only, for a composer whose purpose the screen already shows, such as a reply box under its conversation. A form field keeps its visible label.
`Textarea` is the bare element that `TextArea` wraps. Product code never uses it.

## InputOTP

`InputOTP` takes a one-time code: a box per character over one hidden input, so a password manager, a paste and the SMS autofill all work.
Pass `maxLength`, a visible `label`, and `value` with `onChange` and `onComplete`. Without a `view`, it draws its own slots, in groups of `groupEvery` with a separator between.
`hint` sits under the slots. `status: 'error'` turns the slots red and shows `errorMessage` with an icon, or the `labels.error` default. `status: 'success'` shows `successMessage`.
`pending` marks the check in flight between `onComplete` and the answer. The field takes no edit, says it is busy, and the note reads `labels.pending`.
`mode: 'alphanumeric'` takes letters and digits and asks for a text keyboard, and `numeric` takes digits only. `autoFocus` focuses it on a screen that asks only for the code. `focusOnError`, on by default, focuses it again when the status turns to `error`. `fill` stretches the slots across the field.

```ts
// Correct: from apps/web/src/gallery-input-otp.ts. A labelled code with a hint and both results.
InputOTP(h, {
  key: 'sign-in',
  maxLength: 6,
  label: 'Six-digit code',
  hint: 'Sent to ada@example.com.',
  groupEvery: 3,
  value: model.signIn,
  status: model.signInStatus,
  errorMessage: 'That code is not right. Check the email and try again.',
  successMessage: 'Code accepted.',
  onChange: (value) => Message.SignInChanged({ value }),
  onComplete: (value) => Message.SignInCompleted({ value }),
});
```

## Select, RadioGroup and ToggleGroup

- **Select:** a custom listbox. Use the props shape: `label`, `open`, `value`, `options`, `placeholder`, `onOpenChange` and `onSelect`. It draws its own visible label, so never wrap it in `Field`. The parts shape, with `items` and `view`, is for a trigger inside a toolbar.
- **NativeSelect:** the OS `<select>`. Use it only where the OS picker matters, such as a long country list on a phone.
- **Combobox:** never in product code. It has no `value` or `onChange`, so the screen cannot read the pick.
- **RadioGroup:** `variant` is `dot` (the default) or `card`. A `dot` item has no visible text, so draw each label beside it. Use `card` for options that need a description, such as plans.
- **ToggleGroup:** pass `variant: 'pill'` for filter chips, or `variant: 'toolbar'` for icon toggles. Give it `attrs: { 'aria-label': ... }`.
  Never pass `variant: 'default'`, `variant: 'outline'` or `size`. The union accepts them, but the code ignores them, so they change nothing.

```ts
// Correct: the props shape of Select, with a visible label.
Select(h, { label: 'Role', open: model.roleOpen, value: model.role, options: roles, onOpenChange: (open) => Message.ToggledRole({ open }), onSelect: (role) => Message.PickedRole({ role }) });

// Correct: from packages/design-system/ui/web/block-feedback-board.ts, filter chips of one list.
ToggleGroup(h, { key: 'feedback-filter', type: 'single', value: model.filter, onValueChange: (value) => value === '' || Array.isArray(value) ? undefined : Message.Filtered({ value }), attrs: { 'aria-label': 'Status' }, variant: 'pill', view: (g) => /* g.root().children(g.item('open', { label: 'Open' }), ...) */ });

// Incorrect: a raw select. It loses the shared focus ring and states, and fails repo-components/design-system-only.
h.select.children(h.option.children('Admin'));
```

## Checkbox and Switch

- **Checkbox:** `checked` is `true`, `false` or `'indeterminate'`. Pass `label`. `card: true` makes the whole bordered row the target, with `description` under the label.
- **Switch:** a setting that applies the moment it flips, with no save button. In a settings row, tie it to the row's visible title with `<label for>` or `Field`, never with `aria-label` alone. Because: the title is what a user reads, and a pressed title flips the switch.
- Both take `checked` and `onCheckedChange`. `onToggle` is the older name. Never pass it.

```ts
// Correct: from packages/design-system/ui/web/block-settings-page.ts. The row's title is the switch's label.
(h.label.attr('for', `settings-page-${row.key}`).children(row.title),
  h.span.attr('id', `settings-page-${row.key}-hint`).children(row.hint),
  Switch(h, {
    key: `settings-page-${row.key}`,
    id: `settings-page-${row.key}`,
    checked: v(row.key) === '1',
    onCheckedChange: (on) => Message.Toggled({ key: row.key, on }),
    attrs: { 'aria-describedby': `settings-page-${row.key}-hint` },
  }));

// Incorrect: a name only for screen readers, and a change that waits for a Save button. Use the row title, and Checkbox for a saved form.
Switch(h, {
  key: 'digest',
  checked: model.digest,
  onCheckedChange,
  attrs: { 'aria-label': 'Weekly digest' },
});
```

## Layout and validation

- Group a form in a `Card` with `CardHeader`, `CardContent` and `CardFooter`, and `gap-4` between fields. Never a `List` with a divider between inputs.
- Show a field's error under it through `Field`'s `error`. Show a failed submit in an `Alert` with `variant: 'destructive'` above the fields.
- Validate a field on blur or on submit, never on each keystroke. Because: an error before the user finishes typing scolds them.
- Write each error as the fix: "Password must be at least 8 characters." Never "Invalid input".
- The submit button is the form's one `primary`, at the bottom, with `loading` while it waits.
- Wire `autocomplete` (`email`, `name`, `current-password`, `new-password`) and `type`, so password managers work.
- On a touch screen, `apps/web/global.css` keeps every input at `16px`, so iOS Safari never zooms on focus.

## Duplicates

| Use           | Not in product code                       | Why                                                      |
| ------------- | ----------------------------------------- | -------------------------------------------------------- |
| `Field`       | `Form`                                    | `Form` is a separate render-prop form that skips `Field` |
| `TextArea`    | `Textarea`                                | `Textarea` is the bare element `TextArea` wraps          |
| `Select`      | `Combobox`, `IxDropdown`, `GooeyDropdown` | No readable value, or gallery studies                    |
| `ToggleGroup` | `IxSegmentedControl`, `Toggle`            | A gallery study, and a single pressed button             |
| `InputOTP`    | `IxOtpInput`                              | Template inventory, outside the system                   |
| `TagInput`    | `IxTagInput`                              | A gallery study with a counter and hint                  |
