# Component Inventory and Vocabulary

All shared components live in `packages/design-system/ui/web/` with matching native adapters in `packages/design-system/ui/native/`.
Inspect live samples at `/gallery` during local development.
The job of each screen, its states and its copy are in the [UX thesis](./ux.md).

## Core components by job

| Job                   | Web import (`@repo/design-system/ui/web/...`)                                                                                                                                   | When to pick it                                                                                    |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Navigation shell      | `sidebar`, `sidebar-nav`, `mobile-tab-bar` _(planned, see [mobile-navigation.md](./mobile-navigation.md))_, `navigation-menu`, `breadcrumb`, `tabs`                             | Persistent rail, Linear-style mobile/native floating dock + switcher, section tabs, or breadcrumbs |
| Actions               | `button`, `icon-button`, `button-group`, `copy-button`, `dropdown-menu`, `command`                                                                                              | Primary/secondary actions, icon buttons, menus, `Cmd+K` palette                                    |
| Forms and inputs      | `field`, `input`, `password-input`, `search-input`, `text-area`, `select`, `combobox`, `multi-select`, `checkbox`, `switch`, `radio-group`, `slider`, `input-otp`, `file-input` | Structured forms and controls; pair inputs with `Field`                                            |
| Inline editors        | `text-field`                                                                                                                                                                    | Single-line inline title edits inside an existing row                                              |
| Surfaces and layout   | `screen`, `card`, `section-header`, `separator`, `scroll-area`, `resizable`, `accordion`, `collapsible`, `aspect-ratio`                                                         | Page framing, charcoal panels, split panes, disclosure                                             |
| Data and lists        | `data-table`, `table`, `list`, `stat-card`, `timeline`, `calendar`, `pagination`                                                                                                | Structured tables, dense lists, metrics, history                                                   |
| Feedback and overlays | `alert`, `alert-dialog`, `dialog`, `drawer`, `sheet`, `popover`, `hover-card`, `tooltip`, `toast`, `sonner`, `skeleton`, `spinner`, `progress`, `empty`, `empty-state`          | Errors, confirmations, side panels, loading states, empty views                                    |
| Typography and status | `typography`, `heading`, `text`, `badge`, `status-indicator`, `avatar`, `avatar-group`, `kbd`, `icon`                                                                           | Type hierarchy, status dots, counts, shortcuts, Lucide icons                                       |

## Reference blocks for full screens

Before inventing a complex layout from scratch, inspect the matching `block-*` module in `packages/design-system/ui/web/`:

- **Workspace shells**: `block-sidebar`, `block-settings-page`, `block-settings-command`, `block-profile-page`
- **Auth and onboarding**: `block-login`, `block-magic-link`, `block-two-factor-setup`, `block-onboarding-survey`
- **Task and issue workflows**: `block-issue-tracker`, `block-kanban-board`, `block-inbox-triage`, `block-project-board`, `block-project-overview`
- **Team and billing**: `block-team-members`, `block-roles-permissions`, `block-invite-people`, `block-billing-overview`, `block-usage-pricing`
- **Analytics and AI**: `block-metrics-dashboard`, `block-activity-feed`, `block-ai-chat`, `block-ai-composer`, `block-agent-tasks`

## Design vocabulary boundaries

Use exact design terms in specs, issues, and reviews so near-synonyms never blur:

- **Badge vs Tag**: a **badge** is attached and informational, such as a count or status dot. A **tag** is standalone, selectable, or removable, such as a category filter.
- **Tooltip vs Popover**: a **tooltip** shows short read-only text on hover or focus without interactive controls. A **popover** opens on click and holds interactive controls.
- **Modal (`Dialog`) vs Sheet vs Drawer vs Floating Tab Bar (`MobileTabBar`)**: a **dialog** interrupts centered over the canvas. A **sheet** slides in from a side edge. A **drawer** pulls up from the bottom edge. A **floating tab bar** stays pinned above the bottom safe area with a translucent capsule for primary tabs + an anchored switcher popover (see [mobile-navigation.md](./mobile-navigation.md)).
- **Kerning vs Tracking**: **kerning** adjusts space between two specific characters; **tracking** (`letter-spacing`) adjusts spacing uniformly across a run of text.
- **Leading vs Gap**: **leading** (`line-height`) is vertical space between lines of text; **gap** is space between flex or grid siblings.
- **Ease-out vs Ease-in**: use `ease-out` for entrances and transitions (`--ease-out`); use `ease-in` only for short exits (`<= 150ms`).
- **Tokens vs Variables**: CSS custom properties are variables; semantic design tokens (`--surface`, `--accent-text`, `--radius-control`) encode reusable design decisions across web and native.
