# Component chooser

Every component is in `packages/design-system/ui/web/<name>.ts`, with a native twin in `ui/native/<name>.ts` that takes the same options.
Import from `@repo/design-system/ui/web/<name>` or `@repo/design-system/ui/native/<name>`.
Live samples are at `/gallery` in development.

## How to choose

1. Find the job below. Use the product choice. A topic file holds its closed variant set and its examples.
2. A module not named in this table is a specialty, a study or a block. Check the inventory before you use it.
3. If no component fits, ask for a design proposal. Never build a one-off component in a feature.

| Job                                    | Product choice                    | Topic                                 |
| -------------------------------------- | --------------------------------- | ------------------------------------- |
| An action                              | `Button`                          | [buttons](./buttons.md)               |
| An icon-only action                    | `IconButton`                      | [buttons](./buttons.md)               |
| A link that reads as text              | `Button`, `variant: 'link'`       | [buttons](./buttons.md)               |
| Copy a value                           | `CopyButton`                      | [buttons](./buttons.md)               |
| A typed value in a form                | `Field` + `Input` or `Textarea`   | [forms](./forms.md)                   |
| An inline title edit in a row          | `TextField`                       | [forms](./forms.md)                   |
| One of 2 to 5 options                  | `RadioGroup`                      | [forms](./forms.md)                   |
| One of 6 or more options               | `Select`                          | [forms](./forms.md)                   |
| On or off, applied at once             | `Switch`                          | [forms](./forms.md)                   |
| On or off, saved with the form         | `Checkbox`                        | [forms](./forms.md)                   |
| Filter chips over one list             | `ToggleGroup`, `variant: 'pill'`  | [forms](./forms.md)                   |
| Confirm a delete                       | `AlertDialog`                     | [overlays](./overlays.md)             |
| A short task that needs full attention | `Dialog`                          | [overlays](./overlays.md)             |
| Details beside the page                | `Sheet`                           | [overlays](./overlays.md)             |
| A panel from the bottom on a phone     | `Drawer`                          | [overlays](./overlays.md)             |
| Controls anchored to a trigger         | `Popover`                         | [menus](./menus-and-popovers.md)      |
| A short hint on hover or focus         | `Tooltip`                         | [menus](./menus-and-popovers.md)      |
| Actions on one thing                   | `DropdownMenu`                    | [menus](./menus-and-popovers.md)      |
| A failed read or a refused write       | `Alert`, `variant: 'destructive'` | [feedback](./feedback.md)             |
| A confirmation the user can miss       | `toast` from `sonner-store`       | [feedback](./feedback.md)             |
| Nothing to show                        | `Empty`                           | [feedback](./feedback.md)             |
| Data on its way                        | `Skeleton`                        | [feedback](./feedback.md)             |
| A wait inside a button                 | `Button`, `loading: true`         | [buttons](./buttons.md)               |
| Rows that hold their own controls      | `List` + `ListItem`               | [lists and tables](./data-display.md) |
| Rows that open on press                | `ItemList` + `Item`               | [lists and tables](./data-display.md) |
| Rows compared in columns               | `DataTable`                       | [lists and tables](./data-display.md) |
| A status label                         | `Badge`                           | [lists and tables](./data-display.md) |
| A count beside a title                 | Caption text with `tabular-nums`  | [lists and tables](./data-display.md) |
| A metric                               | `StatCard`                        | [lists and tables](./data-display.md) |
| The frame of a screen                  | `Screen`                          | [layout](./layout-and-shell.md)       |
| The title of a screen                  | `h.h1` with role classes          | [type](./type-space-motion.md)        |
| A section title with an action         | `SectionHeader`                   | [layout](./layout-and-shell.md)       |
| A group: form, summary, settings block | `Card`                            | [layout](./layout-and-shell.md)       |
| A main place in the product            | `SidebarItem` in the shell        | [navigation](./navigation.md)         |
| Views of the same thing                | `Tabs`                            | [navigation](./navigation.md)         |
| Where a deep page sits                 | `Breadcrumb`                      | [navigation](./navigation.md)         |

## Rules for the whole inventory

- **`block-*` modules are finished reference screens with sample data.** Read one before you design a screen. Never import one into product code.
- **`ix-*` modules are interaction studies.** Product code uses the base component in the table. Use an `ix-` module only where a topic file names it, or where no base component does the job: `IxTreeView`, `IxReorderList`, `IxLightbox`, `IxSignaturePad`.
- **A specialty component** below may be used when its job comes up. Read its options file first, because these have no topic file.
- **A novelty component** is for marketing pages and demos. Never use it in the workspace.

## Inventory

**Core**, documented in the topic files:

```text
accordion alert alert-dialog aspect-ratio avatar avatar-group badge breadcrumb button
button-group card checkbox checkbox-group collapsible combobox command command-search
context-menu copy-button data-grid data-table dialog drawer dropdown-menu empty empty-state
field form heading hover-card icon icon-button input input-group input-otp item kbd label list
loading-state menu menubar mega-menu multi-select native-select navigation-menu notification
number-input pagination password-input popover progress radio-group records-table filter-table
screen scroll-area search-input section-header select separator sheet sidebar sidebar-nav
skeleton slider sonner spinner stat-card status-indicator steps switch table tabs tabs-subtle
code-tabs tag-input text text-area textarea text-field timeline toast toaster toggle
toggle-group tooltip typography
```

`accordion` and `collapsible` show and hide a section: `Collapsible` for one, `Accordion` for a set. `scroll-area` scrolls a fixed box. `command` and `command-search` build a command palette: open it with `CommandDialog`.

**Specialty inputs and data**:

```text
calendar date-picker data-range-picker time-picker event-calendar wheel-picker phone-input
file-input input-copy inline-edit rating filter-builder comparison-table diff-table file-diff
code-block pipeline-board gantt-chart onboarding-stepper resizable carousel scroll-fade-list
color-swatch icon-tile icon-stack tooltip-chart
```

**Charts**:

```text
area-chart bar-chart line-chart pie-chart radar-chart radial-chart ring-chart scatter-chart
composed-chart candlestick-chart choropleth-chart funnel-chart gauge-chart heatmap-chart
sankey-chart sparkline-chart sunburst-chart stat-flow-chart live-line-chart liveline
chart-chrome shadcn-chart-showcase advanced-bar-chart advanced-line-annotation
advanced-line-overlay advanced-pie-center advanced-pie-chart advanced-pie-legend
advanced-radar-chart advanced-series-chart studio-member-chart studio-payments-chart
studio-plan-donut
```

**AI and agent surfaces**:

```text
agent-chat ai-agent-input advanced-model-selector aicss-code-block aicss-data-table
aicss-streaming-text approval-card context-cards fine-tune-card image-generation
inline-citations insight-cards recommendation-card streaming-code streaming-text task-list
task-rows text-response thinking-indicator thinking-reasoning thinking-state thinking-steps
thinking-trace tool-chips web-search logo-trace-loader
```

**Novelty**:

```text
animated-signature apple-hello cursor github-stars gooey-dropdown holo-sticker
magnetic-drop-zone orbs rolling-number scramble-text shimmering-text slide-to-unlock text-flip
```

**Interaction studies**:

```text
ix-accordion ix-blur-up-image ix-collapsible-banner ix-command-palette ix-context-menu
ix-drawer ix-dropdown ix-expanding-search ix-filter-grid ix-floating-label ix-hide-on-scroll
ix-icon-morph ix-inline-validation ix-kanban ix-lightbox ix-like-burst ix-live-activity
ix-loading-button ix-load-more ix-logo-marquee ix-modal ix-new-items-pill ix-otp-input
ix-pagination ix-password-strength ix-poll-results ix-popover ix-presence-avatars
ix-progress-bar ix-reading-progress ix-reorder-list ix-scroll-spy ix-segmented-control
ix-show-more ix-signature-pad ix-skeleton-swap ix-slider-detents ix-snap-carousel
ix-sortable-table ix-sticky-header ix-streaming-text ix-swipe-deck ix-tabs ix-tag-input
ix-task-steps ix-text-reveal ix-tooltip-group ix-tree-view ix-typing-indicator ix-value-flash
ix-wizard-steps
```

**Reference blocks:** the 114 `block-*` modules. [Layout](./layout-and-shell.md#reference-blocks) names the ones to read first for each kind of screen. List them all with `ls packages/design-system/ui/web/block-*.ts`.

## Vocabulary

Use these words in specs, issues and reviews, so near-synonyms never blur:

- **Badge vs tag:** a badge is attached and read-only. A tag is removable or selectable.
- **Tooltip vs popover:** a tooltip is read-only text on hover or focus. A popover opens on press and holds controls.
- **Dialog vs sheet vs drawer:** a dialog sits centered and interrupts. A sheet slides from a side. A drawer is dragged from an edge, usually the bottom.
- **Tokens vs variables:** a CSS variable is any `--name`. A semantic token is a role, such as `--surface` or `--accent-text`, that names a job.
