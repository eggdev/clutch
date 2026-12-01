# Lint and format rules

[`oxlint.config.ts`](../../../oxlint.config.ts) holds the lint baseline. It
extends the `core` preset of [Ultracite](https://github.com/haydenbleasel/ultracite),
configures Effect UI boundaries for [client code](#client-code), and then
states each choice that differs from them. The repository import policy
is in the same file. See [import boundaries](../import-boundaries.md).

## How a rule is chosen

1. **Ultracite is the base.** Its `core` preset turns on about 470 rules. The
   version is pinned in `package.json`.
2. **Decide a rule when it fires.** A rule that raises no error costs nothing,
   so it stays as Ultracite sets it. When a rule fires on real code, keep it,
   turn it off or set its options. Write the choice in `oxlint.config.ts` with
   a comment that gives the reason.
3. **No suppression comments.** A rule is on everywhere or off everywhere. A
   rule with legitimate exceptions is configured or turned off, with the
   reason. It is never silenced in one file. An adopted repository may ratchet
   a rule that it turns on late: old violations stay counted per file, and the
   count may only go down. See
   [decision 0001](../decisions/0001-allow-shrink-only-ratchets.md). The `check-suppressions` target
   rejects each lint and type suppression comment, `@ts-expect-error` too. It
   reads the files that git tracks or would track, so it leaves out a folder
   that git ignores, such as a generated native project.
4. **An Ultracite upgrade is a reviewed change.** Read the preset diff. Run the
   lint, and decide each new rule that fires, as in step 2.

## Choices

The comments in `oxlint.config.ts` are the record. In short:

| Kind          | Rules                                                                                                                                                                             |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Style         | Function declarations, `Array<T>`, `type` over `interface`, named exports                                                                                                         |
| Off           | `sort-keys`, `no-await-in-loop`, `promise/avoid-new`, `default-case`, `prefer-named-capture-group`, `no-plusplus`, `no-bitwise`, and two rules that another rule already covers   |
| Configured    | `prefer-destructuring` for objects only                                                                                                                                           |
| Added         | `anti-slop/no-chained-type-assertions` and `anti-slop/no-widen-then-assert` from Ultracite's anti-slop plugin. They reject `x as unknown as T`. The rest of that preset stays off |
| Default files | Config files, lint plugins and Worker entries (`apps/*/src/worker.ts`) that a tool loads by default export may use one                                                            |

`typescript/no-explicit-any`, non-null assertions and TypeScript suppression
comments are explicitly forbidden. `no-warning-comments` comes from the preset. A
marker comment such as FIXME or HACK fails lint. Record the work in an issue.

## CSS

Stylelint lints each `.css` file. [`stylelint.config.ts`](../../../stylelint.config.ts)
enforces [compositor-only motion](../../principles/compositor-only-motion.md).
`tools/lint/stylelint-config.test.ts` proves each rule with CSS that passes and
CSS that fails.

| Rule                                             | Rejects                                                        |
| ------------------------------------------------ | -------------------------------------------------------------- |
| `plugin/no-low-performance-animation-properties` | A transition or keyframe on a layout property, or on `all`     |
| `declaration-property-value-disallowed-list`     | A duration literal in `transition` or `animation`. Use a token |
| `declaration-property-value-allowed-list`        | A `--speed-*` token longer than 350 ms                         |

The plugin allows four paint properties for short hover and focus changes:
`color`, `background-color`, `border-color` and `fill`.

## Tailwind classes

Stylelint does not read class names in TSX. The `repo-classes` oxlint plugin is
[`tools/lint/class-policy.mjs`](../../../tools/lint/class-policy.mjs). It reads
the strings in `className` and `class` attributes. It also reads the strings in
calls to `cn`, `clsx`, `cx`, `cva`, `tv`, `twMerge` and `twJoin`. It enforces
[tokens for every visual value](../../principles/design-tokens.md) and
[compositor-only motion](../../principles/compositor-only-motion.md).
`tools/lint/class-policy.test.ts` proves each rule with classes that pass and
classes that fail.

| Rule                  | Rejects                                                                         |
| --------------------- | ------------------------------------------------------------------------------- |
| `no-arbitrary-values` | A value in brackets, such as `bg-[#fff]`, `p-[13px]` or `[mask-type:luminance]` |
| `speed-tokens-only`   | A duration or delay that is not a speed token, such as `duration-300`           |
| `no-transition-all`   | `transition-all`                                                                |
| `no-dark-variant`     | The `dark:` variant                                                             |

Brackets in a variant select an element and stay allowed, such as
`data-[state=open]:` and `[&>svg]:`. A duration reads its token through the
variable shorthand: `duration-(--speed-quick)`.

## Design-system components

Product code renders the design system's components, not the raw platform
elements that they wrap. A raw `<button>` misses the focus ring, the touch
target and the tokens that `Button` carries, and each copy drifts on its own.
The `repo-components` oxlint plugin,
[`tools/lint/component-policy.mjs`](../../../tools/lint/component-policy.mjs),
enforces it. Sentry's `preferPrimitives` and Twenty's `no-twenty-ui-override`
do the same job.

| Rule                 | Rejects                                                                                |
| -------------------- | -------------------------------------------------------------------------------------- |
| `design-system-only` | A raw element that `packages/design-system/ui/` exports a component for, outside of it |

`wrapped` in the plugin is the one list. It maps each raw element to the
components that replace it, best first:

| Raw element                                                                 | Component                                                       |
| --------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `<button>`, and `Pressable` and the `Touchable*` family from `react-native` | `Button`, else `IconButton`                                     |
| `<input>`, and `TextInput` from `react-native`                              | `TextField`, `Input` or `TextInput`, by `type` where one exists |
| `<textarea>`, `<select>`, `<a>`                                             | `Textarea`, `NativeSelect` or `Select`, `Link`                  |
| `Switch` and `Text` from `react-native`                                     | `Switch`, `Text`                                                |

The rule reads the design system's exports at lint time. A raw element fails
only when one of its components exists, and the message names that component
and its import path. So the template, whose design system has `Button` and
`TextField`, rejects `<button>` and `<input>`. A project with a `Text`
component rejects `Text` from `react-native` too. Layout elements such as
`View`, `ScrollView` and `<div>` pass. The design system itself, test files
and `testing/` folders are exempt.

A product need that no component covers is a change to the design system: add
a variant or a component there, then use it. The notes row edits its title in
place with `TextField variant="inline"`, for example.

### Ratchet a rule

A project that turns this rule on with old call sites ratchets them, as
[decision 0001](../decisions/0001-allow-shrink-only-ratchets.md) allows. The
rule skips each file that the `design-system-only` ratchet in
`.clutch/ratchets.json` counts, and `clutch ratchet check` counts those files
with [`tools/lint/lint-counts.ts`](../../../tools/lint/lint-counts.ts). That
script runs oxlint with `REPO_LINT_ALL=1`, so the skip is off, and prints
`path:count` for one rule. A count may only go down. A file whose count reaches
0 leaves the ratchet at `clutch ratchet update`, and the rule covers it again.

```sh
mise exec -- bun run clutch ratchet add design-system-only \
  --command 'bun tools/lint/lint-counts.ts repo-components/design-system-only' \
  --files '{apps,features,packages}/**/*.tsx'
```

## Feature gates

The `repo-gates` oxlint plugin,
[`tools/lint/gate-policy.mjs`](../../../tools/lint/gate-policy.mjs), enforces
[one gate into each feature](../../principles/one-gate-per-feature.md). The
rule option in `oxlint.config.ts` is the registry. It maps each gated route to
its gate file and its route folder. The template registers `/notes`, with
`features/notes/gate.ts`. The `feature` generator adds each new route. The rule
applies to `apps/`, `features/` and `packages/`.

| Rule       | Rejects                                                                                                                           |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `one-gate` | A gated route in a navigation call (`push`, `replace`, `navigate`, `redirect`) or in an `href`, outside its gate and route folder |

A string that does not navigate, such as an analytics screen name, passes.
Tests may open a gated route directly to prove a cold deep link.

To gate a new feature:

1. Run the `feature` generator. It writes the gate and the route, and adds the
   route to the registry.
2. Write the gate: one function that settles the feature's needs, then
   navigates.
3. Change every way in to call the gate. Run the lint.

`tools/lint/gate-policy.test.ts` proves that a second way in fails and that a
name that does not navigate passes.

## Client code

Client code runs in the browser or on a device. It includes `apps/web`,
`apps/native`, features and each package's `ui/` section. Portable contracts
and local commands run there too.

| Rule                                                   | Rejects                                                          |
| ------------------------------------------------------ | ---------------------------------------------------------------- |
| `no-restricted-imports`                                | React imports in application views; use Effect UI                |
| `no-restricted-globals` and `no-restricted-properties` | Direct network and device storage outside the sync engine        |
| `repo-effect/run-at-edges`                             | Running Effect in reusable services or feature code              |
| `repo-components/design-system-only`                   | Wrapped raw controls, including Effect UI builders and kit calls |

Effect and Schema value imports are allowed. Typed Queries read the pool;
Commands write through it. The sync engine owns transport and persistence.
See [local first](../../principles/local-first.md).

## Escape hatches

A type assertion tells the compiler to trust a value, so a wrong shape gets
through. `typescript/consistent-type-assertions` rejects `as` and angle
casts in apps, features and packages. `as const` stays allowed.

Production repository mappings follow the same boundary-validation rule as other
application code. Renaming an app does not weaken the assertion ban.

Tooling and test fixtures retain their existing type-assertion policy. Chained
assertions, explicit `any`, non-null assertions and TypeScript suppression
comments remain forbidden throughout the repository. Runtime data crosses a
Schema or an explicit narrowing check before application logic uses it.

## Test files

The `repo-tests` plugin in `tools/lint/test-policy.mjs` runs on each test
file. It rejects skipped and focused tests, snapshots, tests with no
assertion, and tests that only check that a value exists. See
[test rules](../testing.md#test-rules).

| Rule                | Rejects                                                                                        |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| `no-hidden-tests`   | `test.skip`, `test.only`, `test.todo`, `xit` and the other ways to leave a test out of the run |
| `no-sleep-or-retry` | `Bun.sleep`, `Bun.sleepSync`, and a `retry` or `retries` option on `test` or `describe`        |
| `no-snapshots`      | `toMatchSnapshot` and the other snapshot matchers                                              |
| `assert-behavior`   | A test with no assertion, or with assertions that only check that a value exists               |

## Effect code

The `repo-effect` plugin,
[`tools/lint/effect-policy.mjs`](../../../tools/lint/effect-policy.mjs), has
four rules. `tools/lint/client-rules.test.ts` proves each rule with code that
passes and code that fails.

| Rule                       | Rejects                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `pure-component-callbacks` | Direct I/O, async handlers and Effect runners inside component initialization, updates, views and head callbacks         |
| `run-at-edges`             | `Effect.runPromise` and the other run calls outside `runtime/`, an app, `tools/` or a test                               |
| `tagged-errors`            | `throw`, an `async` function or `new Promise` in `service/` and `.server.ts` files of a `type:package` package           |
| `no-react-effects`         | `React.useEffect` and the other effect hooks through a default or namespace import of React, outside `packages/sync/ui/` |

A `type:tool` package, such as `packages/runtime`, is exempt from
`tagged-errors`.

## Determinism

The `repo-determinism` plugin,
[`tools/lint/determinism-policy.mjs`](../../../tools/lint/determinism-policy.mjs),
has one rule. [`tools/lint/determinism-policy.test.ts`](../../../tools/lint/determinism-policy.test.ts)
proves it with code that passes and code that fails.

| Rule              | Rejects                                                                                                                                                |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `no-ambient-time` | `Date.now()`, `new Date()` with no argument, `Math.random()`, `crypto.randomUUID()`, `crypto.getRandomValues()` and `performance.now()` in client code |

Client code here is an app that ships to a device, a feature, and the `ui/`,
`contract/` and `commands/` of a package. The object pool in `packages/sync`,
server files, tests and `testing/` are exempt. A command declares a `now` or
`new-id` stamp in its input, and the object pool fills it. See
[local-first sync](../architecture/local-first-sync.md).

A project that takes this rule with old call sites ratchets them, as it does
for [the design-system rule](#ratchet-a-rule). The rule skips each file that
the `no-ambient-time` ratchet counts.

```sh
mise exec -- bun run clutch ratchet add no-ambient-time \
  --command 'bun tools/lint/lint-counts.ts repo-determinism/no-ambient-time' \
  --files '{apps,features,packages}/**/*.{ts,tsx}'
```

## Layout

The `repo-layout` plugin,
[`tools/lint/layout-policy.mjs`](../../../tools/lint/layout-policy.mjs), has
one rule. [`tools/lint/layout-policy.test.ts`](../../../tools/lint/layout-policy.test.ts)
proves it with code that passes and code that fails.

| Rule                | Rejects                                                                                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `no-viewport-reads` | `window.innerWidth`, `outerWidth`, `screen.width`, `screen.availWidth`, `matchMedia` with a width query, and `useWindowDimensions()` and `Dimensions.get()` from React Native, in client code |

A component responds to its container, so only the app shell reads the
window width. The rule's `shell` option in `oxlint.config.ts` lists the shell
files: the root layout, `apps/web/src/app.ts`. Tests and `testing/`
are exempt. A query that does not read the width passes, such as
`(prefers-reduced-motion: reduce)`. A query that is not a string literal
fails, because lint cannot read it. A `matchMedia` or a window under a local
name fails too, because lint follows no local name. A type cast and `.bind`
hide nothing. The rule sees a direct name only: it does not follow a value
through a call, an object or an array. Review flags a read that the rule
does not see. See [mobile first](../../principles/mobile-first.md).

A project that takes this rule with old call sites ratchets them, as it does
for [the design-system rule](#ratchet-a-rule). The rule skips each file that
the `no-viewport-reads` ratchet counts.

## Formatting

Oxfmt formats each file. [`.oxfmtrc.json`](../../../.oxfmtrc.json) states each
setting, even where it matches the default, so a default change in an upgrade
does not reformat the repository.

| Setting           | Value      | Reason                                                           |
| ----------------- | ---------- | ---------------------------------------------------------------- |
| Quotes            | Single     | Matches the projects this template comes from                    |
| Line width        | 100        | Long type signatures and test names wrap less                    |
| Trailing commas   | `all`      | Function parameters get them too, so a new item changes one line |
| Imports           | Sorted     | Import order is never a review comment                           |
| `package.json`    | Sorted     | The same, for a file that many changes touch                     |
| Markdown wrapping | `preserve` | The formatter keeps the line breaks that a writer chose          |

The formatter leaves out `native-fingerprint.json`. The command `native:build`
writes that file, and it does not write the form of the formatter. Without that
entry, `format-check` fails after each native build.

## Run it

```sh
mise exec -- bun run check
mise exec -- bun x oxlint --fix <paths>
```

The pre-commit hook runs `oxlint --fix` and `stylelint --fix` on staged files. See
[Git hooks](./checks.md#git-hooks).

## Shared feature behavior

Feature web/native components consume the shared Definition and Logic emitted
under `model/`. The feature ownership policy checks declarations and imports.
Commands, Queries, Subscriptions and domain command imports belong to the shared
model. Ordinary platform components do not replace shared init/update logic.
A platform-only control may own focus, hover, drawers or similar transient state
under its explicit `presentation/` section. Host command composition remains a
platform adapter; the rule does not infer business semantics from expressions.
See [application ownership](../architecture/application.md).
