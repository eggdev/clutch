# Design a screen around the work

Clutch separates the template's **ergonomics kernel** (honest states, contrast,
44 by 44 pixel targets, return paths, and token checks) from the project's
**product genome** in [genome.md](./docs/design/genome.md).

Start every UI task with a compiled brief:

```sh
mise exec -- bun run clutch design context --surface <name> --task edit
```

It pulls only the relevant [product genome](./docs/design/genome.md),
[spatial archetype](./docs/design/archetypes.md),
[taste entries](./docs/design/taste/README.md),
[feel specimens](./docs/design/specimens/README.md), and co-located
`contract/presentation.ts` rules.

## Load-bearing rules

- **Start from the domain object.** Pick a
  [spatial archetype](./docs/design/archetypes.md) before shopping for controls.
  Run a subtraction pass and delete chrome that hides the decision.
- **Show the work first.** Give the list, map, document, or comparison the most
  space and contrast. Align related facts on shared edges. Group with spacing
  first. A border separates things that can change independently.
- **Expose actions in context.** A destination gets a link. Put frequent edits
  beside their values and occasional actions under More. Reveal advanced filters
  on demand and leave active constraints easy to clear.
- **Keep the path continuous.** Use the [shared shell](./docs/design/layout-and-shell.md)
  and [interaction defaults](./docs/design/interaction-defaults.md). On phones,
  open detail over the list. Back restores query, selection, scroll, and focus.
- **Honor platform craft and tokens.** Pick [color roles](./docs/design/tokens.md),
  [type, space, springs, and haptics](./docs/design/type-space-motion.md) by
  purpose. Clutch starts with near-black surfaces, quiet hairlines, Inter, and
  Geist Mono until a product genome replaces `theme.css`.

## Common UI mistakes

- Replacing filled buttons with outlines leaves the same decisions competing.
  Move each action to the point where it becomes useful.
- A placeholder disappears. Give fields persistent labels and icon controls
  accessible names. Keep keyboard focus visible and targets at least 44 by 44 px.
- A second submit while saving repeats the write. Show pending, failure, and
  recovery [where the action happened](./docs/design/ux.md#honest-states).

## Components

- Folders: `packages/design-system/ui/web`, `packages/design-system/ui/native`
- Outside the system: `ix-*`

Use the [chooser](./docs/design/components.md) after picking the archetype.
Record deliberate web and native divergence in each component's
`platformIdioms` metadata. [Design lint](./docs/contributing/setup/lint-rules.md#design-system-components)
reads the index built from these folders. For an existing app,
[check coverage](./docs/contributing/design-adoption.md) first.

## Pre-handoff UI checklist

[Walk the path, capture filmstrips, and inspect optics](./docs/design/ux.md#done-for-a-visible-change).
If the first thing you see is a toolbar, find what it pushed out of view.
