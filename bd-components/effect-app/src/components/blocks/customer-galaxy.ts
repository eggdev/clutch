// Customer galaxy: every account as a dot on a canvas, sized by what it pays each
// month and colored by health, grouped into clusters by plan, region, health or
// industry. Drag to turn the cloud (it has depth), the buttons or a pinch to zoom,
// click a cluster to fly into it and a dot to look at the account. Keyboard: left
// and right fly between clusters, up and down step through the accounts of the
// cluster you are in, plus and minus zoom, Escape goes back. The ranked list beside
// the canvas, and a list of the largest accounts in the chosen cluster, are the
// plain-text version of the same thing.
//
// The projection is our own (see `_charts-3d.ts`). The accounts are made up.
import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { angleDelta, clamp, DATA, lerp, rgba, rotate, type RGB, Stage, StageCanvas, ZoomControls } from "./_charts-3d"
import { type Account, accounts, GROUP_IDS, GROUP_LABELS, type GroupId, HEALTHS, layoutOf, N, totalRevenue } from "./_galaxy-data"
import { fmtInt, RangePicker } from "./_metrics"
import { RollingNumber } from "./_roll"

const HEALTH_COLORS: Record<string, RGB> = { Healthy: DATA.green, Steady: DATA.blue, "At risk": DATA.coral, Leaving: DATA.pink }
const CLUSTER_COLORS: ReadonlyArray<RGB> = [DATA.blue, DATA.green, DATA.coral, DATA.purple, DATA.pink]
const usd = (n: number) => `$${fmtInt(n)}`
const css = (c: RGB) => rgba(c)

const clusterColor = (group: GroupId, key: string, index: number): RGB => (group === "health" ? HEALTH_COLORS[key]! : CLUSTER_COLORS[index % CLUSTER_COLORS.length]!)

const Message = UiSchema.TaggedEnum({
  SetGroup: { group: Schema.String },
  SetRank: { rank: Schema.String },
  /** Fly into a cluster, by its key. */
  Fly: { cluster: Schema.String },
  /** Look at an account, by id; -1 for none. */
  Pick: { account: Schema.Number },
  Back: {},
  Zoom: { dir: Schema.String }
})

const MORPH_MS = 850
const ease = (t: number) => 1 - Math.pow(1 - t, 3)

// -----------------------------------------------------------------------------
// The canvas
// -----------------------------------------------------------------------------

interface GalaxyArgs {
  readonly group: string
  readonly cluster: string
  readonly account: number
  readonly seq: number
  readonly cmd: string
}

const radiusOf = (a: Account) => clamp(0.0027 * Math.sqrt(a.revenue), 0.014, 0.13)

const GalaxyMount = Mount.makeStream(
  "CustomerGalaxyCanvas",
  { args: { group: Schema.String, cluster: Schema.String, account: Schema.Number, seq: Schema.Number, cmd: Schema.String } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof Message.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLCanvasElement)) return
        let cur: GalaxyArgs = first
        let to = layoutOf(first.group as GroupId)
        let from = to
        let morphStart = -1e9
        let hover = -1
        let tip: HTMLElement | null = null
        const send = (m: typeof Message.Type) => Queue.offerUnsafe(queue, m)
        // Screen position, radius and depth of every account as last drawn.
        const sx = new Float32Array(N)
        const sy = new Float32Array(N)
        const sr = new Float32Array(N)
        const sz = new Float32Array(N)
        let drawn = false
        const order = Array.from({ length: N }, (_, i) => i)
        const cache = { fit: 40, cx: 0, cy: 0, scale: 40 }

        const clusterIndex = () => to.clusters.findIndex((c) => c.key === cur.cluster)
        const fitFor = (w: number, h: number, bound: number) => Math.min((w * 0.5) / (bound + 0.55), (h * 0.5) / (bound + 0.75))

        const flyTo = (stage: Stage, key: string) => {
          const c = to.clusters.find((k) => k.key === key)
          if (c === undefined) return
          const fit = fitFor(stage.width, stage.height, to.bound)
          const zoom = clamp(Math.min(stage.width, stage.height) * 0.42 / (c.radius * fit * 1.1), 1, 24)
          stage.go({ x: c.x, y: c.y, zoom, yaw: stage.target.yaw + angleDelta(stage.target.yaw, 0), pitch: 0 })
        }
        const home = (stage: Stage) => stage.go({ x: 0, y: 0, zoom: 1, yaw: stage.target.yaw + angleDelta(stage.target.yaw, 0), pitch: 0 })

        const showTip = (id: number, clientX: number, clientY: number) => {
          if (tip === null) {
            tip = document.createElement("div")
            tip.setAttribute("aria-hidden", "true")
            tip.style.cssText =
              "position:fixed;z-index:60;pointer-events:none;padding:8px 10px;border-radius:10px;font:12px/16px Inter Variable,Inter,system-ui,sans-serif;background:var(--popover);color:var(--popover-foreground);border:1px solid var(--border);box-shadow:0 8px 24px rgb(0 0 0 / 0.35);white-space:nowrap"
            document.body.append(tip)
          }
          const a = accounts[id]!
          const dim = "color:var(--muted-foreground)"
          const val = "color:var(--foreground);font-variant-numeric:tabular-nums"
          tip.innerHTML = `<div style="font-weight:600;margin-bottom:2px">${a.name}</div><div style="${dim}">Monthly revenue <span style="${val}">${usd(a.revenue)}</span></div><div style="${dim}">Health <span style="${val}">${a.health}</span></div><div style="${dim}">Plan <span style="${val}">${a.plan}</span></div><div style="${dim}">${a.region}, ${a.industry.toLowerCase()}</div>`
          tip.style.left = `${clientX + 14}px`
          tip.style.top = `${clientY + 14}px`
        }
        const hideTip = () => {
          tip?.remove()
          tip = null
        }

        const pick = (x: number, y: number) => {
          if (!drawn) return -1
          for (let k = N - 1; k >= 0; k--) {
            const id = order[k]!
            const r = Math.max(sr[id]!, 2.5) + 2
            if (Math.abs(sx[id]! - x) < r && Math.abs(sy[id]! - y) < r && Math.hypot(sx[id]! - x, sy[id]! - y) <= r) {
              if (cur.cluster !== "" && to.clusters[to.of[id]!]!.key !== cur.cluster) continue
              return id
            }
          }
          return -1
        }

        const clusterAt = (x: number, y: number) => {
          for (let k = 0; k < to.clusters.length; k++) {
            const c = to.clusters[k]!
            const [rx, ry] = rotate(c.x - stage.view.x, c.y - stage.view.y, 0, stage.view.yaw, stage.view.pitch)
            if (Math.hypot(cache.cx + rx * cache.scale - x, cache.cy - ry * cache.scale - y) <= c.radius * cache.scale) return c.key
          }
          return ""
        }

        const members = () => {
          const c = to.clusters.find((k) => k.key === cur.cluster)
          return c === undefined ? [] : c.members
        }

        const stage = yield* Effect.acquireRelease(
          Effect.sync(
            () =>
              new Stage({
                canvas: node,
                view: { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 },
                zoomRange: [0.6, 30],
                pitchRange: [-1.2, 1.2],
                busy: (now) => now - morphStart < MORPH_MS + 50,
                onHover: (x, y) => {
                  const id = x === null ? -1 : pick(x, y)
                  if (id !== hover) {
                    hover = id
                    node.style.cursor = id >= 0 ? "pointer" : ""
                    stage.requestDraw()
                  }
                  if (id < 0) hideTip()
                  else {
                    const box = node.getBoundingClientRect()
                    showTip(id, box.left + (x ?? 0), box.top + y)
                  }
                },
                onDrag: (on) => {
                  if (on) hideTip()
                },
                onClick: (x, y) => {
                  const id = pick(x, y)
                  if (id >= 0) {
                    const key = to.clusters[to.of[id]!]!.key
                    if (cur.cluster === key || to.clusters.length === 1) send(Message.Pick({ account: id === cur.account ? -1 : id }))
                    else send(Message.Fly({ cluster: key }))
                    return
                  }
                  const key = clusterAt(x, y)
                  if (key !== "" && key !== cur.cluster && to.clusters.length > 1) send(Message.Fly({ cluster: key }))
                  else if (key === "" && (cur.cluster !== "" || cur.account >= 0)) send(Message.Back())
                },
                onKey: (e) => {
                  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return false
                  const clusters = to.clusters
                  if (e.key === "Escape") {
                    send(Message.Back())
                    return true
                  }
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    if (clusters.length < 2) return false
                    const at = clusterIndex()
                    const dir = e.key === "ArrowRight" ? 1 : -1
                    const next = at < 0 ? (dir > 0 ? 0 : clusters.length - 1) : (at + dir + clusters.length) % clusters.length
                    send(Message.Fly({ cluster: clusters[next]!.key }))
                    return true
                  }
                  if (e.key === "ArrowUp" || e.key === "ArrowDown") {
                    if (cur.cluster === "" && clusters.length > 1) return false
                    const list = clusters.length === 1 ? clusters[0]!.members : members()
                    if (list.length === 0) return false
                    const at = list.indexOf(cur.account)
                    const dir = e.key === "ArrowDown" ? 1 : -1
                    const next = at < 0 ? (dir > 0 ? 0 : list.length - 1) : clamp(at + dir, 0, list.length - 1)
                    send(Message.Pick({ account: list[next]! }))
                    return true
                  }
                  if (e.key === "Enter" && cur.cluster === "" && clusters.length === 1) {
                    send(Message.Pick({ account: clusters[0]!.members[0]! }))
                    return true
                  }
                  return false
                },
                draw: (g, s, now) => draw(g, s, now)
              })
          ),
          (s) =>
            Effect.sync(() => {
              hideTip()
              s.dispose()
            })
        )

        function draw(g: CanvasRenderingContext2D, s: Stage, now: number) {
          const colors = s.colors
          const m = s.reduced ? 1 : ease(clamp((now - morphStart) / MORPH_MS, 0, 1))
          const bound = lerp(from.bound, to.bound, m)
          const fit = fitFor(s.width, s.height, bound)
          const scale = fit * s.view.zoom
          const cx = s.width / 2
          const cy = s.height / 2 + 8
          cache.fit = fit
          cache.cx = cx
          cache.cy = cy
          cache.scale = scale
          const { yaw, pitch, x: vx, y: vy } = s.view
          const D = 22
          const flown = cur.cluster !== ""
          const fa = from.pos
          const ta = to.pos
          for (let i = 0; i < N; i++) {
            const px = lerp(fa[i * 3]!, ta[i * 3]!, m)
            const py = lerp(fa[i * 3 + 1]!, ta[i * 3 + 1]!, m)
            const pz = lerp(fa[i * 3 + 2]!, ta[i * 3 + 2]!, m)
            const [rx, ry, rz] = rotate(px - vx, py - vy, pz, yaw, pitch)
            const k = D / Math.max(0.5, D - rz)
            sx[i] = cx + rx * scale * k
            sy[i] = cy - ry * scale * k
            sz[i] = rz
            sr[i] = Math.max(0.9, radiusOf(accounts[i]!) * scale * k)
          }
          order.sort((a, b) => sz[a]! - sz[b]!)
          drawn = true

          for (let k = 0; k < N; k++) {
            const id = order[k]!
            const a = accounts[id]!
            const x = sx[id]!
            const y = sy[id]!
            const r = sr[id]!
            if (x < -r || y < -r || x > s.width + r || y > s.height + r) continue
            const inCluster = !flown || to.clusters[to.of[id]!]!.key === cur.cluster
            const depth = 0.62 + 0.38 * clamp((sz[id]! / Math.max(0.5, to.bound)) * 1.2 + 0.5, 0, 1)
            let alpha = inCluster ? depth : 0.1
            if (cur.account >= 0 && id !== cur.account && inCluster) alpha *= 0.55
            g.fillStyle = rgba(HEALTH_COLORS[a.health]!, Math.round(alpha * 1000) / 1000)
            g.beginPath()
            g.arc(x, y, r, 0, Math.PI * 2)
            g.fill()
          }

          // The account in focus, ringed on top.
          for (const id of [cur.account, hover]) {
            if (id < 0) continue
            g.strokeStyle = colors.foreground
            g.lineWidth = id === cur.account ? 2 : 1.25
            g.beginPath()
            g.arc(sx[id]!, sy[id]!, sr[id]! + 3.5, 0, Math.PI * 2)
            g.stroke()
          }

          // Cluster names above their clouds.
          g.font = "500 13px Inter Variable, Inter, system-ui, sans-serif"
          g.textAlign = "center"
          g.textBaseline = "alphabetic"
          for (const c of to.clusters) {
            if (to.clusters.length === 1 && !flown) continue
            if (flown && c.key !== cur.cluster) continue
            const [rx, ry] = rotate(c.x - vx, c.y - vy, 0, yaw, pitch)
            g.globalAlpha = m
            g.fillStyle = colors.foreground
            g.fillText(`${c.label} ${c.count}`, cx + rx * scale, cy - ry * scale - c.radius * scale - 12)
          }
          g.globalAlpha = 1
        }

        const apply = (next: GalaxyArgs) => {
          const prev = cur
          cur = next
          if (next.group !== prev.group) {
            // The dots slide from where they were to the new clusters.
            const now = performance.now()
            const m = ease(clamp((now - morphStart) / MORPH_MS, 0, 1))
            if (m < 1) {
              const mid = new Float32Array(N * 3)
              for (let i = 0; i < N * 3; i++) mid[i] = lerp(from.pos[i]!, to.pos[i]!, m)
              from = { ...from, pos: mid, bound: lerp(from.bound, to.bound, m) }
            } else from = to
            to = layoutOf(next.group as GroupId)
            morphStart = now
            if (next.cluster === "") home(stage)
          }
          if (next.cluster !== prev.cluster || next.group !== prev.group) {
            if (next.cluster !== "") flyTo(stage, next.cluster)
            else home(stage)
          }
          if (next.seq !== prev.seq) {
            if (next.cmd === "zoom-in") stage.zoomBy(1.35)
            else if (next.cmd === "zoom-out") stage.zoomBy(1 / 1.35)
            else if (next.cmd === "reset") home(stage)
          }
          stage.requestDraw()
        }
        if (first.cluster !== "") flyTo(stage, first.cluster)
        stage.requestDraw()
        yield* Stream.runForEach(changes, (next) => Effect.sync(() => apply(next)))
      })
    )
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

export const CustomerGalaxy = Html.component({
  name: "CustomerGalaxy",
  model: Schema.Struct({
    group: Schema.String,
    rank: Schema.String,
    cluster: Schema.String,
    account: Schema.Number,
    seq: Schema.Number,
    cmd: Schema.String
  }),
  message: Message
}).make({
  init: () => ({ group: "plan", rank: "revenue", cluster: "", account: -1, seq: 0, cmd: "" }),
  update: {
    SetGroup: ($, { group }) => $.evolve({ group, cluster: "", account: -1 }),
    SetRank: ($, { rank }) => $.evolve({ rank }),
    Fly: ($, { cluster }) => $.evolve({ cluster, account: -1 }),
    Pick: ($, { account }) => {
      if (account < 0) return $.evolve({ account })
      const layout = layoutOf($.model.group as GroupId)
      return $.evolve({ account, cluster: layout.clusters[layout.of[account]!]!.key })
    },
    Back: ($) => ($.model.account >= 0 ? $.evolve({ account: -1 }) : $.evolve({ cluster: "", account: -1, cmd: "reset", seq: $.model.seq + 1 })),
    Zoom: ($, { dir }) => $.evolve({ cmd: dir === "in" ? "zoom-in" : "zoom-out", seq: $.model.seq + 1 })
  },
  view: (h, model) => {
    const group = model.group as GroupId
    const layout = layoutOf(group)
    const clusters = layout.clusters
    const flown = clusters.find((c) => c.key === model.cluster)
    const picked = model.account >= 0 ? accounts[model.account]! : null
    const many = clusters.length > 1

    const ranked = clusters
      .map((c, i) => ({ c, color: clusterColor(group, c.key, i) }))
      .sort((a, b) => (model.rank === "revenue" ? b.c.revenue - a.c.revenue : b.c.count - a.c.count))
    const top = Math.max(1, ...ranked.map((r) => (model.rank === "revenue" ? r.c.revenue : r.c.count)))

    const status =
      picked !== null
        ? `${picked.name}: ${usd(picked.revenue)} a month, ${picked.health.toLowerCase()}, ${picked.plan} plan.`
        : flown !== undefined
          ? `${flown.label}: ${flown.count} accounts, ${usd(flown.revenue)} a month. Up and down step through its largest accounts.`
          : many
            ? `${N} accounts in ${clusters.length} clusters by ${group}.`
            : `${N} accounts in one cloud.`

    const legendDot = (label: string, color: RGB) =>
      h.span.key(label).attr("class", "inline-flex items-center gap-1.5").children(h.span.attr("aria-hidden", "true").attr("class", "size-2.5 rounded-full").style({ background: css(color) }), label)

    return h.section
      .attr("aria-labelledby", "customer-galaxy-title")
      .attr("class", "w-full overflow-hidden rounded-2xl border border-border bg-card text-card-foreground")
      .children(
        h.header
          .attr("class", "flex items-start justify-between gap-6 px-5 pt-5")
          .children(
            h.div
              .attr("class", "min-w-0")
              .children(
                h.h2.attr("id", "customer-galaxy-title").attr("class", "text-base font-semibold leading-6 text-foreground").children("Every account at a glance"),
                h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Each dot is a clinic, sized by what it pays each month.")
              ),
            RangePicker(h, {
              key: "customer-galaxy-group",
              label: "Group accounts by:",
              options: GROUP_IDS.map((id) => ({ value: id, label: GROUP_LABELS[id] })),
              value: model.group,
              onChange: (value) => Message.SetGroup({ group: value })
            })
          ),
        h.p
          .attr("class", "mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-5 text-xs text-muted-foreground")
          .attr("aria-hidden", "true")
          .children(
            ...HEALTHS.map((name) => legendDot(name, HEALTH_COLORS[name]!)),
            h.span
              .attr("class", "inline-flex items-center gap-1.5")
              .children(
                h.span.attr("class", "size-1.5 rounded-full border border-muted-foreground"),
                h.span.attr("class", "size-2.5 rounded-full border border-muted-foreground"),
                h.span.attr("class", "size-3.5 rounded-full border border-muted-foreground"),
                "Size shows monthly revenue"
              )
          ),
        h.div
          .attr("class", "grid grid-cols-[1fr_17.5rem] gap-2 px-5 pt-1")
          .children(
            h.div
              .attr("class", "relative h-[26rem]")
              .children(
                StageCanvas(h, {
                  label: "Account map. Left and right fly between clusters, up and down step through accounts, plus and minus zoom, Escape goes back."
                }).onMount(
                  GalaxyMount({ group: model.group, cluster: model.cluster, account: model.account, seq: model.seq, cmd: model.cmd })
                ),
                h.p
                  .attr("class", "pointer-events-none absolute bottom-1 left-1 text-[0.6875rem] leading-4 text-muted-foreground")
                  .children("Drag to turn, click a cluster to fly in."),
                ZoomControls(h, {
                  zoomOut: Message.Zoom({ dir: "out" }),
                  zoomIn: Message.Zoom({ dir: "in" }),
                  fit: Message.Back(),
                  fitLabel: "Show every account",
                  className: "absolute bottom-0 right-0"
                })
              ),
            h.div
              .attr("class", "flex flex-col gap-5 pl-4 pt-8")
              .children(
                h.div
                  .attr("class", "flex gap-8")
                  .children(
                    h.div.children(
                      h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Monthly revenue"),
                      h.p.attr("class", "text-2xl font-semibold leading-8 text-foreground").children(RollingNumber(h, { key: "cg-revenue", text: usd(totalRevenue) }))
                    ),
                    h.div.children(
                      h.p.attr("class", "text-sm leading-5 text-muted-foreground").children("Accounts"),
                      h.p.attr("class", "text-2xl font-semibold leading-8 text-foreground").children(RollingNumber(h, { key: "cg-accounts", text: fmtInt(N) }))
                    )
                  ),
                RangePicker(h, {
                  key: "customer-galaxy-rank",
                  label: "Rank by",
                  options: [
                    { value: "revenue", label: "Revenue" },
                    { value: "accounts", label: "Accounts" }
                  ],
                  value: model.rank,
                  onChange: (value) => Message.SetRank({ rank: value })
                }),
                h.ul
                  .attr("class", "flex flex-col gap-1")
                  .attr("aria-label", `Clusters ranked by ${model.rank}`)
                  .children(
                    ...ranked.map((r) => {
                      const value = model.rank === "revenue" ? r.c.revenue : r.c.count
                      return h.li.key(r.c.key).children(
                        h.button
                          .attr("type", "button")
                          .attr("aria-pressed", model.cluster === r.c.key ? "true" : "false")
                          .attr("aria-label", `${r.c.label}, ${fmtInt(r.c.count)} accounts, ${usd(r.c.revenue)} a month`)
                          .attr("class", "w-full rounded-lg px-1 py-1.5 text-left outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring/60")
                          .on("click", model.cluster === r.c.key ? Message.Back() : Message.Fly({ cluster: r.c.key }))
                          .children(
                            h.span
                              .attr("class", "flex items-baseline justify-between gap-3 text-sm leading-5")
                              .children(
                                h.span.attr("class", cn("truncate", model.cluster === r.c.key ? "font-semibold text-foreground" : "text-foreground")).children(r.c.label),
                                h.span.attr("class", "tabular-nums text-foreground").children(RollingNumber(h, { key: `cg-rank-${r.c.key}`, text: model.rank === "revenue" ? usd(value) : fmtInt(value) }))
                              ),
                            h.span
                              .attr("aria-hidden", "true")
                              .attr("class", "mt-1.5 block h-[3px] rounded-full motion-safe:transition-[width] motion-safe:duration-300")
                              .style({ width: `${(value / top) * 100}%`, background: css(r.color) })
                          )
                      )
                    })
                  )
              )
          ),
        h.p.attr("role", "status").attr("class", "mx-5 mt-2 pb-5 text-sm leading-5 text-muted-foreground").children(status),
        flown === undefined
          ? null
          : h.ol
            .attr("class", "sr-only")
            .attr("aria-label", `Largest accounts in ${flown.label}`)
            .children(
              ...flown.members.slice(0, 12).map((id) =>
                h.li.key(`big-${id}`).children(
                  h.button
                    .attr("type", "button")
                    .on("click", Message.Pick({ account: id }))
                    .children(`${accounts[id]!.name}, ${usd(accounts[id]!.revenue)} a month, ${accounts[id]!.health.toLowerCase()}`)
                )
              )
            )
      )
  }
})
