# Layout, Workspace Shell, and Surfaces

Source of truth: [app.ts](../../apps/web/src/app.ts), [sidebar.ts](../../packages/design-system/ui/web/sidebar.ts), [card.ts](../../packages/design-system/ui/web/card.ts), [section-header.ts](../../packages/design-system/ui/web/section-header.ts), [empty.ts](../../packages/design-system/ui/web/empty.ts), and [screen.ts](../../packages/design-system/ui/web/screen.ts).

## Application shell

Every workspace app starts with the Linear two-pane shell in `apps/web/src/app.ts`:

- **Desktop (`>= 64rem` / `desktop:`)**: a `240px` (`w-60`) left `Sidebar` on `bg-bg` separated by a `1px` `border-line` hairline, paired with a fluid main workspace canvas on `bg-bg`.
- **Mobile (`< 64rem`) & Native**: pairs a minimal top header with a Linear-inspired floating bottom tab bar (`MobileTabBar`: 3 pinned tabs, switcher popover, and circular quick action). See [mobile-navigation.md](./mobile-navigation.md).
- **Focused flows** (sign-in, sign-up, onboarding): render standalone without the sidebar, floating dock, or app header, centering a `max-w-md` `Card` under the brand mark.

Keep `apps/web/src/app.ts` owning the shell chrome and navigation so every new feature drops cleanly into the workspace without rebuilding headers or sidebars.

## Surface decision tree

```text
What are you presenting?
 ├── Primary navigation or workspace switcher (desktop >= 64rem) -> Sidebar + SidebarGroup + SidebarGroupLabel + SidebarItem
 ├── Primary navigation on mobile web (< 64rem) or native -> MobileTabBar (floating 3-tab + ↕ switcher pill + detached quick-action circle; see mobile-navigation.md)
 ├── Page or panel header with title, subtitle, and 1 action -> SectionHeader (or h1 + subtitle row)
 ├── Grouped content, form, summary, or settings block -> Card (CardHeader, CardContent, CardFooter)
 ├── Dense homogeneous rows (records, notes, settings toggles) -> List or DataTable
 ├── Zero records or first-visit state -> Empty or EmptyState (icon + reason + action)
 └── High-level KPI metric -> StatCard
```

Never build sidebar navigation out of a `List` containing per-row `"Open"` buttons.
Use `SidebarItem` with `active` and `icon` so clicking the row itself navigates and highlights with `--sidebar-tint` and `--accent-text`.

## Examples

```ts
// Correct: selectable sidebar navigation with active highlight and subtle group label
SidebarGroup(h).children(
  SidebarGroupLabel(h).children('Workspace'),
  SidebarItem(h, {
    icon: FileText,
    label: 'General',
    active: currentSpaceId === 'general',
    onPress: SpacesMessage.ClickedOpen({ spaceId: 'general' }),
  }),
);

// Incorrect: putting navigation items in a List card with disabled Open buttons
List(h).children(
  ListItem(h).children(
    Text(h).children('General'),
    Button(h, { label: 'Open', disabled: current }),
  ),
);
```

## Responsive and spacing rules

- **Mobile first**: write unprefixed classes for phone (`390px`), then enhance with container queries (`@container`, `@md:`). Only `apps/web/src/app.ts` and `apps/native/src/app.ts` read viewport breakpoints (`desktop:`).
- **Reading measure**: cap main workspace content (`Screen` uses `max-w-4xl`) and cap body paragraphs at `65ch`.
- **Empty states**: never render a bare muted text line as an empty state. Use `Empty` with an icon, a concise explanation of why it is empty, and a clear next step.
- **Spacing**: use `gap-6` (`24px`) between major page sections, `gap-4` (`16px`) between cards or form fields, and `gap-2` (`8px`) between paired controls.
- **No full-card links**: never wrap an entire `Card` in one `<a>` tag. Give the card a distinct action button or link so users can select text cleanly.
