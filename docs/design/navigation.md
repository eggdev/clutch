# Navigation and tabs

Source of truth: [sidebar.ts](../../packages/design-system/ui/web/sidebar.ts), [tabs-options.ts](../../packages/design-system/ui/tabs-options.ts), [choice-options.ts](../../packages/design-system/ui/choice-options.ts) and [breadcrumb.ts](../../packages/design-system/ui/web/breadcrumb.ts).

## Choose the navigation

```text
Does it move between the product's main places, such as Notes or Settings?
 ├── Desktop -> SidebarItem in the shell's Sidebar
 └── Phone -> the shell header today. MobileTabBar is planned (mobile-navigation.md)
Does it switch between views of the same thing, such as Details and Activity of one note?
 └── Yes -> Tabs
Does it filter or re-sort one list in place, such as All, Open and Done?
 └── Yes -> ToggleGroup, type 'single', variant 'pill'
Does it show where a deep page sits, 3 or more levels down?
 └── Yes -> Breadcrumb
Does it step through an ordered flow, such as onboarding?
 └── Yes -> Steps
Is it a site menu with panels on a marketing page?
 └── Yes -> NavigationMenu. Never inside the workspace.
```

Tabs never change the job. Because: a tab that opens a different job hides navigation inside the content.

## Sidebar

The shell's `Sidebar` lives in `apps/web/src/app.ts`. A feature adds a `SidebarItem` there, and never renders its own sidebar.

- Parts: `Sidebar`, `SidebarHeader`, `SidebarTitle`, `SidebarContent`, `SidebarGroup`, `SidebarGroupLabel`, `SidebarItem` and `SidebarFooter`.
- `SidebarItem` takes `key`, `icon`, `label`, `active`, `collapsed`, `wrap`, `href` and `onPress`. It sets `aria-current="page"` when `active`.
- A destination that is a route passes `href`, so the item is a link that opens in a new tab. With `onPress` too, a plain click sends `onPress` in place of the navigation, and a modified or middle click opens the tab. Without `href` it is a `button`. Native gives an item with `href` the link role. On a touch screen each row is at least 44px tall.
- `wrap: true` lets a long label wrap instead of ending in an ellipsis. Pass it for names a user types, such as space names, which can start alike.
- `SidebarGroup` takes `spaced: true` to set a group apart from the one above.
- `Sidebar` takes `collapsed` for a `4rem` icon rail, and `framed` for a sidebar inside a page.
- `SidebarNav` is a compact nav over the caller's `sections`: a workspace header, a quick search, one primary action and destinations with counts and quick-adds. A destination with `href` is a link. The product shell uses `Sidebar` and `SidebarItem`; use `SidebarNav` only for a workspace shell with those parts.

```ts
// Correct: from apps/web/src/app.ts
SidebarItem(h, {
  key: 'nav-home',
  icon: HomeIcon,
  label: 'Overview',
  active: isHome,
  onPress: AppMessage.ClickedHome(),
});

// Incorrect: navigation as list rows with "Open" buttons. The row itself never highlights or navigates.
List(h).children(
  ListItem(h).children(
    Text(h).children('General'),
    Button(h, { label: 'Open', variant: 'ghost', size: 'sm' }),
  ),
);
```

## Tabs

Use `Tabs` for 2 to 6 views of one thing. Use `ToggleGroup` to filter a list. Use separate screens for separate jobs.

- `variant`: `default` (a filled pill list) or `underline`. Nothing else exists. Use `underline` under a screen title, and `default` inside a card.
- `orientation`: `horizontal` (the default) or `vertical`. Use `vertical` only for a settings screen with 5 or more sections.
- `activationMode`: `automatic` (the default) or `manual`.
- The parts shape takes `tabs`, `value`, `onValueChange` and `view`. The older shape takes `tabs` as objects with `onSelect`. Use the parts shape.

```ts
// Correct: from packages/design-system/ui/web/block-settings-page.ts
Tabs(h, {
  key: 'settings-page-tabs',
  value: model.section,
  onValueChange: (id) => Message.SelectedSection({ id }),
  tabs: SETTINGS_SECTIONS.map((s) => s.id),
  orientation: 'vertical',
  view: (t) => /* t.list() with t.trigger(id), and t.content(id) per section */,
});

// Incorrect: tabs that switch jobs. "Notes" and "Billing" are separate screens in the sidebar.
Tabs(h, { tabs: ['Notes', 'Billing', 'Team'], view: (t) => /* ... */ });
```

## Duplicates

| Use           | Not in product code                | When the other applies                                                |
| ------------- | ---------------------------------- | --------------------------------------------------------------------- |
| `Tabs`        | `TabsSubtle`, `IxTabs`, `CodeTabs` | `CodeTabs` only shows code samples. The other two are gallery studies |
| `ToggleGroup` | `IxSegmentedControl`               | Never. A gallery study with a sliding thumb                           |
| `SidebarItem` | `SidebarNav`                       | A workspace shell with a switcher, a search and one primary action    |
| `Pagination`  | `IxPagination`                     | Never. See [lists and tables](./data-display.md)                      |

## Breadcrumb

Parts: `Breadcrumb`, `BreadcrumbList`, `BreadcrumbItem`, `BreadcrumbLink`, `BreadcrumbPage`, `BreadcrumbSeparator` and `BreadcrumbEllipsis`.
The last item is a `BreadcrumbPage`, which sets `aria-current="page"`. Collapse the middle into `BreadcrumbEllipsis` past 4 levels.

## Steps

`Steps` takes `steps` (`{ title, description }`), `currentStep` and `orientation`. Each step's title carries its state for a screen reader: Completed, Current or Not started, from `labels`, which also names the list.

## Mobile

Below `64rem`, the desktop sidebar is hidden and nothing replaces it yet.
Until `MobileTabBar` ships, a feature that needs phone navigation adds the destination to the shell header in `apps/web/src/app.ts`.
The planned design is in [mobile navigation](./mobile-navigation.md).
