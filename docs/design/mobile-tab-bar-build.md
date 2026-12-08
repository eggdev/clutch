# Mobile tab bar build plan

**Status: planned.** Nothing on this page exists yet. The design it builds is [mobile navigation](./mobile-navigation.md).

## Semantic tokens to add (web and native)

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

## Phased rollout plan

1. **Phase 1: Design tokens and shared `MobileTabBar` component.**
   - Add `--glass-surface`, `--glass-active`, `--glass-border`, and `--radius-sheet` to `packages/design-system/ui/theme.css` and run `tools/design-tokens.ts`.
   - Implement the shared options, state machine, cross-platform styles, web adapter, native adapter, and `/gallery` specimen with full web/native parity checks.
2. **Phase 2: Responsive shell integration (`apps/web` and `apps/native`).**
   - Replace the `< 64rem` mobile top drawer bar in `apps/web/src/app.ts` with a minimal header and floating `MobileTabBar` (`desktop:hidden`).
   - Integrate `MobileTabBar` around root-level tabs in `apps/native/src/app.ts`, hiding automatically when `stack.length > 1`.
3. **Phase 3: Native Liquid Glass and gesture polish.**
   - Add optional `expo-glass-effect` or `expo-blur` backing on iOS and upward swipe (`Pan` from `@effect/ui-native/kit`) on the bottom pill to open the switcher.
