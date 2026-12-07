# Buttons, Icon Buttons, and Links

Source of truth: [options.ts](../../packages/design-system/ui/options.ts), [button.ts](../../packages/design-system/ui/web/button.ts), [icon-button.ts](../../packages/design-system/ui/web/icon-button.ts), and [button-group.ts](../../packages/design-system/ui/web/button-group.ts).

## Button

Use `Button` for actions that submit, create, toggle, or open an in-app workflow.
For compact icon-only controls inside toolbars or table rows, use `IconButton` with an explicit accessible label.
For inline text navigation inside prose or breadcrumbs, use `Button` with `variant: 'link'` or `BreadcrumbLink`.

Canonical variants: `primary`, `secondary`, `outline`, `ghost`, `destructive`, `link`.
Nothing else exists.
An unlisted variant is a bug, not an option.
In product code (`apps/` and `features/`), always pass `variant` explicitly.
Leaving `variant` off fails lint because the underlying Effect UI port defaults to `primary`.

- `primary`: the single most important action on the screen. Maximum one per view.
- `destructive`: irreversible or hard-to-undo actions, such as deleting a record or revoking access.
- `secondary`: standard raised button for secondary actions (`New space`, `Create`, `Sign up` in header chrome).
- `outline`: bordered low-emphasis action on card surfaces or filter bars.
- `ghost`: quiet chrome, row, or cancel actions (`Sign in`, `Cancel`, `Open`, `Leave`, toolbar actions).
- `link`: inline action styled as an accent text link (`Forgot password?`, `Use a different email`).

### Variant decision tree

Ask the safety question first so a primary delete action never lands on `primary`.

```text
Is the action destructive or hard to undo?
 ├── Yes -> variant: 'destructive'
 └── No
      ├── Is it the single primary CTA of this view?
      │    └── Yes -> variant: 'primary'
      └── No
           ├── Is it in header chrome, a list row, or a Cancel action?
           │    └── Yes -> variant: 'ghost'
           ├── Should it carry a subtle bordered frame?
           │    └── Yes -> variant: 'outline'
           ├── Is it an inline text-style action?
           │    └── Yes -> variant: 'link'
           └── Default -> variant: 'secondary'
```

### Sizes and icons

Sizes: `'sm'` (`32px`), `'default'` (`36px`), `'lg'` (`40px`), `'icon'` (`36x36px`), `'icon-sm'` (`32x32px`).
Use `size: 'sm'` in headers, toolbars, sidebars, and table rows.
Pass leading icons through `icon` (draws a `16px` Lucide icon in the label color on web and native), never by nesting raw SVGs.
Pass `loading: true` during server-confirmed writes; `Button` replaces the leading icon with a spinner and sets `aria-busy="true"`.

### Examples

```ts
// Correct: one primary action, quiet secondary and ghost supporting actions
Button(h, {
  label: 'Add note',
  variant: 'primary',
  size: 'sm',
  onPress: NotesMessage.SubmittedNote(),
});
Button(h, {
  label: 'Cancel',
  variant: 'ghost',
  size: 'sm',
  onPress: SpacesMessage.CancelledNaming(),
});
Button(h, {
  label: 'Delete',
  variant: 'destructive',
  size: 'sm',
  accessibleName: `Delete note ${title}`,
  onPress: NoteEditorMessage.ClickedDelete(),
});

// Incorrect: missing variant turns Cancel into a filled purple primary CTA
Button(h, { label: 'Cancel', onPress: SpacesMessage.CancelledNaming() });

// Incorrect: 'subtle' does not exist in ButtonVariant
Button(h, { label: 'Cancel', variant: 'subtle', onPress: SpacesMessage.CancelledNaming() });
```

## Copy and placement rules

- Label buttons with the specific outcome: `"Create account"`, `"Save changes"`, `"Add note"`. Never `"Submit"` or `"OK"`.
- Never place a `destructive` button directly beside a `primary` confirmation without whitespace or a visual break.
- Repeated buttons in a list (such as `"Delete"`) must set `accessibleName`. Start it with the visible label, such as `Delete note ${title}` (WCAG 2.5.3).
- Provide `shortcut` when a keyboard shortcut exists so tooltips and `aria-keyshortcuts` stay synchronized.
