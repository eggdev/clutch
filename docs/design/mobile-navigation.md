# Native and Mobile Navigation (Floating Tab Bar and Switcher)

Source of truth for the Linear-inspired floating bottom tab bar and navigation switcher across mobile web (`< 64rem`) and native iOS or Android (`@effect/ui-native`).

Desktop viewports (`>= 64rem`) keep the persistent left `Sidebar` shell documented in [layout-and-shell.md](./layout-and-shell.md).
Below `64rem` and on native screens, navigation shifts to a floating bottom capsule (`MobileTabBar`) with an anchored switcher popover.

## Visual anatomy

```text
State A: Collapsed floating dock (pinned above bottom safe area)

  ┌──────────────────────────────────────┐    ┌────────┐
  │  ╭──────╮                            │    │        │
  │  │  📥  │     🎯       ★        ↕    │    │   ✎    │
  │  ╰──────╯                            │    │        │
  └──────────────────────────────────────┘    └────────┘
     Pinned 1   Pinned 2  Pinned 3  Switch     Quick CTA
     (active)                                  (detached)

State B: Expanded switcher popover (anchored above left capsule)

  ┌────────────────────────────────────┐
  │  Workspace Name ↕        ⚙     ✎   │  <- Workspace switcher + compact utilities
  ├────────────────────────────────────┤
  │  ╭──────────────────────────────╮  │
  │  │  📥  Inbox                3  │  │  <- Active destination pill
  │  ╰──────────────────────────────╯  │
  │     📝  Notes                      │
  │     ⭐  Favorites                  │
  │     📁  Spaces                     │
  │     👥  Team                       │
  │     ⚙   Settings                   │
  │     🔍  Search                     │
  └────────────────────────────────────┘      ┌────────┐
                                              │   ✎    │  <- Detached quick action
                                              └────────┘     stays pinned bottom-right
```

### Geometry and touch rules

- **Bottom safe-area clearance**: pin the dock `12px` above `env(safe-area-inset-bottom)` on mobile web and `SafeArea.insets.bottom + 12` on native. Give scrollable screen content matching bottom padding (`pb-24` on web, `safeAreaBottom + 88` on native) so the final row clears the dock.
- **Primary tab capsule**: use `56px` height (`h-14`), `radius.pill` (`9999px`), and `4px` inner padding. Hold 3 pinned primary tabs plus 1 switcher trigger (`ChevronsUpDown`).
- **Detached quick-action circle**: use `56x56px` (`size-14`, `radius.pill`), separated by `12px` (`gap-3`) on the trailing edge. Hold one contextual quick action, for example New Note or Compose. Keep it pinned bottom-right while the switcher popover is open.
- **Touch targets**: keep every icon button in the collapsed pill at least `48x44px` (`>= 44x44px`). Keep every destination row in the expanded switcher at least `44px` tall (`min-h-11`).
- **Active pill highlight**: signal selection with a translucent pill fill (`--glass-active`) and crisp foreground (`--fg`). Keep `font-weight` constant between idle and active states so text never shifts.
- **Expanded popover sizing**: set `width: min(304px, calc(100vw - 92px))` anchored bottom-left so it clears the `56px` trailing action button. Cap height at `min(70dvh, 460px)` with vertical scrolling when destinations exceed 8 rows.

## Clutch workspace mapping

| Slot or region           | Default Clutch workspace mapping                                          | Notes                                                      |
| ------------------------ | ------------------------------------------------------------------------- | ---------------------------------------------------------- |
| **Pinned tab 1**         | Primary workspace feed (for example Inbox or Home)                        | Supports optional unread count badge or status dot         |
| **Pinned tab 2**         | Primary work surface (for example Notes or Issues)                        | Mirrors the most-visited desktop sidebar item              |
| **Pinned tab 3**         | Secondary frequent view (for example Favorites or Activity)               | Customizable per product built on Clutch                   |
| **4th slot (`↕`)**       | **Navigation Switcher** (`ChevronsUpDown`)                                | Expands the anchored destination popover                   |
| **Detached action CTA**  | **Contextual Compose or Quick Create** (`SquarePen`)                      | Keeps creation one thumb tap away on every screen          |
| **Popover header left**  | **Workspace Switcher** (`<Workspace> ↕`)                                  | Switches active org, project, or space                     |
| **Popover header right** | **Display or Filter** (`SlidersHorizontal`) and **Compose** (`SquarePen`) | Optional compact header utilities                          |
| **Popover list**         | Full destination list (`Spaces`, `Team`, `Settings`, `Search`, `Gallery`) | Single source of truth shared with desktop `Sidebar` items |

## Semantic tokens (web and native)

Define four semantic floating-glass tokens in `packages/design-system/ui/theme.css` and compile them into `packages/design-system/ui/native-tokens.ts` through `tools/design-tokens.ts`.
Both light and dark schemes then work without hardcoded colors:

| Token             | Dark value               | Light value              | Purpose                                               |
| ----------------- | ------------------------ | ------------------------ | ----------------------------------------------------- |
| `--glass-surface` | `rgb(24 25 30 / 78%)`    | `rgb(255 255 255 / 82%)` | Translucent floating capsule and switcher fill        |
| `--glass-active`  | `rgb(255 255 255 / 11%)` | `rgb(15 23 42 / 8%)`     | Active tab capsule and active popover row fill        |
| `--glass-border`  | `rgb(255 255 255 / 12%)` | `rgb(15 23 42 / 10%)`    | Specular hairline rim on floating glass pills         |
| `--radius-sheet`  | `1.5rem` (`24px`)        | `1.5rem` (`24px`)        | Corner radius for the expanded floating switcher card |

Web-only glass enhancements live in a web-internal StyleX module:

- `backdropFilter: 'blur(20px) saturate(1.4)'`
- Ambient drop shadow plus a `1px` top inner specular sheen (`inset 0 1px 0 rgb(255 255 255 / 8%)`)

## Cross-platform component contract

Follow Clutch's web/native parity architecture in [styling.md](../contributing/architecture/styling.md).
The planned `MobileTabBar` component splits into five modules under `packages/design-system/ui/`:

```text
mobile-tab-bar-options.ts        Shared TypeScript options and item types
mobile-tab-bar-state.ts          Pure Effect UI state machine (controlled/uncontrolled open)
styles/mobile-tab-bar.ts         Cross-platform StyleX layout, spacing, radii, and glass tokens
web/mobile-tab-bar.ts            Web adapter (fixed bottom dock, backdrop blur, Escape dismissal)
native/mobile-tab-bar.ts         Native adapter (@effect/ui-native SafeArea, Modal, Pressable)
```

### Shared options shape

```ts
export type MobileTabBarItem<M> = {
  readonly id: string;
  readonly label: string;
  readonly icon: IconNode;
  /** Up to 3 items appear directly inside the collapsed bottom capsule. */
  readonly pinned?: boolean;
  readonly badge?: number;
  readonly badgeTone?: 'default' | 'warning' | 'info';
  readonly onPress: M;
};

export type MobileTabBarAction<M> = {
  readonly label: string;
  readonly icon: IconNode;
  readonly onPress: M;
};

export type MobileTabBarOptions<M> = {
  readonly key?: string;
  readonly label?: string;
  readonly activeId: string;
  readonly items: ReadonlyArray<MobileTabBarItem<M>>;
  readonly workspaceTitle?: string;
  readonly onWorkspacePress?: M;
  readonly headerActions?: ReadonlyArray<MobileTabBarAction<M>>;
  readonly quickAction?: MobileTabBarAction<M>;
  readonly open?: boolean;
  readonly onOpenChange?: (open: boolean) => M | undefined;
};
```

### Shared state and platform adapters

- **Shared state machine**: mirror `packages/design-system/ui/ix-popover-state.ts` with controlled or uncontrolled `open` state, zero DOM imports, and `TestHost` coverage.
- **Shared styles**: define cross-platform layout, spacing, typography, radii, and semantic glass colors, compiled for native through `tools/design-tokens.ts`.
- **Web adapter**: render a fixed bottom container with `env(safe-area-inset-bottom)`, frosted `backdrop-filter` glass, a scrim-dismissible popover, `Escape` key closing, and ARIA menu semantics.
- **Native adapter**: compose directly from `@effect/ui-native/kit`:
  - `SafeArea` positions the floating dock above the iOS home indicator and Android gesture bar.
  - `Pressable` handles tab selection with `accessibilityRole="tab"`, `accessibilityState={{ selected }}`, and optional haptic feedback (`Vibration`).
  - Transparent `Modal` (wired to `requestClose` and Android `BackHandler`) renders the scrim and anchored switcher above `Stack` screens and `VirtualList` scrollables.
  - **Progressive glass enhancement**: default to zero-dependency translucent surfaces through `--glass-surface` and `--glass-border`. Apps on Expo 58+ or iOS 26 can optionally back the surfaces with `expo-glass-effect` or `expo-blur` without changing the component API.

## Motion, layering, and accessibility

- **Compositor-only motion**: animate popover open and close strictly with `transform` (`translateY(8px) scale(0.96)` to `translateY(0) scale(1)`) and `opacity`. Use `--ease-out` (`180ms` enter, `120ms` exit) and disable scale or slide under `prefers-reduced-motion: reduce`.
- **Layering order**: stack `Screen content`, then `MobileTabBar`, then `Sheet`, `Drawer`, and `Dialog`. Modals and detail sheets cover the dock cleanly. Pushing a deep detail route on native `Stack` hides the dock until back at root level.
- **Accessibility**:
  - Give every icon-only tab and quick-action button an explicit accessible name (`aria-label` or `accessibilityLabel`).
  - Mark the active pinned tab with `aria-current="page"` on web and `accessibilityState={{ selected: true }}` on native.
  - Expose `aria-expanded` and `aria-haspopup="menu"` on the switcher trigger, and restore focus when dismissed through `Escape` or a scrim click.

## Phased rollout plan

1. **Phase 1: Design tokens and shared `MobileTabBar` component.**
   - Add `--glass-surface`, `--glass-active`, `--glass-border`, and `--radius-sheet` to `packages/design-system/ui/theme.css` and run `tools/design-tokens.ts`.
   - Implement the shared options, state machine, cross-platform styles, web adapter, native adapter, and `/gallery` specimen with full web/native parity checks.
2. **Phase 2: Responsive shell integration (`apps/web` and `apps/native`).**
   - Replace the `< 64rem` mobile top drawer bar in `apps/web/src/app.ts` with a minimal header and floating `MobileTabBar` (`desktop:hidden`).
   - Integrate `MobileTabBar` around root-level tabs in `apps/native/src/app.ts`, hiding automatically when `stack.length > 1`.
3. **Phase 3: Native Liquid Glass and gesture polish.**
   - Add optional `expo-glass-effect` or `expo-blur` backing on iOS and upward swipe (`Pan` from `@effect/ui-native/kit`) on the bottom pill to open the switcher.
