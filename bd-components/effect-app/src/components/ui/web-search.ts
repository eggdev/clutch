import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior, rawSvg, shape } from "./_ai-shared.ts"
import styles from "./web-search.module.css"

// Ported from https://www.aicss.dev/components/web-search
//
// A search that reports the pages it reads: each result starts as a dotted
// ring, turns into a spinning globe while it loads, then into a check. The
// schedule is the original's and loops: site i is discovered and finished at
// the times below (ms from the start of a cycle), the label stops shimmering
// 800 ms after the last finish, and 2800 ms later the cycle starts again.
// A mount on the root runs the timers from the moment the component mounts.

const QUERY = "JWT auth vulnerabilities and middleware security best practices"

const SITES = [
  { title: "JWT verification best practices", url: "auth0.com/blog/jwt-security-best-practices", discover: 600, finish: 2400 },
  { title: "Node.js authentication security guide", url: "owasp.org/www-project-nodejs-goat", discover: 1600, finish: 4000 },
  { title: "JWT attacks · Web Security Academy", url: "portswigger.net/web-security/jwt", discover: 2800, finish: 5600 }
]

// Six meridians, phase-offset by 1/6 of the cycle, read as one rotating sphere.
const M = {
  L: "M6.057 11.565 C2.081 11.565 0.371 8.159 0.371 5.964 C0.371 3.642 2.152 0.329 6.05 0.329",
  ML: "M6.012 11.55 C4.575 10.496 3.333 8.116 3.321 5.964 C3.307 3.399 4.974 0.977 6.012 0.329",
  MR: "M6.012 11.55 C7.211 10.781 8.715 8.287 8.715 5.964 C8.715 3.399 7.24 1.233 6.012 0.329",
  R: "M6.012 11.55 C9.677 11.55 11.65 8.487 11.65 5.964 C11.65 3.499 9.748 0.329 6.012 0.329"
}

const WebSearchMessage = UiSchema.TaggedEnum({
  Reset: {},
  SiteState: { index: Schema.Number, state: Schema.String },
  Finished: {},
  Toggled: {}
})

const Clock = behavior("WebSearchClock", {}, ({ send }) => {
  let timers: Array<ReturnType<typeof setTimeout>> = []
  let cancelled = false
  const last = Math.max(...SITES.map((s) => s.finish))
  const run = () => {
    send(WebSearchMessage.Reset() as never)
    timers = []
    const at = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms))
    SITES.forEach((site, i) => {
      at(site.discover, () => send(WebSearchMessage.SiteState({ index: i, state: "loading" }) as never))
      at(site.finish, () => send(WebSearchMessage.SiteState({ index: i, state: "done" }) as never))
    })
    at(last + 800, () => send(WebSearchMessage.Finished() as never))
    at(last + 800 + 2800, () => {
      if (!cancelled) run()
    })
  }
  run()
  return () => {
    cancelled = true
    timers.forEach(clearTimeout)
  }
})

// `h` has no builder for SMIL's `animate`; `h.el` makes one, and inside an `<svg>` it gets the SVG namespace.
const smil = <M>(h: Html.H<M>, attrs: Readonly<Record<string, string>>) => (h as any).el("animate").attrs(attrs)

const Globe = <M>(h: Html.H<M>) => {
  const values = [M.L, M.ML, M.MR, M.R, M.L].join(";")
  return rawSvg(
    h,
    {
      viewBox: "0 0 12 12",
      width: "12",
      height: "12",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "0.85",
      "stroke-linecap": "round"
    },
    shape(h, "circle", { cx: "6", cy: "6", r: "5.7", opacity: "0.9" }),
    shape(h, "line", { x1: "0.3", y1: "6", x2: "11.7", y2: "6", opacity: "0.9" }),
    ...["0s", "-1.2s", "-2.4s", "-3.6s", "-4.8s", "-6s"].map((begin) =>
      shape(
        h,
        "path",
        { d: M.L, opacity: "0" },
        smil(h, {
          attributeName: "d",
          dur: "7.2s",
          begin,
          repeatCount: "indefinite",
          calcMode: "spline",
          keyTimes: "0;0.25;0.5;0.75;1",
          keySplines: "0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1;0.42 0 0.58 1",
          values
        }),
        smil(h, {
          attributeName: "opacity",
          dur: "7.2s",
          begin,
          repeatCount: "indefinite",
          calcMode: "linear",
          keyTimes: "0;0.05;0.7;0.75;1",
          values: "0;0.9;0.9;0;0"
        })
      ).key(begin)
    )
  ).style({ overflow: "visible" })
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "1.8",
  "stroke-linecap": "round",
  "stroke-linejoin": "round"
}

const Icon = <M>(h: Html.H<M>, size: string, d: string, extra: Readonly<Record<string, string>> = {}) =>
  rawSvg(
    h,
    { width: size, height: size, viewBox: "0 0 24 24", ...stroke, ...extra },
    shape(h, "path", { d })
  )

export const WebSearchComponent = Html.component({
  name: "WebSearch",
  props: Schema.Struct({}),
  model: Schema.Struct({ states: Schema.Array(Schema.String), done: Schema.Boolean, open: Schema.Boolean }),
  message: WebSearchMessage
}).make({
  init: () => ({ states: SITES.map(() => "pending"), done: false, open: true }),
  update: {
    Reset: ($) => $.evolve({ states: SITES.map(() => "pending"), done: false }),
    SiteState: ($, { index, state }) =>
      $.evolve({ states: $.model.states.map((v, j) => (j === index ? state : v)) }),
    Finished: ($) => $.evolve({ done: true }),
    Toggled: ($) => $.evolve({ open: !$.model.open })
  },
  view: (h, model) => {
    const { states, done, open } = model
    return h.div
      .attr("class", styles.ws)
      .attr("data-state", done ? "done" : "loading")
      .onMount(Clock({}))
      .children(
        h.div.attr("class", styles.wsRow).children(
          Icon(h, "14", "m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"),
          h.span.attr("class", styles.wsLabel).children(
            h.span
              .attr("class", styles.wsShimmer + (done ? " " + styles.isDone : ""))
              .children("Searching ", h.span.attr("class", styles.wsQuote).children(`“${QUERY}”`)),
            h.button
              .attr("type", "button")
              .attr("class", styles.wsChevron)
              .attr("aria-label", "Toggle results")
              .attr("aria-expanded", open ? "true" : "false")
              .on("click", WebSearchMessage.Toggled())
              .children(Icon(h, "10", "m4.5 15.75 7.5-7.5 7.5 7.5"))
          )
        ),
        h.div
          .attr("class", styles.wsCollapsible + (open ? "" : " " + styles.isCollapsed))
          .children(
            h.div.attr("class", styles.wsCollapsibleInner).children(
              h.div.attr("class", styles.wsResults).children(
                h.span.attr("class", styles.wsRail),
                h.ul.attr("class", styles.wsList).children(
                  SITES.map((site, i) =>
                    h.li.key(site.url).children(
                      h.a
                        .attr("href", `https://${site.url}`)
                        .attr("target", "_blank")
                        .attr("rel", "noreferrer")
                        .attr("class", styles.wsSite)
                        .attr("data-state", states[i] ?? "pending")
                        .children(
                          h.span.attr("class", styles.wsBullet).children(
                            h.span.attr("class", styles.wsDots).children(
                              rawSvg(
                                h,
                                { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "currentColor" },
                                shape(h, "circle", {
                                  cx: "12",
                                  cy: "12",
                                  r: "9",
                                  "stroke-width": "1.8",
                                  "stroke-dasharray": "1.8 3.6",
                                  "stroke-linecap": "round"
                                })
                              )
                            ),
                            h.span.attr("class", styles.wsGlobe).children(Globe(h)),
                            h.span.attr("class", styles.wsCheck).children(
                              rawSvg(
                                h,
                                {
                                  viewBox: "0 0 24 24",
                                  width: "16",
                                  height: "16",
                                  fill: "none",
                                  stroke: "currentColor",
                                  "stroke-width": "1.6",
                                  "stroke-linecap": "round",
                                  "stroke-linejoin": "round"
                                },
                                shape(h, "path", {
                                  d: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                })
                              )
                            )
                          ),
                          h.span.attr("class", styles.wsTitle).children(site.title),
                          h.span.attr("class", styles.wsSep).children("·"),
                          h.span.attr("class", styles.wsUrl).children(site.url),
                          h.span.attr("class", styles.wsArrow).children(Icon(h, "10", "M4.5 10.5 12 3m0 0 7.5 7.5M12 3v18"))
                        )
                    )
                  )
                )
              )
            )
          )
      )
  }
})

export interface WebSearchOptions {
  /** Tells two in one view apart. */
  readonly key?: string | undefined
}

const WebSearch = <M>(h: Html.H<M>, options: WebSearchOptions = {}) =>
  WebSearchComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {}
  })

export { WebSearch }
