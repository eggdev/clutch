# Porting a component to Effect UI

Every component in `../next-app/components/ui/` gets an Effect UI port in
`src/components/ui/` that renders the same pixels and behaves the same way:
same DOM shape, same Tailwind classes, same states, same keyboard and pointer
behavior, same animations. React, Next.js, Radix and every other React library
are gone from the port. The Next app stays only as the visual baseline.

The bar for "done" is `node scripts/compare.mjs --dark <demo>` printing `PASS`
for light and dark, with `text=same`, no `effect-errors`, and steps that cover
the component's interactions. A PASS is not enough when `blob=` is high on a
settled snap: `blob` is the diff density of the densest 32x32 tile, and a
small element in the wrong place passes the page-wide 0.2% while filling its
tile. Open that snap's diff image and fix what it shows.

## Read these first

- `src/components/ui/button.ts`: a stateless component with variants (cva),
  `asChild` through an `element` option, an icon.
- `src/components/ui/tabs.ts`: a stateful component over a kit headless
  component (`effect/ui/kit`), Radix-style controllable state
  (`defaultValue` / `value` + `onValueChange`), Radix `data-state` attributes,
  a motion `layoutId` indicator, and Mounts that reproduce Radix focus
  behavior.
- `src/components/ui/card.ts`, `src/components/theme-provider.ts`.
- `src/lib/motion.ts` (motion/react equivalents), `src/lib/icons.ts`
  (lucide-react equivalent markup).
- Effect UI docs: `node_modules/effect/ai-docs/src/90_ui/**/LLMS.md` and the
  module JSDoc in `node_modules/effect/src/ui/` (`Component.ts`, `Mount.ts`,
  `View.ts`, `html/Html.ts`, `kit/<Name>.ts`). Kit modules document their
  anatomy, data attributes, keyboard behavior and examples at the top.

## Files you write for a component `<name>`

| File | What |
| --- | --- |
| `src/components/ui/<name>.ts` | The port. Charts keep their sub-path: `src/components/ui/charts/heatmap/x.ts`. A `*.module.css` file is copied next to it unchanged and imported the same way (Vite supports CSS modules). |
| `src/gallery/demos/<demo>.ts` | Effect demo: default export is a component with no props. Use `stateless(name, (h) => …)` from `../demo.ts`, or `Html.component(...).make(...)` when the demo holds state. |
| `../next-app/gallery-demos/<demo>.tsx` | The same demo in React, with `"use client"` and a default-exported component. The registry is generated, do not edit `registry.ts`. |
| `gallery-steps/<demo>.json` | Interactions to replay on both apps (optional for a static component, required for anything interactive). |

The two demos must contain the same content in the same structure. Both pages
are wrapped in the same stage (`<main class="min-h-svh bg-background p-10
text-foreground"><div id="stage" class="w-[960px]">`). Keep each demo small
enough to fit in about 1280×800 unless the component needs more.

One demo per component is typical; a family (`chart-bar-*`) may share one
demo per file or one demo for several. A demo name is a file name: lowercase
kebab case.

## Do not touch

Shared files belong to the lead: `src/lib/*`, `src/app/*`, `src/main.ts`,
`src/styles/*`, `scripts/*`, `src/gallery/demo.ts`, `index.html`,
`package.json`, `tsconfig.json`, `vite.config.ts`, and other agents'
components. Do not edit the original components in `../next-app/components/`.
Do not start or stop the dev servers. Do not install packages; if you need
one, say so in your report.

If you need a helper that does not exist, write it inside your own component
file (or a private file next to it, such as `src/components/ui/_select-internal.ts`)
and mention it in your report. Lucide icons: define them in your own file, do
not add them to `src/lib/icons.ts`:

```ts
import { define, Icon } from "@/lib/icons"
import ChevronDownNode from "lucide/dist/esm/icons/chevron-down.js"
const ChevronDown = define("chevron-down", ChevronDownNode)
// Icon(h, ChevronDown, { className: "size-4" })
```

Do the work yourself: do not spawn subagents or forks. The lead caps how many
agents run at once so the machine stays usable, and forks break that cap.
Run compare on one or two demos at a time.

## Checking your work

The servers are already running: Vite on `:5199` (hot reload), and the
baseline, a production build of next-app, on `:3299`. Do not start them.
The port matches production React, as it ships; the Next dev server on
`:3199` (Strict Mode, slower renders) is only for debugging an original.
The production build does not hot reload: after a change to next-app (a
gallery demo or an original), ask the coordinator to rebuild it.

```sh
# Types: only errors in the files you name. Runs take turns and are
# incremental (seconds after the first). Never run `npx tsc` directly: a full
# check costs about 1.5 GB and two cores, and several agents run in parallel.
node scripts/typecheck.mjs <name> <name2> charts/line

# Pixels and behavior: light and dark, every snap in the steps file.
node scripts/compare.mjs --dark <demo> [<demo>...]

# Look at a difference: crop a region of a snap (x y w h in page px, scale).
node scripts/crop.mjs .compare/<demo>/<scheme>-<n>-<label> 0 0 600 300 2
# then Read the resulting .compare/<demo>/<scheme>-<n>-<label>-crop.png

# Dump the DOM of the stage in both apps to compare markup.
node scripts/inspect.mjs <demo>
```

`REDUCED_MOTION=1 node scripts/compare.mjs ...` runs both pages with
`prefers-reduced-motion: reduce`, to check reduced-motion paths.

Output lands in `.compare/<demo>/`: `<scheme>-<n>-<label>-{next,effect,diff}.png`.
`.compare` is a symlink to `.compare.noindex`: macOS Spotlight skips folders
named `*.noindex`, so the thousands of throwaway screenshots are not indexed.
Keep any new screenshot output under `.compare/`.
Read the PNGs with the Read tool to see what differs. Iterate until PASS.
The threshold is 0.2% of pixels; aim for 0.000% on static states. A small
diff on a mid-animation snap is acceptable; on a settled state it is a bug.

Steps file actions (each an object with `action`):
`click` and `dblclick` (`force: true` for a disabled target), `hover`, `focus`,
`fill` (`value`), `type` (`value`), `press` (`key`, e.g. `"Tab"`,
`"ArrowDown"`, `"Escape"`, `"Enter"`), `wait` (`ms`), `mouse` (`x`, `y`, optional `steps` for intermediate moves), `down` / `up` (mouse button, for drags), `wheel` (`dx`, `dy` at the pointer), `paste` (`value`; a real bubbling paste event with that text/plain on the focused element, or on the target when one is given), `keydown` / `keyup` (`key`; hold a modifier such as `Control` across other steps), `touch` (`type` start, move, end or cancel; `points` [{x, y}], two points pinch; the page gets touch support only when the demo's steps touch),
`snap` (`label`, optional `ms` to wait before the screenshot, default 900).
Targets: `role` + `name`, `text`, `label`, `placeholder`, or `selector`, with
optional `nth` and `exact`. Example: `gallery-steps/tabs.json`.

## Effect UI patterns

Component:

```ts
const Thing = Html.component({ name, props, model, message, events }).make({
  init: ($) => ({ ... }),
  update: { Msg: ($, payload) => $.evolve({ ... }).emit(Events.X({ ... })) },
  view: (h, model) => h.div.class("...").children(...)
})
```

- A stateless component is just a function `(h: Html.H<M>, options) => builder`
  that returns an element builder, like `Button(h, { variant })`. The caller
  chains `.children(...)`, `.key(...)`, `.attr(...)` on the result.
- Stateful styled components wrap a headless state component (see
  `TabsState` in `tabs.ts`) and take a `view: (parts) => content` callback, so
  the caller composes the parts like React children.
- Kit parts overwrite attributes the consumer set before the part. Set your
  own overrides after calling the part: `parts.tab({ element }).attr("disabled", ...)`.
- `.class(x)` appends to the class list; use `.attr("class", cn(base, className))`
  when the caller's class must merge with tailwind-merge semantics, as `cn` does
  in the original.
- `.forward((chain) => ...)` puts the caller's later chain (children, attrs) on
  an inner element (see the trigger in `tabs.ts`).
- Radix renders `data-state="open|closed|active|inactive|checked|unchecked"`
  and `data-orientation`, `data-disabled`, `data-side`, `data-align`. The
  original class strings depend on them (`data-[state=open]:animate-in`), so
  set the same attributes in your styled parts, from the kit's state. Keep the
  original class strings verbatim.
- DOM behavior the kit does not cover (Radix focus quirks, measuring,
  observers, timers for typing effects): a `Mount.make(name, { args }, (node) => Effect)`
  attached with `.onMount(...)`. Use `Effect.acquireRelease` for listeners.
  Use `Mount.makeStream` when the DOM must send messages back.
  An element takes one mount: a second `.onMount` throws. `motion(...)` and
  `Presence` are mounts too. When an element needs two behaviors, write one
  mount that does both, or put one on a wrapper or child element only when
  the original has that element too (the DOM must stay the same).
- In a headless state component (`parts:`), attach mounts and `.on(...)`
  handlers inside a `p.part(...)` decorator: one attached by the wrapper's
  view is routed to the caller's component, not to the state component.
- `.children(...)`: flatten nested arrays (`.flat()`), and key same-tag
  siblings that come and go, or a mount can move to the wrong element. For a
  conditional child in a headless view, an empty string is safer than
  `undefined`.
- There is no `mouseenter` / `mouseleave`: use `pointerenter` / `pointerleave`.
- motion's `animate` on SVG elements reads the `opacity` attribute, not the
  style.
- Pass SVG attribute values as strings. Two builders saw the patcher drop a
  numeric attribute (`x`, `width`, `rx`) when a sibling attribute changed
  (`seat-map.ts`, `semantic-zoom.ts` `svgAttrs`). Not yet reduced to a repro.
- Tailwind's dev CSS picks up classes from new files a few seconds after they
  are written; a compare right after creating a file can show missing
  utilities. Rerun before chasing it. If they still do not appear, run
  `touch src/styles/globals.css` (it changes only the mtime) to make the
  plugin rescan.
- Motion: `motion({ initial, animate, transition, layoutId, layout, whileHover, whileTap })`
  as a mount plus `.style(firstStyle(options))` for the first paint, or
  `motionEl(builder, options)` for both. Exit animations: `Presence` +
  `presence({ present, initial, animate, exit, transition })` in `src/lib/motion.ts`.
  Respect `prefers-reduced-motion` the way the original does.
- Text: React splits `{a} b` into separate text nodes; the Effect renderer
  merges adjacent strings. Write the Next demo text with template literals
  (`{`${a} b`}`) so both render one text node.
- Ids: `h.id("prefix", key)` gives a stable unique id, like `useId`.
- Keys of stateful components (kit components, your own `Html.component`s)
  must be unique across the whole page, not just among siblings: two
  `Avatar`s keyed `avatar-0` under different parents break the page. Prefix
  index keys with an instance id: `${h.id("avatar-group", key)}-${i}`, and
  give a composite component an optional `key` option it passes down.

TypeScript (`strict`, `exactOptionalPropertyTypes`):

- Never use `ReturnType<typeof h.p>`; write `ReturnType<Html.H<M>["div"]["attr"]>`.
- A view callback's content type: `C extends View.Content<M, any>`.
- Pass optional props by conditional spread:
  `...(x === undefined ? {} : { x })`.
- `as any` at a builder boundary is acceptable when the types fight you and
  the runtime shape is right; keep it local.

## Third-party React libraries

| Original | Port with |
| --- | --- |
| `@radix-ui/*`, `@base-ui/react` | `effect/ui/kit` headless components plus the Radix attributes and behaviors above |
| `lucide-react` | `Icon` + `define` from `@/lib/icons` |
| `motion/react` | `@/lib/motion` (vanilla `motion` underneath) |
| `cmdk` | kit `Combobox` / `Typeahead` / `ListNavigation`, cmdk's markup and `cmdk-*` attributes |
| `input-otp` | kit `OTPField` |
| `react-day-picker` | kit `Calendar` / `RangeCalendar` with react-day-picker's markup and classes |
| `sonner`, Radix toast | kit `Toast` / `Toaster` |
| `embla-carousel-react` | `embla-carousel` (vanilla) in a Mount |
| `@number-flow/react` | `number-flow` (vanilla custom element) |
| `react-resizable-panels` | your own Mount (pointer drag + flex-basis) |
| `@dnd-kit/*` | kit `SortableList` or your own pointer Mount |
| `react-hook-form` | kit `Form` / `Field` |
| `recharts`, `@visx/*` | SVG built with `d3-scale`, `d3-shape`, `d3-array`, `d3-geo`, `d3-sankey`, `d3-hierarchy` (installed), matching the original SVG output |

## Report

End with: the components ported, the demos and their compare result for light
and dark (paste the PASS/FAIL lines), anything that is not identical and why,
and any helper or package you needed from the lead.
