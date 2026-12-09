# Tables

Source of truth: [data-table-options.ts](../../packages/design-system/ui/data-table-options.ts), [filter-table-options.ts](../../packages/design-system/ui/filter-table-options.ts), [data-grid-options.ts](../../packages/design-system/ui/data-grid-options.ts) and [table.ts](../../packages/design-system/ui/web/table.ts).

## Choose the table

```text
Sorting, search, selection or paging on the device?
 └── DataTable
Rows with one status each, filtered by status chips and a search?
 └── FilterTable
Paged by the server, with number or currency columns?
 └── DataGrid
Static rows with custom cells?
 └── Table parts
```

Every table takes a required `label` that names it for a screen reader. `status: 'loading'` draws skeleton rows, and `status: 'error'` shows `errorMessage` with Retry when `onRetry` is passed. `labels` holds the generic words, such as the search prompt, the empty text and the pager.

## DataTable

Typed rows with `columns`, `data`, `pageSize`, `searchable` and `selectable`. A column takes `align: 'end'` for numbers, and numeric cells set `tabular-nums`. `rowKey` gives each row a stable id.
The table keeps its own sort, search, page and checked rows, and reports each through `onSortChange`, `onSearchChange`, `onPageChange` and `onSelectionChange` (the checked ids). A search returns to the first page and reports that page too.

```ts
// Correct: from apps/web/src/gallery-data-tables.ts
DataTable(h, {
  key: 'properties',
  label: 'Properties',
  data: rows,
  pageSize: 3,
  searchable: true,
  selectable: true,
  columns: [{ key: 'name', header: 'Name', sortable: true } /* ... */],
});
```

Incorrect: a table built from `div` rows with `flex` columns. A screen reader cannot read it as a table, and the columns drift.

## FilterTable

`columns` (`{ id, label, grow }`), `rows` (`{ id, cells, status }`) and `statuses` (`{ id, label, tone }`), with `tone` `neutral`, `info`, `success` or `warning`.
Each status becomes a filter chip with a colored dot, after All, and each row shows its status as a pill. `defaultFilter` picks the first chip. `onFilterChange` and `onSearchChange` report each change. The status column sizes to its pill. An empty body says whether there are no rows yet, none with the chosen status, or none for the search.

## DataGrid and Table parts

- **DataGrid:** untyped rows keyed by `id`. A column `kind` is `text` (the default), `stack`, `number` or `currency`. It emits sort and page changes for the server.
- **Table:** the parts `Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell`, `TableFooter` and `TableCaption`, with no state. `TableRow` takes `selected`.
