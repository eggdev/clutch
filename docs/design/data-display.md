# Lists, tables, badges and data

Source of truth: [list.ts](../../packages/design-system/ui/web/list.ts), [item-options.ts](../../packages/design-system/ui/item-options.ts), [data-table-options.ts](../../packages/design-system/ui/data-table-options.ts), [table.ts](../../packages/design-system/ui/web/table.ts) and [options.ts](../../packages/design-system/ui/options.ts).

## Choose the collection

```text
Does each row compare 3 or more values in columns?
 ├── Sorting, search, selection or paging on the device -> DataTable
 ├── Paged by the server, with number or currency columns -> DataGrid
 └── Static rows with custom cells -> Table parts
Is each row one thing with a title, and pressing the row opens it?
 └── Yes -> ItemList with Item
Does each row hold its own controls, such as an inline editor or row buttons?
 └── Yes -> List with ListItem
Is it a handful of metrics?
 └── Yes -> StatCard in a grid
Is it events in time order?
 └── Yes -> Timeline
```

A list that can pass 50 rows renders through `VirtualList` from `effect/ui/kit`, as `features/notes/web/notes-screen.ts` does.
Because: the device then draws only the rows in view.
Only the design system may import `effect/ui/kit`, so the screen's file needs its own `exceptions` entry in `docs/contributing/architecture/primitives.yaml`.
Copy the entry of `notes-screen.ts`. Without it, the import fails lint.

## List and ListItem

A bordered, rounded `ul` on `bg-surface`, with a hairline between rows. It has no options and no states of its own.
Give the `List` an `aria-label`. Style the row's hover and current state with classes.

```ts
// Correct: from features/notes/web/notes-screen.ts. Each row is a note's inline editor.
list
  .list(List(h).attr('aria-label', 'Notes'))
  .children(
    list.items.map((index) =>
      list
        .item({ element: ListItem(h).key(id), index })
        .children(NoteRow(h, { key: id, props: { id } })),
    ),
  );

// Incorrect: navigation as rows with "Open" buttons. Use SidebarItem, or Item with onPress.
List(h).children(
  ListItem(h).children(
    Text(h).children('General'),
    Button(h, { label: 'Open', variant: 'ghost', size: 'sm' }),
  ),
);
```

`features/notes/web/spaces-panel.ts` still renders spaces as rows with "Open" buttons.
The open proposal [notes-list](./proposals/notes-list.md) replaces it. Do not copy it.

## Item and ItemList

Use `Item` for a row that is one thing and opens on press. Use `List` when the row holds controls.
`Item` takes `title`, `subtitle`, `leading`, `trailing`, `onPress`, `element` and `wrap`.
`wrap: true` lets a long title wrap instead of ending in an ellipsis. Pass it when the title is the whole content, such as a note.
With `onPress` it renders a real button. A row that opens its own route passes `element: h.a.attr('href', ...)`, so it is a link.

```ts
// Correct: from packages/design-system/ui/web/inline-citations.ts
ItemList(h).children(
  refs.map((ref) =>
    Item(h, {
      title: ref.label,
      subtitle: ref.host,
      leading: badge(h, ref.n),
      element: source(h, ref),
      onPress: options.onOpen?.(ref),
    }).key(`ref-${ref.n}`),
  ),
);
```

## DataTable, DataGrid and Table

- **DataTable:** typed rows with `columns`, `data`, `pageSize`, `searchable` and `selectable`. A column takes `align: 'end'` for numbers. Numeric cells set `tabular-nums`.
- **DataGrid:** untyped rows keyed by `id`. A column `kind` is `text` (the default), `stack`, `number` or `currency`. It emits sort and page changes for the server.
- **Table:** the parts `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableFooter` and `TableCaption`, with no state. `TableRow` takes `selected`.

```ts
// Correct: from apps/web/src/gallery-data-tables.ts
DataTable(h, {
  key: 'properties',
  data: rows,
  pageSize: 3,
  searchable: true,
  selectable: true,
  columns: [{ key: 'name', header: 'Name', sortable: true } /* ... */],
});
```

Incorrect: a table built from `div` rows with `flex` columns. A screen reader cannot read it as a table, and the columns drift.

## Badge

A badge is attached and read-only: a count, a status, a label. A tag is removable or selectable: use `TagInput` for typed tags, and a `ToggleGroup` for filter chips (see [forms](./forms.md)).

Variants: `outline`, `default`, `secondary`, `success-light`, `warning-light`, `destructive-light`, `success`, `warning`, `destructive`, `primary`.
Nothing else exists. `info` aliases `secondary`, and `error` aliases `destructive-light`. Never pass them, or the older `tone`.

```text
Is it a count, such as "12 notes"?
 └── No badge. Caption text: text-caption text-fg-muted tabular-nums
Is it neutral metadata, such as "Draft"?
 └── outline
Is it a status?
 ├── Failed, blocked or overdue -> destructive-light
 ├── Pending or at risk -> warning-light
 └── Done or active -> success-light
Is it an informational label, such as a plan name?
 └── secondary
Must one status stand out above everything in the view?
 └── success, warning or destructive (solid fill), at most once per view
Otherwise -> default
```

Never pass `primary`. Because: accent marks only the primary action, the active item and focus.
Sizes: `sm` (`16px` tall, `10px` uppercase text), `default` (`20px`), `lg` (`24px`). Use `default`.
`sm` text is under the `12px` floor. Use it only for a one-word status, never for a count.
`dot: true` adds a dot before the label.

```ts
// Correct: from packages/design-system/ui/web/block-credit-topup.ts. A status at the default size.
Badge(h, { variant: 'success-light', label: `+${int(pack.bonus)} bonus` });

// Correct: a count beside a title is caption text, not a badge.
h.span
  .class('text-caption text-fg-muted tabular-nums')
  .children(count === 1 ? '1 note' : `${count} notes`);

// Incorrect: a status shown by color alone, with an invented variant.
Badge(h, { variant: 'red', className: 'size-2' });
```

## Pagination and more rows

- A product list virtualizes and shows every row. `DataTable` pages on the device with `pageSize`, and `DataGrid` draws its own footer.
- `Pagination(h, { count, page, onPageChange })` draws a whole pagination: Previous, the page range with gaps (`paginationRange`), and Next, at one width as the page moves. Leave out `page` to keep the page inside, from `defaultPage`. The `Pagination` parts are for result pages that each have a URL.
- Never use `IxPagination` or `IxLoadMore`, which are gallery studies, or `RecordsTable` or `FilterTable`, which draw fixed sample data.

## Other data parts

- **StatCard:** `label`, `value` (a number prints in `locale`), `change` with `trend` `up`, `down` or `neutral` (spoken through `labels`), `description` and `icon`. `status` `loading` holds the value's place, and `error` says it could not load. Its value sets `tabular-nums`.
- **Timeline:** items with `title`, `date`, `description`, and `variant` `default`, `success`, `warning` or `destructive`. `label` names the list, such as "Order history".
- **Avatar:** parts `root`, `image` and `fallback`. One size, `40px`. `AvatarGroup` stacks them. **Kbd** is one key, such as `Kbd(h).children('Enter')`.
