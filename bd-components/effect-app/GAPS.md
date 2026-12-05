# Parity gaps to close

What the batch agents reported as not identical to the React originals.
Each line is open until a port closes it and a compare shows it.

## Bugs fixed in the originals

The owner decided to fix four bugs that shipped in the React originals, in the
original and the port the same way, so the compare still holds.

- **dropdown-menu:** the Next original never opened. `DropdownMenu` now
  mirrors the open state in a context and `DropdownMenuContent` mounts the
  forceMount portal only while open (and through its exit spring), inside
  `AnimatePresence`. Closed, nothing renders and nothing is `aria-hidden`; the
  patched `dropdown-menu-compare.tsx` is gone. The port's closed ghost box and
  always-on modal effects are gone too (`_menu.ts`).
- **command / combobox (cmdk):** `data-[disabled]:` became
  `data-[disabled=true]:` in `command.tsx` and `command.ts` (combobox uses the
  command item). No other original has the pattern on cmdk items; Radix's menus
  and select set `data-disabled` only when disabled, so theirs is right.
- **charts candlestick:** `CandlestickChart` now passes the data-fitted domain
  as `yDomainTargetByAxis` instead of the lifecycle default `[0, 100]`, so the
  y axis shows ticks for the data (`candlestick-chart.tsx`,
  `time-series-chart-shell.ts`).
- **ai-agent-input:** the pill query is `"." + CSS.escape(styles.skillPill)`
  in the original and the port.

## Behavior or API not ported

- **menus (kit-based):** the dropdown exit closes one frame (about 16 ms)
  after Radix: the runtime flushes a frame later than React. The hold itself
  is Radix's spring.
- **dropdown-menu:** the open menu hides its siblings along the path and the
  trigger with `aria-hidden`, not `main`: the content is not portaled, so
  `main` holds it.

- **resizable:** the stacking-order check for overlapping handles; the
  development warnings; a saved layout of the wrong length falls back to the
  default where the original throws.
- **shadcn chart engine (`_charts`):** out of scope: recharts' Brush,
  ReferenceLine, ReferenceArea, ReferenceDot and ErrorBar, which no component
  in the design system uses (the charts library has its own ported brush and
  reference area).

- **radio-group:** verified with Space after each arrow (Radix itself is racy
  under Playwright's instant keyup); a human-timed script matched too.

- **hover-card:** Radix keeps the open timer of an earlier pointer enter alive
  after a click focuses the trigger, so hover, click, then leave within 700 ms
  leaves the card open in Radix; the port closes it.
- **tooltip:** the skip-delay window runs about 30 ms off Radix's.
- **popover, hover-card, tooltip:** `transform-origin` is written in
  percentages where Radix writes pixels (same pixels on screen).
- **drawer (vaul):** the mobile keyboard and visual-viewport logic
  (`repositionInputs`), the iOS position-fixed logic, `fixed`, `container` and
  `disablePreventScroll`. A close the host refuses on a controlled drawer can
  leave one flag set.

- **_liveline (insight-cards):** liveline's candlestick mode, order book,
  particles and shake, window selector, mode toggle and `LivelineTransition`
  are not ported (insight-cards does not use them; port them if another
  component does).
- **streaming-text, streaming-code:** cycle and per-line timing run 20-150 ms
  ahead of React's, whose render overhead stretches its timers.


- **ix-popover, ix-dropdown:** the originals do not portal (they render in
  place), so the ports match; nothing to close.
- **ix-drawer:** the closed drawer is `visibility:hidden` to keep its text
  out of the page.

- **input-otp:** the `<noscript>` style sits in a `display: contents` wrapper
  `div` with the container (a view returns one element).
- **form:** the demo uses a hand-written resolver instead of zod
  (`@hookform/resolvers` is not installed).

- **Animation start timing:** the port starts an animation where production
  React's passive effect would, to within about 1 ms. The reference is the
  production build `compare.mjs` runs against. The Next dev server renders 2.2
  to 2.5 times slower than the port's flush, and an earlier multiplier of 0.8
  was fitted to it, which made the port start up to 4.0 ms late against
  production (tabs-subtle 2.6 to 4.0 ms, ix-filter-grid 1.7 to 3.4 ms).
  `reactLag()` in `src/lib/motion.ts` is now `reactSlowdown` (0.1) times the
  Effect flush, added to the delay of animations that React starts from a
  render. Fit: both pages ran the same clicks and keys, interleaved run by
  run, and a hook on motion's `createdAt` gave each page's start in ms after
  the event (median of 10 runs, 16 actions in ix-filter-grid, code-tabs,
  tabs-subtle, ix-show-more and ix-lightbox). Port minus production: 1.03 ms
  rms and +0.26 ms mean at 0.1 (1.04 and +0.03 at 0.0, 1.41 at 0.4, 2.37 and
  +1.86 at 0.8). Without the first open of ix-lightbox, which starts 3.4 ms
  after production at every multiplier (cause not found): 0.58 ms rms, +0.05
  ms mean, and every other action within 1.1 ms. The error is flat from 0 to
  0.15; 0.1 is the value whose mean is closest to zero. Left over:
  - the first frame after an input lands at a different phase on the two
    pages (up to about 4 ms), and production's start varies by about 3.5 ms
    between its own runs in ix-filter-grid, so a snap taken a fixed time
    after the event cannot be closer than that;
  - an `onUpdate`-driven `setState` in the original shows one frame later
    than the port's direct write; not modelled;
  - a menu open, remeasured against the rebuilt production (dropdown-menu, 6
    interleaved runs, ms after the pointerdown): production starts the open
    animation at 18.0 (first open, cold), 6.9 and 6.4; the port at 13.3, 4.5
    and 4.6, so 4.7, 2.4 and 1.7 ms early. Production's open commits 3.5 to
    4.2 ms after the port's (11.9 and 11.2 against 7.7) because its menu mount
    (portal, presence, popper position) costs more than the port's flush. The
    multiplier cannot move it: the recorded delay of these animations is 0, so
    the fit is flat from 0 to 1.2. Closes and item clicks are within 0.4 ms
    (3.0 against 2.8 and 1.8 against 2.2, ms after the click). The snaps after
    an open are settled and read 0.091% in either state. menubar opens with a
    CSS animation, so there is no motion start to compare; its commit is 1.0
    ms earlier in the port (20.4 against 21.4);
  - state set from a timer, frame or observer callback (not from a continuous
    event) renders in a React task after the callback, and the port applies it
    in the callback: ix-hide-on-scroll, ix-reading-progress, ix-scroll-spy
    (all three set state from a frame callback), the leave timer of
    ix-live-activity, ix-sticky-header (a motion value's change event). Not
    modelled; no compare of these shows it.
- **React's continuous-event timing:** React renders the state a continuous
  event sets (`mouseover`, `mouseout`, `mouseenter`, `mouseleave`, the
  `pointer` versions, `mousemove`, `pointermove`, `scroll`, `wheel`) in a
  scheduler task after the event; the Effect runtime applies a message in the
  event's own microtask. `src/lib/react-task.ts` has the shared helper:
  `reactTask(run)` runs `run` in a task, in the order queued, and every
  discrete event (click, key, pointer down and up, focus ...) runs the queue
  first, as React processes updates in order (`flushReactTasks`, installed on
  `window` in the capture phase). A handler declared with `.on(...)` sends its
  message at once, so its `update` defers it through a Command
  (`reactTaskCommand`) that sends a second message in the next task. Applied
  to the pointer or scroll state of: the time-series, bar and scatter shells
  (already), sparkline, live-line, pie, ring and radar (their shared
  `radial-shell`), funnel, sunburst, sankey, heatmap, choropleth, chart
  legend, chart markers, rating, sidebar-nav, mega-menu, ix-segmented-control,
  ix-dropdown, ix-command-palette, ix-live-activity (enter), ai-agent-input
  (slash menu, skills and model hover), thinking-reasoning (scroll fades),
  ix-new-items-pill (scroll). Not changed, because the original has no React
  state there or the port models its own timing: the `_charts` engine
  (recharts updates a store that renders synchronously) and `_liveline`
  (canvas, refs), `visx-brush` (visx's own 1 ms move timer), choropleth zoom
  (models React's lanes itself), cursor-tooltip-box, insight-cards and
  fine-tune-card (motion values and refs), command (cmdk renders store
  updates synchronously), the Radix-based menus, tooltip and hover-card
  (timer models), toast and sonner, ix-lightbox (motion values),
  ix-snap-carousel (no state), and the block components (their originals are
  not in `next-app`).
- **ix-filter-grid:** `1-active-mid` was the one failing snap against
  production (dark 0.333%, light 0.141% before the change); with the fitted
  start it passes on both schemes (0.117% light and 0.142% dark in one run,
  0.154% and 0.130% in the next; threshold 0.2%). The "about 6 ms unexplained"
  that the old note left after setting the multiplier to 0 was not a start
  offset: the animation's start is within 0.9 ms of production's in all four
  actions at 0.1 (4.1 ms against 4.7 for the first click), and the layout
  move that was measured by position is nearly at rest at 110 ms, so 0.1 px
  is 6 to 12 ms of time. The rest is the screenshot landing on a different
  frame phase.
- **ix D2 hooks:** `useOtpInput`'s imperative `{clear, focus}` is the props
  `clearToken` / `focusToken`; `useTagInput`, `useOtpInput`, `useShowMore`,
  `useCondense`, `usePollResults.vote` and `useValueFlash`'s generic `T` are
  internal to the components, not standalone hooks. Function props
  (`validate`, `compare`) live in module registries keyed by uid.
- **ix-tag-input:** the chip glide is position-only (a mount on the `<ul>`),
  with `popLayout`-style exit.

- **charts choropleth:** the demo map is a hand-drawn local GeoJSON, not
  topojson. Zoom batching models React's update lanes (eager first update,
  bail-out renders) to match `@visx/zoom` step for step; the model infers
  React's renders from chart state changes, so event orderings beyond the
  compare and the agent's probes may still differ.

- **select:** an outside press within about 16 ms of the opening press is not
  an outside press in Radix: its dismiss layer arms in a passive effect plus
  `setTimeout(0)`, measured 4 to 12 ms after the content mounts (about 15 ms
  after the opening pointerdown) in a production build. The port models that
  with `radixArmDelay` in `select.ts` (swallows pointerdown, mouse and click
  events until 16 ms after each open). The snap `outside-closed` presses 10 to
  15 ms after the opening click, so production React keeps the menu open
  (open in 5 of 8 probe runs, in every compare run) and the port now does too
  (production: 0.000% to 0.018%, light and dark, three runs each; the latest, after
  the lag change, is 0.000% in both). The
  development baseline cannot agree: its page is slower, the scripted press
  lands 45 ms after the open, past its arming, and the menu closes (port
  against development: 0.85% light, 0.94% dark). The two baselines differ by
  page speed, not by the component; this follows the production build.
- **date-picker:** the `closing` snap reads 0.120% in light and dark (blob
  8%) in both measured runs, and 0.120% before the lag change too, so it does
  not move with the start model. It shows the trigger's focus ring one frame
  early or late: after Escape the port commits 3.3 ms after the key (production
  4.1 ms) and its first animated frame is 8.2 ms after (production 3.5 ms),
  popover focus-return timing and frame phase.

## Not verified by a compare

- **charts choropleth:** Safari's `gesture*` events (a trackpad pinch in
  Safari) were not run; two touches and `ctrl` + wheel are in the compare.

- **ix-typing-indicator, ix-streaming-text, ix-otp-input:** the endless dot,
  caret and shake loops are checked by numbers, not snaps.


- **ix-onboarding-stepper family:** controlled-mode `furthest`, which is
  approximate.
- **ix-tabs, ix-wizard-steps, ix-task-steps, ix-pagination, ix-popover under
  `REDUCED_MOTION=1`:** the React original logs a hydration mismatch and Next
  shows its "1 Issue" badge in the corner; that badge is the whole 0.3% diff
  (the components themselves match). The fix belongs in the originals.

## Close to the line

- **mega-menu:** settled snaps differ by up to 0.12% in text edge pixels. The
  cause is Chromium's raster of the `will-change: transform, opacity` layers
  (kept as in the original): five loads of the React original alone gave four
  different screenshots of the same settled state, and the port's loads
  varied the same way. Computed styles, boxes and `getAnimations()` match.
  Without `will-change` the two differ by 2 pixels.
- **navigation-menu:** mid-exit snaps were dropped (Radix unmounts on
  `animationend` a few ms before the port); only settled states compare.

- **ix-logo-marquee:** the moving loop (demo `ix-logo-marquee-loop`) shows 0.2%
  to 0.4% from the second snap on in about half the runs. The loop now starts
  in the same frame as React's (13 of 14 runs each, first move 73 to 77 ms
  after the click). What is left is capture jitter: comparing the React page
  with itself (`EFFECT_URL=http://localhost:3199`) gives 0.245% and 0.249% in
  light and 0.1% in dark, so one frame of snap timing (0.73 px at 44 px/s) is
  the floor of this compare.
- **ix-lightbox:** mid-flight snaps (open, home, dblclick, close) put the worst
  snap of a run at 0.026% to 0.182% in three clean runs against production
  (light and dark: 0.028% and 0.026%, 0.047% and 0.028%, 0.069% and 0.182%;
  the worst is dark `10-dblclick-mid`), one or two frames per run. A fourth
  run read 3.38% light and 1.05% dark while sibling edits reloaded the page
  and the machine was swapping; it is not counted. Every settled snap is
  0.000%. The first open starts 3.4 ms after
  production at every multiplier (cause not found).
- **ix-show-more:** `1-open-mid` is bimodal: below 0.05% in seven of nine clean
  runs against production (four light, five dark) and exactly 0.232% in the
  other two (light once, dark once), one frame of difference on a tall height
  spring. The compare's own floor: production against itself
  (`EFFECT_URL=http://localhost:3299`, four light runs) reads 0.232% on
  `1-open-mid` in two of the four runs, the same number, and 0.178% and 0.069%
  on `4-close-mid` in the others. The port's start is within 0.2 ms of
  production's (+0.2, +0.1, +0.2 ms), so no start model can move this snap
  under the 0.2% threshold; every other snap is below 0.1%.
- **charts-sankey, charts-sparkline:** shuffle-mid snaps at 0.14% to 0.17%
  (settled snaps about 0.001%).
- **charts-brush** dark pattern-moved 0.042%; **charts-cursor-tooltip** dark
  hover-south 0.078%; **charts-bar-pulse** strict about 1.3% from start skew.
- **Zero-tolerance diffs on filled chart shapes:** `strict` (pixelmatch at
  threshold 0) reads 16.3% at most on charts-choropleth, 6.6% on
  charts-heatmap-hover, 3.1% on charts-line-markers and 4.2% on charts-funnel
  while `worst` is 0.000% to 0.092%. For choropleth the idle `0-initial`
  snap, before any input, is already 12.3% in both schemes, so the difference
  is not timing; it is sub-perceptual fill colour. The cause is not found, and
  I did not check the idle snaps of the other three.
- **Threshold blind spot:** a misplaced small element can pass under 0.2%
  (the broken `CursorTooltipBox` passed at 0.1%). `compare.mjs` now prints
  `blob=`, the diff density of the densest 32x32 tile; the final run reviews
  every settled snap with a high blob.
- **charts-bar-loading against a production build:** the `initial` and
  `loading` snaps catch the endless loading sweep at a different point, 3% to
  9%. The sweep starts when the chart first shows, which depends on page load
  time (the production React page hydrates earlier). Measured from its own
  start the sweep is the same on both sides (x = -0.56 at +300 ms, +0.35 at
  +900 ms); every snap after the loop is 0.00%.
- **liveline-states:** loading and empty snaps at 0.07% to 0.09%; cause not
  found.

## Other open notes

- **ix-scroll-spy first section (closed):** a production React build does not
  announce the first section on load: the announce effect's first run only
  sets a `started` ref and returns. The Next dev baseline announced it about
  420 ms after load only because React Strict Mode runs the effect a second
  time, when the ref is already set. The `Timer` in `ix-scroll-spy.ts` now
  starts with `ms: -1` for the first section (`model.seq === 0`), so the port
  does not announce it either. The compare against production is 0.000%
  (strict 0.044%) light and dark.
- **ix-scroll-spy:** window mode is ported but has no compare.
- **ix-onboarding-stepper:** the `back-mid` snap (150 ms after Back, panel just
  entering) sits at 0.19-0.26% light and dark, around the 0.2% threshold run to
  run. React's panel enter lands one of two frames apart between runs (x at
  190 ms is -14.2 or -16.3 px in Next, -13.9 in the port), so the text diff
  is frame-phase noise, not a measurable difference in the port.
