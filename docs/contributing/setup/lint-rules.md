# Lint and format rules

[Oxlint configuration](../../../oxlint.config.ts) is the source for import
boundaries, which presets apply and their exceptions. Run the checks with
`mise exec -- bun run check`. Use the examples in the lint tests to resolve
questions about a specific rule.

## How a rule is chosen

Use the base preset. When a rule gives a false positive, configure it in
the shared lint policy and record why. Apply [shrink-only ratchets](../decisions/0001-allow-shrink-only-ratchets.md)
to existing violations rather than adding new exceptions. Review the diff
when the preset changes.

A design rule's message names what to use instead and why, in one sentence.
The [message test](../../../tools/lint/rule-messages.test.ts) holds this for
the class, component and layout rules.

## CSS

[Stylelint config](../../../stylelint.config.ts) and its
[tests](../../../tools/lint/stylelint-config.test.ts) enforce
[compositor-only motion](../../principles/compositor-only-motion.md).

## Tailwind classes

[Class policy tests](../../../tools/lint/class-policy.test.ts) exercise token
use, motion, variant selectors and fallback behavior.

## Design-system components

A raw control loses the behavior of its design-system wrapper. If no variant
fits a real use case, improve the component instead of replacing it in a
feature. Every product `Button` passes an explicit `variant` through
`repo-components/require-button-variant` so screens keep one primary action.
[Component policy tests](../../../tools/lint/component-policy.test.ts)
cover these rules.

### Ratchet a rule

Use `mise exec -- bun run clutch ratchet --help`. To count a plugin's
violations, use [lint-counts](../../../tools/lint/lint-counts.ts). An existing
ratchet's count can only go down.

## Common UI mistakes

`repo-ui` holds the [common UI mistakes](../../../DESIGN.md#common-ui-mistakes)
that a machine can see, in `apps/web`, `apps/native` and `features`. The
design system and tests are exempt.

| Rule                         | Fails                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------- |
| `repo-ui/no-loading-text`    | Loading as plain text in `.children(...)`, such as `'Loading…'`. Use `Skeleton`       |
| `repo-ui/placeholder-label`  | A placeholder with no visible label: no `Field`, `label`, `h.label`, id or labelledby |
| `repo-ui/icon-button-name`   | An `IconButton` with no `ariaLabel`, `aria-label` or `accessibilityLabel` of its own  |
| `repo-ui/control-label`      | A `Switch` or `Checkbox` named only by `aria-label`, in a row that shows a title      |
| `repo-ui/vague-action-label` | A button labelled "OK", "Submit" or "Yes"                                             |

The rules read the Effect UI call style, `Button(h, { label })` and
`h.p.children(...)`. They follow no value through a variable, so check those
cases in review. Old sites wait in the `ui-<rule>` ratchets of
`.clutch/ratchets.json`. The [rule tests](../../../tools/lint/ui-mistakes-policy.test.ts)
show each case.

## Feature gates

Use the feature generator to register a gate. Make all entry points call
it, and exercise direct links independently of navigation.
[Gate policy tests](../../../tools/lint/gate-policy.test.ts).

## Client code

Client views use Effect UI. Queries read the pool and Commands write through
it. Consult the [client rule tests](../../../tools/lint/client-rules.test.ts)
and the [client architecture](../architecture/client.md).

## Escape hatches

Validate external input at the boundary. The
[type-assertion tests](../../../tools/lint/type-assertions.test.ts) cover
the cast policy across apps, packages and tooling.

## Test files

[Test policy fixtures](../../../tools/lint/test-policy.test.ts) cover
hiding tests, retries, snapshots and assertions. Review still has to ask
whether a passing assertion proves an outcome that matters.

## Effect code

[Effect policy test cases](../../../tools/lint/client-rules.test.ts) cover
callback purity, edge execution and tagged errors. See
[server boundaries](../architecture/server.md#edges-and-errors).

## Determinism

Use a stamped command input for an ID or time that a replay must preserve.
[Determinism tests](../../../tools/lint/determinism-policy.test.ts) show
where the lint rule applies.

## Layout

Size components to their containers. Only the host should depend on the
viewport. [Layout tests](../../../tools/lint/layout-policy.test.ts) describe
the lint coverage. The rule does not follow a viewport value through an
object or function call, so check those cases in review.

## Formatting

[Oxfmt settings](../../../.oxfmtrc.json) are authoritative. Keep the
native build fingerprint excluded because the native builder owns its format.

## Shared feature behavior

[Feature policy](../../../tools/lint/feature-policy.test.ts) checks common
declarations and imports. Use [application ownership](../architecture/application.md)
to decide whether focus, hover or a drawer is an ordinary platform concern
or whether it changes domain behavior.
