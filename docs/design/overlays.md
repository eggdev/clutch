# Overlays: dialogs, sheets and drawers

Source of truth: [disclosure-options.ts](../../packages/design-system/ui/disclosure-options.ts), [popover-options.ts](../../packages/design-system/ui/popover-options.ts), [menu-options.ts](../../packages/design-system/ui/menu-options.ts) and [menu-nodes.ts](../../packages/design-system/ui/menu-nodes.ts).
Popovers, tooltips and menus are in [menus and popovers](./menus-and-popovers.md).
Product code imports none of these yet. The blocks in `packages/design-system/ui/web/block-*.ts` are the reference call sites.

## Choose the overlay

Ask in this order. The first yes wins.

```text
Does the user confirm a delete, a revoke or a loss of work?
 └── Yes -> AlertDialog
Is it short read-only text that names or explains a control?
 └── Yes -> Tooltip
Is it a list of actions or choices for one thing?
 ├── Opened from a button -> DropdownMenu
 └── Opened by a right click on an area -> ContextMenu, plus a button that opens the same DropdownMenu
Is it a search over commands or places?
 └── Yes -> CommandDialog
Does it hold controls next to its trigger, while the page stays usable?
 └── Yes -> Popover
Is it a short task that needs full attention: at most 5 fields, no scrolling at 390px?
 └── Yes -> Dialog
Is it details or a longer form, with the page still visible beside it?
 └── Yes -> Sheet
Is it a set of options or a short task raised from the bottom on a phone?
 └── Yes -> Drawer
Otherwise -> no overlay. Put it on the screen.
```

A link preview on hover is `HoverCard`. Never put information only there, because a touch screen has no hover.

## Duplicates

Product code uses the left column. An `ix-*` module on the right is template inventory, outside the system. `Menu` and `GooeyDropdown` stay in the system, but product code never picks them.

| Use             | Not in product code                   | When the other applies                                                |
| --------------- | ------------------------------------- | --------------------------------------------------------------------- |
| `Dialog`        | `IxModal`                             | Never. `IxModal` shows a props-only modal in the gallery              |
| `Sheet`         | `IxDrawer`                            | Never. `IxDrawer` shows a swipe-to-close side panel                   |
| `Drawer`        | `IxDrawer`                            | As above                                                              |
| `Popover`       | `IxPopover`                           | Never. `IxPopover` shows an arrowed popover                           |
| `Tooltip`       | `IxTooltipGroup`                      | Never. Template inventory, outside the system                         |
| `DropdownMenu`  | `Menu`, `IxDropdown`, `GooeyDropdown` | `Menu` is an older flat API. The other two pick a value: use `Select` |
| `ContextMenu`   | `IxContextMenu`                       | Never. `IxContextMenu` shows a long-press menu                        |
| `CommandDialog` | `IxCommandPalette`                    | Never                                                                 |

## AlertDialog

Use it to confirm a destructive action. Use `Dialog` for anything else.
A click outside never dismisses it, it shows no close button, and `cancel` takes the first focus.
Options: `open`, `onOpenChange`, `modal` (default `true`), and `view`. It has no variant.

```ts
// Correct: the shape of apps/web/src/gallery-overlays.ts, with the server-confirmed delete.
AlertDialog(h, {
  open: model.confirming,
  onOpenChange: (open) => Message.ChangedConfirm({ open }),
  view: (d) =>
    d.content()?.children(
      AlertDialogHeader(h).children(
        d.title().children('Delete this space?'),
        d.description().children('Its 12 notes are deleted for every member.'),
      ),
      AlertDialogFooter(h).children(
        d.cancel().children('Cancel'),
        Button(h, {
          label: 'Delete space',
          variant: 'destructive',
          loading: model.deleting,
          onPress: Message.ConfirmedDelete(),
        }),
      ),
    ),
});

// Incorrect: d.action() closes at once and is styled primary, so "Delete" looks safe and the dialog hides before the server answers.
AlertDialogFooter(h).children(d.cancel().children('Cancel'), d.action().children('Delete'));
```

## Dialog

Use `Dialog` for a short task in the middle of the screen. Use `Sheet` when the page must stay visible.
It takes two shapes:

- **Props:** `open`, `title`, `description`, `onClose`, `closeLabel` (default "Close"), `confirmLabel`, `onConfirm`, `destructive`, `content`, `size`, `dismissible`, `initialFocus`, `pending` and `footer`. The confirm button is `primary`, or `destructive` when `destructive: true`. It stays open until the model sets `open: false`.
  - `size`: `sm` for a confirmation, `md` (the default), or `lg` for a form.
  - `dismissible: false`: Escape, a press on the backdrop and Android's back request no longer close it. Use it when the dialog holds unsaved input.
  - `initialFocus: 'close'`: focuses Close first, for a confirm the user should not hit by reflex.
  - `pending`: the confirm button shows a spinner and takes no press while a write waits for the server. Nothing else closes the dialog until the answer comes.
  - `footer`: replaces the Close and confirm row with actions of your own.
- **Parts:** `open`, `onOpenChange`, `modal` (default `true`), `view`. The parts are `trigger`, `content`, `title`, `description`, `close`, `cancel` and `action`. `action` closes at once.

For a write that waits for the server, pass `pending` to the props shape. In the parts shape, render a `Button` with `loading` in `DialogFooter`. Close on the server's answer.

```ts
// Correct: from packages/design-system/ui/web/block-kanban-board.ts. The props shape shows details.
Dialog(h, {
  key: 'kanban-card-dialog',
  open: opened !== undefined,
  onClose: Message.Closed(),
  title: opened?.title ?? '',
  description: opened?.about ?? '',
  ...(opened === undefined ? {} : { content: kanbanDialogContent(h, opened) }),
});

// Incorrect: a destructive confirm in a plain Dialog. A click outside dismisses it. Use AlertDialog.
Dialog(h, {
  open,
  title: 'Delete space?',
  onClose: Message.Closed(),
  confirmLabel: 'Delete',
  onConfirm: Message.Deleted(),
  destructive: true,
});
```

## Sheet and Drawer

- **Sheet:** a side panel. Pass the side to `content({ side })`: `right` (the default), `left`, `top` or `bottom`. Use `right`. A left or right sheet takes `content({ size })`: `sm` (20rem), `md` (24rem, the default) or `lg` (32rem), never past 75% of the screen. It shows a close button unless `showCloseButton: false`.
- **Every overlay** (Sheet, Dialog parts, AlertDialog and Drawer) takes `container` and `dismissible`. `container: 'parent'` draws it over the nearest positioned parent only, as a side panel of one pane. The rest of the screen stays usable. `viewport` (the default) covers the screen. `dismissible: false` leaves only its own buttons: Escape, a press outside and Android's back no longer close it.
- **Drawer:** a panel dragged from an edge, with a grip and no close button. `direction` is `bottom` (the default), `top`, `left` or `right`. Use `bottom`, on a phone only.

```ts
// Correct: from packages/design-system/ui/web/internal/block-profile-page-views.ts
Sheet(h, {
  key: 'profile-sheet',
  open: model.open,
  onOpenChange: (open) => Message.SetOpen({ open }),
  view: (s) => /* s.trigger(Button(...)) and s.content()?.children(SheetHeader(h)...) */,
});
```

Incorrect: a `Drawer` on desktop. A mouse user cannot drag it, and a bottom panel on a wide screen leaves most of it empty.
