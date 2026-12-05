# Charts port: status and guide

Port of `next-app/components/ui/charts/` to Effect UI. Same file names (`.ts`), same pixels, no React.
Public API: `index.ts`. Gallery demos: `charts-line`, `charts-area`, `charts-line-loading`, `charts-area-loading`, and the bar family listed below.

## Ported

| Area | Files |
| --- | --- |
| Pure copies (no React) | `chart-formatters`, `animation`, `motion-utils`, `chart-phase`, `y-axis-ticks`, `responsive-chart-label-count`, `line-loading-timing`, `fade-edges`, `indicator-fade`, `decimate-time-series`, `filter-data-by-x-domain`, `generate-chart-skeleton-data`, `series-path-utils`, `highlight-segment-bounds`, `chart-scale`, `y-domain-utils`, `y-axis-scales`, `date-ranges`, `profit-loss-segments`, `area-value-label-layout`, `band-geometry`, `reference-area-geometry`, `projection-utils`, `trend-line-utils`, `bollinger`, `chart-brush-layout` |
| Context and layout | `chart-context` (types, `chartCssVars`, `yScaleFor`), `chart-config-context`, `chart-parent-size`, `chart-message`, `chart-keys` |
| Engine | `time-series-chart-shell` (`TimeSeriesChart`), `use-chart-interaction`, `use-chart-phase-orchestrator`, `use-scheduled-tooltip`, `use-animated-series-path` (the data-change morph), `use-animated-band`, `chart-reveal-clip`, `chart-loading-label`, `shimmering-text` |
| Chrome | `grid` (+ `use-grid-shimmer`), `x-axis`, `y-axis` (with label enter and exit), `background`, `weekends`, `deadline` |
| Tooltip | `tooltip/` (`chart-tooltip`, `tooltip-box` with `entrance` and `exit`, `tooltip-content`, `tooltip-dot`, `tooltip-indicator`, `date-ticker`) |
| Legend | `chart-legend`, `chart-legend-hover` (`ChartLegendHoverProvider`, uncontrolled or controlled), `legend/` (`Legend`, `LegendProgress` verified against base-ui), `profit-loss-legend`, `profit-loss-legend-hover` |
| Series | `line` (dash tail, markers, morph), `area` (markers, value labels), `area-gradient-defs`, `area-value-labels`, `series-hover-dim`, `highlight-segment` (morphs with the line), `use-highlight-segment`, `series-highlight-layer`, `series-markers`, `series-point-marker`, `line-series-terminal-marker`, `dash-tail-stroke`, `series-dash-tail-overlay`, `markers/` (`ChartMarkers`, `MarkerGroup`), `profit-loss-line` |
| Annotations | `reference-area` (+ `-config`, `-geometry`, `-registration-context`), `band` (+ `-config`, `-geometry`, `use-animated-band`), `projection-line` (+ `-config`, `-utils`, `-end-marker`), `trend-line` (+ `-utils`), `line-backdrop`, `pattern-preset` + `patterns/` (lines, circles) |
| Brush | `chart-brush`, `chart-brush-handle`, `chart-brush-layout`, `chart-brush-selection-overlay`, `chart-brush-track-overlay`, `visx-brush` (private helper) |
| Loading | `line-chart-loading`, `area-chart-loading`, `line-loading-pulse`, `loading-sweep` (also `BarLoadingSkeleton`) |
| Charts | `line-chart`, `area-chart` |
| Private helpers (no original) | `visx-scale`, `visx-shapes` (the slice of `@visx/scale`, `shape`, `grid`, `group`, `curve` the charts use, over d3), `visx-brush`, `chart-motion`, `chart-keys`, `chart-message`, `time-series-chart-shell` |

Gallery demos (both apps, steps in `gallery-steps/`): `charts-line`, `charts-area`, `charts-line-loading`, `charts-area-loading`, `charts-line-data-change`, `charts-line-dash-data-change`, `charts-area-data-change`, `charts-line-tooltip-entrance`, `charts-line-phase`, `charts-line-markers`, `charts-line-dash-tail`, `charts-area-value-labels`, `charts-markers`, `charts-line-weekends`, `charts-line-background`, `charts-line-backdrop` (a second chart passes custom `children`), `charts-line-deadline`, `charts-line-date-ranges`, `charts-line-profit-loss`, `charts-legend-hover`, `charts-legend-progress`, plus the annotation and brush demos listed in the section below.

## Not ported or not identical

- Dash tail: ported, with the original's linear estimate of the dash start length. `Weekends`, `Deadline`, `TrendLine` and `ReferenceArea` work on time scales and, inside a `BarChart`, on band scales (the original has no linear x-scale path, so there is none here either). Patterns: lines, circles, hexagons, waves and path are all ported (`visx-pattern.ts`, `patterns/`).
- `ProfitLossLine` reads the hovered index as the original does: from `ProfitLossLegendHoverProvider(h, { key, view })` (module state while `view` runs, like `BarDepthProvider`; `useProfitLossLegendHover()` reads it), or from an explicit `hoveredIndex` option, which wins.
- Hover events use `pointerenter` and `pointerleave` (Effect UI has no `mouseenter` or `mouseleave`). `ChartMarkers` listens to native `mouseenter` and `mouseleave` through a mount.
- `entrance={false}` quirk: `TooltipBox` with `entrance: false` and `animate: true` stays pinned at the first position, as the original does. The demo `charts-line-tooltip-entrance` covers it.
- The loading pulse loop restarts inside `PulseClipMount` instead of via a `pulseEpoch`. `onLoadingPulseCycleComplete` still fires once per cycle.
- `LineBackdrop` takes children as content (a node) or as a factory `(h, { width, height }) => svg`. `TrendLine` in a `BarChart` regresses over the category index and draws in the `seriesOverlay` layer (above the bars, as in the original). `ReferenceAreaRegistrationContext` is a stub: the `referenceArea` field of the `ChartChild` replaces it. Projection has no mid-animation snap.
- Brush: ported with `visx-brush.ts`, the slice of `@visx/brush` the original uses. `gallery-steps/charts-brush.json` drags with `down`, `mouse` (with `steps`) and `up`: create, move, resize right and left, a second press right after a release, and a pattern strip move, each with a mid-drag and a settled snap. The selection is drawn from state that comes back through a message, so a press within milliseconds of a release can reach the overlay before the selection rect exists; `hitFromState` hit-tests that press against the extent the chart already holds. Further drags were checked with a Playwright script: clamp left, a handle dragged across the other, reverse select, click on the selection.
- Compare noise: mid-animation snaps vary with timing, so the data-change demos take their mid snaps early (150 ms) or late (400 ms) where both sides agree. A dev-server reload while another agent edits files can fail one snap on one theme. Rerun; it passes when the tree is quiet.
- Not started here: the line and area loading variants not listed above, y-axis variants, and every other file in the original `index.ts` not listed above. The bar family, composed, candlestick, bar depth, bar squares, bar-chart-loading and the patterns are ported: see the next section.

## Internals added for the time-series gaps

- **Data-change morph** (`use-animated-series-path.ts`). `animatedSeriesPath(h, ctx, { dataKey, yAxisId, curve, enabled, slot, dashFrac?, closeY? })` returns `{ pathD, path }`. `path` is an `h.path` builder with `SeriesPathMount` attached; the mount owns `d` (and the head `stroke-dasharray` when `dashFrac >= 0`, and a closed region when `closeY >= 0`). The view never emits `d` for that element. The mount reads live inputs (data, scales) from a module-level store keyed `chartId:dataKey:slot` and ports the hook's effect logic: morph on a data change, a `hold` delay when the y domain changes too, then the target path on completion. Give each morphing path of a series its own `slot` (`base`, `glow`, `highlight`, `highlight-glow`, `dash-head`, `dash-tail`, `backdrop-*`) and its own element key (`-morph` suffix) so the static and morph variants never share a node.
- **Ready-phase y tween.** The shell model keeps `yAck` (the domain the layout last acknowledged). A target change in the ready phase sets `readyPending`, the `ControllerMount` restarts the tween from the last frame, `YFrame` and `YSettled` are accepted in the ready phase, and `computeLayout` holds the old domain until the tween frames arrive. The layout cache is keyed on the shown domain and `yAck`.
- **Events.** `TimeSeriesChart` declares `ChartEvents` (`PhaseChanged`, `PulseCycle`, and `ChildEvent` for a child's own `onEvent`, such as the brush's `onSelectionChange`). `timeSeriesChart(h, props, clipPathId)` (also used by `LineChart` and `AreaChart`) wires `onEmit` so `LineChartProps.onPhaseChange` and `onLoadingPulseCycleComplete` return the owner's message: `onPhaseChange: (phase) => Message.PhaseChanged({ phase })`. The loading pulse and sweep mounts send `PulseCycle` when the series has `onLoadingPulseCycleComplete`.
- **Y-axis labels.** `y-axis.ts` renders labels through the `YAxisLabels` component: a `LabelsObserver` mount tracks the label set, and removed labels stay for their exit animation (the `AnimatePresence` emulation); each `LabelMount` runs the enter animation.
- **`ChartChild` additions.** `props` (the factory's props, for a sibling that reads them, as `AreaChart` does for `AreaValueLabels`), `projection` (a projection contribution merged into the y domain in `computeLayout`), `onPulseCycle`.
- **Annotation children.** `render` is `render(h, ctx, index)`: use `${ctx.id}-${index}` for DOM ids and keys when a kind can appear more than once. To animate a closed region on a series path pass `closeY` to `animatedSeriesPath` (`LineBackdrop` does); the mount owns `d`, so the view must not emit it. Mounts that animate several elements tag them with `data-<kind>-role` and query the group (`use-animated-band.ts`, `trend-line.ts`). `ProjectionLine` contributes a `projection` config that `computeLayout` merges into the x-domain max and the y domain.
- **Brush.** `ChartBrush({ onSelectionChange, initialSelection, selectedBoxStyle, brushDirection, useWindowMoveEvents, blurPx, fadeOuterEdges, selectionPattern })` is a `post` child. The brush mount sends `BrushUpdated` to the chart, which keeps it in `model.brush` (so the view draws from state), then emits `ChartEvents.ChildEvent`; `onEmit` calls the child's `onEvent` (`onSelectionChange`, which returns the owner's message; it fires twice on mouseup, commit then preview, as in visx). Any child can use `ChartChild.onEvent` and `ctx.brush[id]` the same way. `ChartBrushLayout(h, { key, data, xDataKey?, xExtentMax?, enabled, height, fitMainContent?, className?, children(lh, layout), brushStrip?(lh, layout) })` is a stateful component whose callbacks get its own `h`; pass `layout.onBrushSelectionChange` to `ChartBrush` and `layout.xDomain` and `xDomainSlotCount` to the main chart. In demos, `ChartBrushLayout(...)` and a standalone strip's `AreaChart(...)` need `as never` as children. `initialSelection` is visual only, as in React.
- **Mid-animation snaps.** The morph ease peaks near 350 ms, where timing jitter between the pages gives 0.2 to 0.4%. Take the snap at 520 ms or later, or at 150 ms before the motion starts.
- **Overlay interaction state.** An HTML overlay child that needs per-child interaction state can use the `ctx.brush` slot with `BrushUpdated` under its own id (`ChartMarkers` does), with no shell edit.
- **Type checking.** Do not run `npx tsc`. Use `node scripts/typecheck.mjs charts/line charts/area ...` from `effect-app`.

## Bar family, composed, candlestick, patterns

Ported: `bar`, `bar-chart` (`BarChart`, vertical, horizontal, stacked, `squareSnap`), `bar-x-axis`, `bar-y-axis`, `bar-chart-loading`, `bar-depth` (`BarDepthProvider`, `BarDepthBack`, `BarDepthFront`, `BarPulse`), `bar-squares` (`BarSquares`, `BarColumnTrack`), `bar-motion`, `series-bar`, `composed-chart`, `candlestick`, `candlestick-chart`, `segment` (`SegmentBackground`, `SegmentLineFrom`, `SegmentLineTo`), `chart-grid`, `chart-defs`, `chart-child-passthrough`, `static-chart-preview-context`, `pattern-area`, `visx-pattern` (`PatternLines`, `PatternCircles`, `PatternWaves`, `PatternHexagons` plus `*Def` children) and `patterns/` (`PatternPath`, `PatternWaves`, `PatternHexagons`), `cursor-tooltip-box`, and the helpers `use-category-slots` (`categorySlots`), `use-enter-complete` (`isEnterComplete`), `use-mount-progress` (`animateMountProgress`), `use-animated-y-domains` (`animateYDomains`, `lerpDomain`), `tooltip/use-delayed-tooltip-data` (`adjustDelayedTooltip`, `delayedTooltipTimer`).

Demos (both apps, steps in `gallery-steps/`): `charts-bar`, `charts-bar-horizontal`, `charts-bar-stacked`, `charts-bar-depth`, `charts-bar-squares`, `charts-bar-loading`, `charts-composed`, `charts-candlestick`, `charts-patterns`, `charts-bar-annotations` (`TrendLine`, `Weekends`, `Deadline`, `ReferenceArea` on band scales), `charts-segment` (`SegmentBackground` enter and exit), `charts-cursor-tooltip`, `charts-bar-pulse`.

### Shell additions (all optional and additive)

- `spec.composed` (`ComposedSpec`) and `spec.candlestick`. `computeLayout` fills `ctx.composed` (bar keys read from `SeriesBar` children, stack offsets, bar width, reveal clip padding), the candlestick band x scale and `ctx.candle.bandWidth`. `chartSvg` disables the clip reveal for candlestick, and pads it by the bar width for composed.
- `ChartCtx.bar` (`BarCtx`: band `barScale`, `bandWidth`, `barXAccessor`, orientation, stack data), `ChartCtx.composed`, `ChartCtx.candle`.
- `Grid`, `ChartTooltip`, `ChartMessage` and `LineChart` got small additive edits for band scales (grid lines on band centers, tooltip rows for bars).
- Bar charts are `BarChart(h, { key, data, xDataKey?, orientation?, stacked?, stackGap?, squareSnap?, revealSignature?, legendHoveredIndex?, children })`. `ComposedChart(h, { key, data, stacked?, barSize?, barGap?, ... })` takes `SeriesBar` plus `Line`/`Area` children. `CandlestickChart(h, { key, data: OHLC[], children })`.

### BarMotion and `stableFrom` (`bar-motion.ts`)

A mount that animates SVG attributes with `animate(0, 1)`, used by every bar-like element. `barMotion({ from, to, enterTransition, delaySeconds, keyTransitions? })` returns the spec, `barMotionAttrs` the constant first-paint attributes, `barMotionStyle` the style part. Keys: any numeric attribute (`x`, `y`, `width`, `height`, `opacity`, ...), plus `blur` (rem written to the filter style), `ty` (a `transform` attribute `translate(0 n)`) and `sy` (style `transform: scaleY(n)`, used by candlesticks with `transform-box: fill-box`). `keyTransitions` gives one key its own transition (it replaces the default one, delay included), as React's per-property `transition`. When `to` changes the mount retargets from the current values, which gives the data-change morph. `stableFrom(id, from)` caches the first `from` per element id, so a re-render never rewrites an animated attribute (the anchor rule). Stagger is `index * animationDuration * 0.4 / data.length`.

### Depth provider is module state

React's `BarDepthProvider` wraps the chart in context. Here `BarDepthProvider(config, () => BarChart(h, ...))` sets module state while `build()` runs, and `BarDepthBack`, `BarDepthFront` and `BarPulse` capture the config when their factory is called inside it. Call the factories inside `build`, not before. `Bar({ perspective: true, minBarHeight })` must match `BarDepthProvider({ minBarHeight })`.

### Defs children, patterns and static previews

React puts `<PatternLines>` and gradients directly in a chart's children. Here a chart child is a descriptor, so use `ChartDefs((h) => PatternLines(h, props), "PatternLines")` or the helpers `PatternLinesDef`, `PatternCirclesDef`, `PatternWavesDef`, `PatternHexagonsDef` (layer `defs`). `PatternArea({ dataKey, fill: "url(#id)" })` draws the filled area, paired with an `Area` of `fillOpacity: 0` for the stroke. Outside a chart (a swatch in a plain `svg`) call the pattern functions directly: `PatternLines(h, props)` returns `defs > pattern`. `StaticChartPreviewProvider(value, build)` follows the depth pattern: module state during `build()`, read with `useStaticChartPreview()`.

### Quirks reproduced from the original

- Candlestick `YAxis` ticks. `CandlestickChart` spreads `DEFAULT_CHART_LIFECYCLE`, so the axis takes ticks from the default `[0, 100]` target while it positions them with the real scale: only labels inside the plot show (for a 90 to 125 range, just `100`). The shell sets `yDomainTargetByAxis` to `{ left: [0, 100] }` when `spec.candlestick` is set, to match.
- Candle grow animation. motion puts `transform-origin: 50% 50%; transform-box: fill-box` on a transformed SVG element and drops the `px` origin the original passes in `style`. The candle rects use the same, so each wick and body scales about its own centre.
- `Bar`, `Candlestick` and `SeriesBar` fade with a per-key transition (`opacity` 0.15 s, no delay) while the grow keeps its stagger: use `keyTransitions` in `barMotion`.

### Demo notes

- A React demo that switches between two charts at the same tree position keeps the chart's state (no remount, so no enter replay). The Effect demo must do the same: give both charts the same `key` (`charts-bar-depth` does; the React demo has no `key`s). For a replay in both, give React different keys and the Effect charts different keys.
- A compare threshold of 0.2% hides a small misplaced element (a tooltip box is about 0.1%). A settled snap above 0.000% deserves a look at its diff image: `charts-cursor-tooltip` passed at 0.115% while the tooltip sat in the wrong place.
- Stateless Effect demos that put a chart directly in a `div` need `as never` on the chart call.
- A snap taken 600 ms into a square cascade differed by 0.2% in dark (timing jitter); `charts-bar-squares` takes it at 1100 ms.

### Not identical, or not covered

- `SegmentBackground` fades in and out (`FadeMount` animates `opacity` over 0.15 s; a stateful `SegmentRect` keeps the rect for the exit, keyed per epoch so a quick return restarts it). `SegmentLineFrom` and `SegmentLineTo` are exact.
- `BarPulse` runs a time-based sweep, so a snap during it is timing dependent. Most demos use `pulsePaused`; `charts-bar-pulse` starts the sweep from a button and snaps 400, 900 and 1400 ms after the click. Those frames compare at 0.000% worst, but the strict count is 1.3% (a few ms of start skew), so the sweep frames are not pixel identical.
- `CursorTooltipBox` mounts before the renderer attaches the element, so its follow mount waits for `isConnected` before reading `parentElement` (the loop `behavior` uses). `charts-cursor-tooltip` covers the follow, the flip at the right edge and the vertical clamp.
- Bar squares are not supported for horizontal or stacked charts, as in the original.
- Mid-animation snaps (about 350 ms into a stagger) vary by 0.2 to 0.4%. Take the snap at 150 ms or at 520 ms and later.

## API for the remaining families

Charts are functions, not components: `LineChart(h, { key, data, children: [Grid(), Line({ dataKey }), XAxis(), ChartTooltip()] })`.
The `key` must be unique page-wide because the shell is a stateful `Html.component`.

### ChartChild

Each child factory returns a `ChartChild` (see `chart-context.ts`):

```ts
{ kind, layer: "defs" | "clipExcluded" | "underlay" | "pre" | "post",
  series?, band?, referenceArea?,         // contributes to ctx.lines / bands / referenceAreas
  render?: (h, ctx) => svg,               // inside the plot <svg>
  overlay?: (h, ctx) => html }            // HTML siblings after the ParentSize div (axes, tooltip), in tree order
```

React sorted children by `displayName`. Here the descriptor states the layer. `pre` is inside the reveal-clip `g`, `post` is after it, `clipExcluded` holds the grid and axes lines.

### Shell

`TimeSeriesChart(h, { key, props: { spec } })` where `spec` is a `TimeSeriesChartSpec`. `timeSeriesSpec(props, clipPathId)` in `line-chart.ts` builds it from `LineChartProps`. A new family that shares the time axis only needs its own `*Chart` wrapper and child descriptors. A family with a different layout (pie, sankey, ...) should copy the shell's pattern, not extend it:

- one `Html.component` with a `Model` schema (`Schema.Any` for object fields);
- a `computeLayout(spec, model)` with a single-entry WeakMap cache;
- `ControllerMount` (inputs, reveal timer, y-domain tween) and `PointerMount` (rAF-coalesced mouse and touch) as stream mounts that send `ChartMessage`s;
- `makeCtx` building the `ChartCtx`, then layers rendered with `flat()`.

### ctx

`ChartCtx` holds scales (`xScale`, `yScale`, `yScales[axisId]`), sizes (`innerWidth`, `innerHeight`, `margin`), the data (`data`, `renderData`), series (`lines`), the phase (`chartPhase`, `chartStatus`, `revealEpoch`, `sweepTick`), hover (`tooltipData`, `anchor`, `boxAnchor`, `selection`, `legendHoveredIndex`) and `msg` (message constructors so a child's mount can report back). `yScaleFor(ctx, axisId)` picks a scale.

### Rules that cost time

- Flatten children. A nested array or null in `.children(...)` crashes the renderer (`reading 'node'`). Use `flat(value)`. Use `keyed("slot-name", value)` to flatten and key a group of siblings (`slot:index`).
- Keys matter. The renderer matches `tag[key]`. Unkeyed same-tag siblings match by position, so a second series can take over the first series' `g` and inherit its mount. Include the `dataKey` in every slot (`keyed("line-<dataKey>-<slot>")`).
- The renderer diffs against the previous vdom, so constant attributes and styles are not rewritten. An element animated by a mount must emit a constant "anchor" attribute or style (the first-paint value). Never emit a value that changes per render on an element a mount writes to.
- One mount per element. Attach with `.onMount(M(args).pipe(Mount.map((m) => m as never)))`. To report back to the chart, `Mount.map` the mount's messages to `ctx.msg.*`.
- Events: `pointerenter`, `pointerleave`, not `mouseenter` or `mouseleave`.
- SVG opacity quirk: `motion`'s `animate` on an SVG element reads the current opacity from the `opacity` attribute (default 1), not the style. For an element that starts at 0, emit both: `motionEl(h.g.attrs({ opacity: "0" }), { initial: { opacity: 0 }, animate: { opacity: 1 } })`. See `series-hover-dim.ts` and `highlight-segment.ts`.
- `-webkit-*` style keys are rejected: use `.attr("style", "...string...")` (`shimmering-text.ts`).
- Unlisted tags (`feGaussianBlur`, ...): `h.el("feGaussianBlur")`. Attribute `color-interpolation-filters` must be quoted.
- Ids differ between apps (`useId` vs `h.id`), so compare pixels, not markup.

### Motion

`chart-motion.ts`:

- `springTo({ tracks, enter? })`: a mount that follows numeric attrs and styles with springs (the `useSpring` pattern).
- `tween({ duration, ease, onUpdate, onComplete })`: frame-by-frame `animate(0, 1)`.
- `springNumber(initial, springOptions, write)`: one spring value that writes each frame.
- `attrsOf` and `styleOf`: drop null and undefined values and stringify.
- `reducedMotion()`: re-exported; honor it in every mount (see `loading-sweep.ts`: it signals completion immediately).

`src/lib/motion.ts` (`motionEl`, `presence`) covers `motion.*` and `AnimatePresence`.

### Reusable pieces

- Tooltip: `ChartTooltip` plus `TooltipBox`, `TooltipContent`, `TooltipDot`, `TooltipIndicator`, `DateTicker`. Rows come from `ctx.lines`, so a new family that sets `series` gets a tooltip.
- Loading: `LineChartLoading` and `AreaChartLoading` show the pattern (skeleton data, `status: "loading"`, `animationDuration: 0`). `BarLoadingSkeleton(h, opts)` and `loadingSweepMaskDefs` in `loading-sweep.ts` serve the bar family. `ShimmeringText` and `ChartLoadingLabel` are shared.
- Legend: `ChartLegend(h, { items, hover })` or the parts in `legend/`. Uncontrolled hover: `ChartLegendHoverProvider(h, { key, hoveredIndex?, defaultHoveredIndex?, onHoverChange?, view: (hover) => content })`, with `hover = { hoveredIndex, item }`, then `LineChart(h, { legendHoveredIndex: hover.hoveredIndex, ... })` and `ChartLegend(h, { items, hover })`. It keeps its own state, or is controlled when `hoveredIndex` is passed. `Legend(h, { items, item })` is uncontrolled when `hoveredIndex` is undefined (give it a `key` if two share a page). Cross-component hover goes through `hover.item(builder, index)`, because one component's owner cannot dispatch another's message. The older form `ChartLegend(h, { items, hoveredIndex, onHover })` still works.
- Presence: a `Presence` that starts with `present: false` never shows once `present` turns true (its view renders nothing, so there is no node to patch). Mount a fresh keyed `Presence` that starts present, with an epoch in the key (`fanEpoch` in `markers/marker-group.ts`).
- SVG text is `h.el("text")` (`h.text` is a text-node factory). Style keys such as `transform-box` need `as never`.
- A demo that wraps charts in a `div` needs `(h: any) =>` in `stateless(...)`.
- Pure logic reusable as is: `resolveTooltipFromX`, `resolveSelection` (`use-chart-interaction.ts`), the phase functions (`use-chart-phase-orchestrator.ts`), `computeSeriesPathPoints` and the rest of `series-path-utils.ts`.

## Verification

`node scripts/compare.mjs --dark <demo>` per demo. Steps are in `gallery-steps/<demo>.json`. The loading demos animate in a loop, so their only snap is a small diff on the moving pulse (under 0.05%). Use `"ms": 1500` on snaps taken after a hover: under machine load a shorter wait catches springs mid-flight.

## Polar charts: pie, ring, radar, sunburst, gauge, funnel, stat flow

Ported: `pie-chart`, `pie-context`, `pie-slice`, `pie-center` (`PieCenter`), `pie-center-shell` (`PieCenterShell`), `ring`, `ring-chart`, `ring-context`, `ring-center`, `radar-chart`, `radar-context`, `radar-area`, `radar-axis`, `radar-grid`, `radar-labels`, `sunburst`, `sunburst-chart`, `sunburst-context`, `sunburst-data`, `sunburst-segment`, `sunburst-labels`, `sunburst-center`, `sunburst-breadcrumb`, `sunburst-hint`, `chart-center-typography`, `gauge`, `gauge-label-layout`, `notch-gauge-shared`, `funnel-chart`, `chart-stat-flow`.

Demos (both apps, steps in `gallery-steps/`): `charts-pie`, `charts-pie-center`, `charts-ring`, `charts-radar`, `charts-sunburst`, `charts-gauge`, `charts-funnel`, `charts-stat-flow`. Each covers hover highlight, legend hover where the chart has a legend, and a values-change button snapped mid-animation and settled. The sunburst also covers click-to-drill, the breadcrumb back, and the hint. The originals have no tooltips: the hover feedback is the center label (and the sunburst hint).

### Shape of the ports

- Builders are functions: `PieChart(h, props)`, `RingChart`, `RadarChart`, `SunburstChart`, `Gauge`, `FunnelChart`, `ChartStatFlow`. Children are descriptors `{ kind, layer, render(h, ctx, index) }` (`PieCenter`, `RadarArea`, `RadarGrid`, `SunburstLabels`, ...), not ReactNodes. Hover is reported with `onHoverChange: (index) => Msg` (the owner's message), as with the time-series charts.
- Stateful charts are `Html.component`s keyed by `props.key` (unique page-wide): pie, ring, radar, sunburst (zoom and grow tweens), gauge (size), funnel (size, hover, per-stage enter-done). A controlled `hoveredIndex` (or sunburst `focusId`) wins over the internal state.
- Private helpers (no original): `radial-shell.ts` (the shared stateful shell: size, hover, controlled or not), `radial-motion.ts` (`MotionTargets`, `anchor`), `radar-motion.ts` (`radarEnter`, an initial-to-animate run with a transition).
- `MotionTargets(node, { styleOpacity })` is a small per-element target store over vanilla `motion`: `jump` (write now), `seed` (record the first-paint target without writing), `to` (animate). With `styleOpacity: true`, opacity is written to `style.opacity`, not the attribute. Use it on every element whose first paint has an inline `style opacity`.
- `sunburstBreadcrumbItems(ctx)` (from the sunburst ctx) replaces the `useSunburstBreadcrumbItems` hook. `SunburstBreadcrumb` and `SunburstHint` take builder functions `(h, ctx) => ...` as children, not React children. The demo's crumbs dispatch a zoom through the chart's controlled `focusId` and `onFocusChange`.
- `Gauge` takes `ChartDefs` descriptors as children (gradients). `FunnelChart` takes `renderPattern: (h, id, color) => builder` and `style` as a record of strings. `GaugeLabelLayout(h, { placement, align, label, children })` is the label wrapper.
- `ChartStatFlow` wraps `number-flow/lite` (the web component the React `NumberFlow` wraps). It needs no mount gate in Effect. The Next demos for it and for any motion-initial-styled chart use a `mounted` gate (`useState` and `useEffect`) to avoid a hydration error.

### Motion facts that cost time

- Vanilla `animate(svgEl, { opacity })` reads and writes the `opacity` ATTRIBUTE. An inline `style="opacity:0"` hides the element and the animation never shows it. Hence `styleOpacity` (above). A zero-duration `animate(el, { opacity })` can also be dropped or overridden: write the style directly.
- The renderer diffs the previous vdom, so an animated element needs a constant first-paint anchor (`anchor(id, make)` in `radial-motion.ts`); never emit a changing value on an element a mount writes.
- `h.el("tag")` builders are untyped: no reliable `.style()` or `.key()`. Pass `style` as an attribute string. `.children(...)` needs flat lists (`flat()` from `chart-keys.ts`); a nested array crashes the renderer with "reading 'node'" (the funnel hit it).
- Events `mouseenter`, `mouseleave`, `pointerenter`, `pointerleave` and `click` all work in these ports. The ring hit uses `mouseenter` and `mouseleave` (the original's `onMouseEnter` and `onMouseLeave`).

### Quirks reproduced from the original

- Pie and ring: the first `style.filter` is frozen (the glow does not follow later hovers).
- Ring: the fade follows the original rule (`styleLive` once the ring itself is hovered).
- Radar area: the group opacity is normal; the glow is live after the enter.
- Sunburst: a segment whose arc is out of view in both focuses (`transitionGeometry` returns null) keeps its keyed `g` with empty `d`, because the React component stays mounted and keeps its enter state. Dropping the element would remount it and replay the enter when zooming back out.
- Sunburst: the zoom tween is 0.75 s and the grow tween 0.42 s, both ease [0.22, 1, 0.36, 1]; the enter is a 0.35 s fade wrapped in `radarEnter`; focus and hover are emitted only when controlled.
- `PieCenterShell` has no wrapper element: the rendered center is the root and carries the intro mount.
- Ring: the progress path is created and removed by `RingMount` (omitted where the original omits it), so the layer's vdom holds only the background arc. The `opacity` attribute is written only when it is not 1.
- Sunburst labels fade per `text` node: `LabelsMount` writes `style.opacity` on each `text`, and a `MutationObserver` applies the current opacity to nodes the renderer adds later; the `g` carries no style. Segments animate the `opacity` attribute (`MotionTargets` without `styleOpacity`).

### Not identical, or not covered

- Sunburst mid-animation zoom snaps are taken at 650 ms of the 750 ms tween: earlier snaps differ by 4 to 13% on timing alone (the Effect side has a message-dispatch latency, and the machine is shared).
- `compare.mjs` has no mouse-down step, so the sunburst click uses mouse down and up inside a step.

## Scatter, sparkline, live line, sankey, heatmap, choropleth

Ported: `scatter`, `scatter-chart` (`ScatterChart`, `Scatter`), `scatter-chart-shell`, `scatter-jitter`, `scatter-svg`, `use-scatter-chart-interaction`; `sparkline` (`LineSparkline`, `AreaSparkline`, `BarSparkline`), `sparkline-geometry`; `live-line` (`LiveLine`), `live-line-chart` (`LiveLineChart`), `live-x-axis`, `live-y-axis`; `sankey/` (`SankeyChart`, `SankeyNode`, `SankeyLink`, `SankeyTooltip`); `heatmap/` (`HeatmapChart`, `HeatmapChartLoading`, `HeatmapCells`, `HeatmapXAxis`, `HeatmapYAxis`, `HeatmapLegend`, `HeatmapSeparator`, `HeatmapTooltip`, `HeatmapInteractionProvider`, `HeatmapInteractionBoundary`, utils, colors, animation); `choropleth/` (`ChoroplethChart`, `ChoroplethFeatureComponent`, `ChoroplethGraticule`, `ChoroplethTooltip`).

Demos (both apps, steps in `gallery-steps/`): `charts-scatter`, `charts-scatter-jitter`, `charts-sparkline`, `charts-live-line`, `charts-sankey`, `charts-heatmap`, `charts-heatmap-loading`, `charts-heatmap-hover`, `charts-choropleth`. `charts-heatmap-hover` covers the scale hover (`activeScale` 1.6, `inactiveScale` 0.8, `inactiveOpacity` 0.35 on `HeatmapCells`), dashed `every` separators with `spacing`, and the quarter separators with labels (a toggle button swaps them); all three matched the original with no change to the port. Outside the charts folder: `liveline-states` (`src/components/ui/_liveline.ts`, steps in `gallery-steps/liveline-states.json`) covers `showValue`, `valueMomentumColor`, a reference line, loading, empty and a loading/empty toggle; the canvas animates from `performance.now()` and `Date.now()`, so both pages import `src/gallery/liveline-states-clock.ts` (twin `next-app/gallery-demos/liveline-states-clock.ts`), which freezes the clock after a fixed number of frames and thaws it for 150 frames on a click. The originals' `index.ts` does not export the sparklines, so neither does ours: import from `./sparkline`.

### New helpers (additive)

- `svg-motion.ts`: `svgMotionEl(builder, options)`, `motionEl` for SVG elements that animate `opacity`. `motion/react` writes an SVG element's opacity both as inline style and as the `opacity` attribute. Vanilla `animate` writes the attribute only, and `motionEl`'s first paint puts `opacity` in the inline style, which hides every later attribute write: the element keeps its first opacity forever. `svgMotionEl` renders the first-paint opacity as the attribute instead (constant for the life of the element) and the rest of the target as style. Use it for every SVG element whose animate target has `opacity` (sankey nodes and labels, heatmap data rects).
- `delayed-tooltip-mount.ts`: `DelayedTooltipMount({ tip, showDelay, hideDelay })`, `useDelayedTooltipData` as a stream mount. The data is a JSON string (`"null"` for none); map the output with `Mount.map(({ tip }) => Msg(...))`. Heatmap and choropleth use it.
- `chart-context.ts` got an optional `jitter` and `nearestPointHover` on the shell spec/ctx, and `tooltip/chart-tooltip.ts` supports nearest-point tooltips (scatter).

### Notes per family

- **Scatter.** `ScatterChart` has its own shell (`scatter-chart-shell.ts`): the jitter is computed once per data set and read through `ctx.jitter`; hover picks the nearest point by distance (`localPointFromSvg` in `scatter-svg.ts`, the SVG-local pointer), as the original does.
- **Sparkline.** Each sparkline is a keyed component (`key` is required). The hover lift (`sparklineHover`) is a small helper shared by the three variants.
- **Live line.** The original runs off `Date.now` and `requestAnimationFrame`. The demos patch `Date.now` with a manual clock (`src/gallery/live-line-clock.ts`, twin in next-app) so both pages tick the same: there is no Start gate.
- **Sankey.** The enter replays when the data changes (an epoch in the keys). The tooltip is deferred one render, as the original defers it with state.
- **Heatmap.**
  - The original shares hover state between the chart and a `HeatmapLegend` through context. Here `HeatmapInteractionProvider(h, { key, view })` is a stateful component whose `parts` (`cell`, `legend`, `boundary`) add the pointer handlers to elements anywhere, so a legend outside the chart reaches the same state.
  - Children are descriptors `{ kind, render, overlay, tooltip?, separator? }`. The separator config is read from the descriptors (`heatmap-resolve-separator.ts`), not from a React child tree.
  - The cell `g` scales (`motionEl`), the data rect fades through `svgMotionEl`, the shimmer rect is a static attribute or `ShimmerPulseMount`. The shimmer draws from `Math.random`, so `charts-heatmap-loading` imports `src/gallery/fixed-random.ts` (twin in next-app), which fixes it to 0.5 on both pages.
  - The reveal in the demos is short (`animationDuration` 900, a 0.4 s tween) so each snap has settled. `timeXScale` and `brushYScale` exist in ctx but no child reads them.
  - The status the lifecycle mount reports is `spec.status` (the prop), not the model's effective status; reporting the model's own status back stalls loading to ready.
- **Choropleth.**
  - Projection and paths come from `d3-geo` (`geoMercator`, `geoPath`, `geoGraticule`, `geoCentroid`), as visx `Mercator` and `Graticule` do. Paths and centroids are cached per data and projection.
  - `@visx/zoom` and its `@use-gesture` bindings are replaced by `choropleth-zoom.ts` (matrix math copied, `scale` about the pointer, the scale constraint, `ChoroplethZoomMount`). The mount owns the matrix and reports it. The drag follows use-gesture with `filterTaps`: it starts at the first move 3 px from the press, and that first move only starts it; the pointer is captured on the pressed element, so hover does not change while dragging. Wheel factor 0.95 or 1.05. The `g` has `transition: transform 0.18s ease-out` (none while dragging); the transform is an attribute, which Chrome transitions.
  - Pinch follows use-gesture's pinch through `Zoom.handlePinch` and the default `pinchDelta` (10% per event, 1.1 or 0.9 by the sign of `offset - lastOffset`; the handler also runs at start and end). It binds the device use-gesture picks: Safari `gesture*` events, two pointers when the page has touch (`ontouchstart` or `maxTouchPoints > 1`), and `ctrl` + wheel (a trackpad pinch elsewhere; ends 140 ms after the last event). Starting a pinch ends a drag; while a pinch is active a drag move is cancelled (`Zoom`'s `onDrag` with `pinching`).
  - The zoom reproduces React's batching, because it changes the numbers: `Zoom`'s four `useState` hooks (`transformMatrix`, `isDragging`, `startPoint`, `startTranslate`) are read from the last render, and `scale` reads `matrixStateRef`, which only an updater function assigns. Two handler calls in one task (two pointers' moves, a wheel and a pinch start) both read the matrix from before the first, so the second replaces the first: a two-finger move is usually one 10% step, not two. A discrete event (`pointerdown`, `pointerup`) flushes in a microtask, any other update in the next task (a `MessageChannel`); the lane is read from `window.event`, as React does. React computes an update eagerly (the updater runs at once, so `ref` moves and the next `scale` compounds on it, and an update that changes nothing is dropped) only while the fiber and its alternate both carry no lanes. `choropleth-zoom.ts` keeps that pair of lane masks: an update marks both, a render that commits leaves the replaced fiber's lanes behind, a render that bails out clears them, and any other render of `Zoom` (the chart re-rendering for hover, tooltip or reveal: the mount's `renders` arg) lets the leftover decay. So a pinch whose first move batch follows a clean start nets one step, the second batch two (eager), then one each. use-gesture's `cancel()` ends a drag cancelled by a pinch in a later task (`setTimeout(0)`): its `dragEnd` calls change nothing, so that render bails out and cleans the pair. The wheel handler skips an event while a pinch is active (`pinching`), but a `ctrl` + wheel event that starts a pinch also runs the plain wheel handler first (use-gesture orders the wheel gesture before the pinch), so each wheel pinch begins with a 5% step.
  - A touch must reach the svg as a `pointerdown`. The hover swap re-renders synchronously and detaches the touched path before the browser dispatches `pointerdown` to it, so the touch sequence is lost (React renders after the event). The mount holds a touch `pointerenter` in the window's capture phase and replays it after the svg's `pointerdown`.
  - `ChoroplethProvider(ctx, build)`, `useChoropleth()`, `useChoroplethStable()`, `useChoroplethInteraction()` and `useChoroplethZoom()` (in `choropleth-context.ts`) expose the context the way the other chart ports expose theirs (`BarDepthProvider`, `StaticChartPreviewProvider`): module state set while `render` or `overlay` builds, so a custom child that is a function (not a descriptor) can read the context without `ctx` being passed down. They throw outside a chart, as the hooks do. `ChoroplethChart` wraps its own `render` and `overlay` in the provider.
  - The static layer swaps its `g` for a dimmed `g` plus the highlighted path on hover, with different keys, as the original's tree-shape change remounts. The enter layer (`EnterProgressMount`) owns its `opacity` attribute; `ctx.enterComplete` is the latch of `useEnterComplete`, kept in the model per epoch.
  - `src/gallery/choropleth-data.ts` (twin `next-app/gallery-demos/choropleth-data.ts`, keep the same) is a hand-drawn local GeoJSON of 14 coarse regions, wound clockwise for d3-geo. There is no network and no `topojson-client`.
  - The tooltip uses `CursorTooltipBox`; while it fades out it keeps the content it last showed (React's exit animation holds the last element).

### Not identical, or not covered

- Choropleth: `useChoroplethZoom()` and the other hooks are plain functions that only work while a chart builds its tree (they are not reactive). The zoom sets its initial matrix once, as `Zoom` does. `charts-choropleth` steps cover a wheel during a drag, a two-finger touch pinch (both fingers move in each step) and `ctrl` + wheel after a Replay (touch steps and key steps in `compare.mjs`). Safari's `gesture*` events were not run.
- Scatter, sparkline, live line, sankey: see the demos' steps for what each snap covers.
