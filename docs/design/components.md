# Component chooser

Every component is in `packages/design-system/ui/web/<name>.ts`, with a native twin in `ui/native/<name>.ts` that takes the same options.
Import from `@repo/design-system/ui/web/<name>` or `@repo/design-system/ui/native/<name>`.
Live samples are at `/gallery` in development.

## How to choose

1. Find the job below. Use the product choice. A topic file holds its closed variant set and its examples.
2. A module not named in this table is a specialty, chart, AI or novelty component, or template inventory. Check the inventory before you use it.
3. If no component fits, ask for a design proposal. Never build a one-off component in a feature.

| Job                                    | Product choice                              | Topic                                 |
| -------------------------------------- | ------------------------------------------- | ------------------------------------- |
| An action                              | `Button`                                    | [buttons](./buttons.md)               |
| An icon-only action                    | `IconButton`                                | [buttons](./buttons.md)               |
| An action that reads as text           | `Button`, `variant: 'link'`                 | [buttons](./buttons.md)               |
| A route change                         | A link, or `SidebarItem`                    | [buttons](./buttons.md)               |
| Copy a value                           | `CopyButton`                                | [buttons](./buttons.md)               |
| A typed value in a form                | `Field` + `Input` or `TextArea`             | [forms](./forms.md)                   |
| An inline title edit in a row          | `TextField`                                 | [forms](./forms.md)                   |
| One of 2 to 5 options                  | `RadioGroup`                                | [forms](./forms.md)                   |
| One of 6 or more options               | `Select`                                    | [forms](./forms.md)                   |
| On or off, applied at once             | `Switch`                                    | [forms](./forms.md)                   |
| On or off, saved with the form         | `Checkbox`                                  | [forms](./forms.md)                   |
| Filter chips over one list             | `ToggleGroup`, `variant: 'pill'`            | [forms](./forms.md)                   |
| Rules that narrow a long list          | `FilterBuilder`                             | [schedules](./schedules.md)           |
| A day in a form                        | `DatePicker`                                | [dates](./dates.md)                   |
| A span of days                         | `DateRangePicker`                           | [dates](./dates.md)                   |
| A time of day                          | `TimePicker`                                | [dates](./dates.md)                   |
| Confirm a delete                       | `AlertDialog`                               | [overlays](./overlays.md)             |
| A short task that needs full attention | `Dialog`                                    | [overlays](./overlays.md)             |
| Details beside the page                | `Sheet`                                     | [overlays](./overlays.md)             |
| A panel from the bottom on a phone     | `Drawer`                                    | [overlays](./overlays.md)             |
| Controls anchored to a trigger         | `Popover`                                   | [menus](./menus-and-popovers.md)      |
| A short hint on hover or focus         | `Tooltip`                                   | [menus](./menus-and-popovers.md)      |
| Actions on one thing                   | `DropdownMenu`                              | [menus](./menus-and-popovers.md)      |
| A failed read or a refused write       | `Alert`, `variant: 'destructive'`           | [feedback](./feedback.md)             |
| A confirmation the user can miss       | `toast` from `toast-store`                  | [feedback](./feedback.md)             |
| Nothing to show                        | `EmptyState`                                | [feedback](./feedback.md)             |
| Data on its way                        | `Skeleton`                                  | [feedback](./feedback.md)             |
| A wait inside a button                 | `Button`, `loading: true`                   | [buttons](./buttons.md)               |
| Rows that hold their own controls      | `List` + `ListItem`                         | [lists and tables](./data-display.md) |
| Rows that open on press                | `ItemList` + `Item`                         | [lists and tables](./data-display.md) |
| Rows compared in columns               | `DataTable`                                 | [tables](./tables.md)                 |
| Rows filtered by status                | `FilterTable`                               | [tables](./tables.md)                 |
| Companies with a strength filter       | `RecordsTable`                              | [tables](./tables.md)                 |
| A status label                         | `Badge`                                     | [lists and tables](./data-display.md) |
| A count beside a title                 | Caption text with `tabular-nums`            | [lists and tables](./data-display.md) |
| A metric                               | `StatCard`                                  | [lists and tables](./data-display.md) |
| Events by day, or tasks over time      | `EventCalendar` or `GanttChart`             | [schedules](./schedules.md)           |
| Plans compared by feature              | `ComparisonTable`                           | [comparisons](./comparisons.md)       |
| Proposed edits to rows, or to a file   | `DiffTable` or `FileDiff`                   | [comparisons](./comparisons.md)       |
| Cards moved between columns            | `Kanban`                                    | [boards](./boards.md)                 |
| A sales pipeline of leads or deals     | `PipelineBoard`                             | [boards](./boards.md)                 |
| The frame of a screen                  | `Screen`                                    | [layout](./layout-and-shell.md)       |
| The title of a screen                  | `H1` or `Heading(h, 1)`, never a raw `h.h1` | [type](./type-space-motion.md)        |
| A section title with an action         | `SectionHeader`                             | [layout](./layout-and-shell.md)       |
| A group: form, summary, settings block | `Card`                                      | [layout](./layout-and-shell.md)       |
| A main place in the product            | `SidebarItem` in the shell                  | [navigation](./navigation.md)         |
| Views of the same thing                | `Tabs`                                      | [navigation](./navigation.md)         |
| Where a deep page sits                 | `Breadcrumb`                                | [navigation](./navigation.md)         |

## Rules for the whole inventory

- **Template inventory stays in the repository, outside the system.** Product code never imports it. It is every `ix-*` module, and nothing else.
- **Every other module is in the system**, the blocks and the showcase modules too: `block-*`, `advanced-*`, `aicss-*`, `studio-*` and the novelty set.
- **The losing side of a duplicate** below stays in the system when it is not an `ix-*` module. Product code still never picks it.
- **A `block-*` module is a whole screen or panel built from the system.** It takes its data as props and reports each intent as an event. A block that still holds its own sample data is mid-conversion: read it as a reference, and never import it until its meta lands.
- **A job that only an `ix-*` module does** needs a design proposal, such as a tree view or a reorderable list. The proposal brings a component into the system.
- **A specialty component** below may be used when its job comes up. Read its options file first, because these have no topic file.
- **A novelty component** is for marketing pages and demos. Never use it in the workspace.

## Duplicates

Product code composes from the left column, never the right. An `ix-*` module on the right is template inventory. The others stay in the system.

| Use                     | Not in product code     |
| ----------------------- | ----------------------- |
| `Dialog`                | `IxModal`               |
| `DropdownMenu`          | `Menu`, `GooeyDropdown` |
| `Select`                | `IxDropdown`            |
| `Tabs`                  | `IxTabs`, `TabsSubtle`  |
| `TextArea`              | `Textarea`              |
| `EmptyState`            | `Empty`                 |
| `Toast`                 | `Sonner`                |
| `Button` with `loading` | `IxLoadingButton`       |
| `Sheet`                 | `IxDrawer`              |
| `Popover`               | `IxPopover`             |
| `Accordion`             | `IxAccordion`           |
| `Pagination`            | `IxPagination`          |
| `InputOTP`              | `IxOtpInput`            |
| `Command`               | `IxCommandPalette`      |
| `ContextMenu`           | `IxContextMenu`         |

## Inventory

Every module, grouped by kind, is in the [inventory](./inventory.md).

## Vocabulary

Use these words in specs, issues and reviews, so near-synonyms never blur:

- **Badge vs tag:** a badge is attached and read-only. A tag is removable or selectable.
- **Tooltip vs popover:** a tooltip is read-only text on hover or focus. A popover opens on press and holds controls.
- **Dialog vs sheet vs drawer:** a dialog sits centered and interrupts. A sheet slides from a side. A drawer is dragged from an edge, usually the bottom.
- **Tokens vs variables:** a CSS variable is any `--name`. A semantic token is a role, such as `--surface` or `--accent-text`, that names a job.
