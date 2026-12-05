import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { ChevronRight, Icon, Minus, Plus } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { clamp, dataHues, easeInOut, Glyph, Shell, tween, type Tween } from "./_motion-kit"

// Semantic zoom: one map of five teams, seventeen projects and eighty-three
// tasks. What each box shows depends on how large it is on screen: a team
// shows its name, a project its title and progress once it is big enough to
// read, a task its row once the project is big enough to read its rows. Pan
// and zoom by wheel, pinch, drag, the + and - buttons or the keyboard; click a
// box (or press Enter) to fly into it, Escape to fly back out.
//
// The camera is a view box. Its numbers change every frame, so the camera lives
// in a behavior that writes the view box, the level-of-detail opacity of each
// label and the zoom readout straight onto the DOM, and reports to the model
// (selected box, framed box, zoom text, tour state) only when something settles.

// -----------------------------------------------------------------------------
// Data: 17 projects with their 83 tasks, by team
// -----------------------------------------------------------------------------

type Status = "open" | "done" | "blocked"
type RawTask = readonly [name: string, status: Status, due: string | null, who: string]

const people: Readonly<Record<string, string>> = {
  IM: "Iris Moon",
  CD: "Cara Doyle",
  DP: "Dev Patel",
  JA: "Jon Abara",
  BO: "Ben Ochoa",
  FW: "Finn Walsh",
  AK: "Ada Kerr",
  HL: "Hugo Lind",
  GR: "Gita Rao",
  KS: "Kit Sato",
  LF: "Lena Ford"
}

const teamNames = ["Booking", "Clinic success", "Platform", "Growth", "Payments"] as const

const raw: ReadonlyArray<ReadonlyArray<readonly [name: string, tasks: ReadonlyArray<RawTask>]>> = [
  [
    ["Waitlist offers", [["Test reminders", "open", "20 Nov", "IM"], ["Write up the copy", "done", null, "CD"], ["Fix edge cases", "open", "15 Dec", "IM"], ["Ship the rollout", "open", "15 Nov", "CD"], ["Test access rules", "blocked", "6 Dec", "IM"], ["Ship the rollout", "open", "29 Nov", "CD"]]],
    ["Group sessions", [["Plan edge cases", "done", null, "CD"], ["Ship the empty state", "done", null, "DP"], ["Ship the API", "open", "16 Nov", "JA"], ["Draft edge cases", "done", null, "CD"]]],
    ["Online forms", [["Draft analytics", "done", null, "BO"], ["Measure analytics", "done", null, "FW"], ["Review edge cases", "open", "15 Nov", "BO"], ["Plan the rollout", "open", "15 Nov", "FW"]]],
    ["Reschedule by text", [["Write up the empty state", "open", "4 Dec", "BO"], ["Draft analytics", "blocked", "17 Dec", "FW"], ["Measure the rollout", "done", null, "AK"], ["Test edge cases", "blocked", "21 Dec", "BO"], ["Draft analytics", "done", null, "FW"]]]
  ],
  [
    ["New clinic setup", [["Test the empty state", "done", null, "JA"], ["Review the API", "done", null, "CD"], ["Review the empty state", "done", null, "BO"], ["Measure edge cases", "done", null, "JA"], ["Test the rollout", "done", null, "CD"], ["Ship the empty state", "open", "19 Nov", "BO"]]],
    ["Training videos", [["Ship the empty state", "open", "12 Dec", "HL"], ["Review the copy", "done", null, "BO"], ["Measure reminders", "blocked", "27 Nov", "HL"], ["Plan edge cases", "done", null, "BO"], ["Draft access rules", "done", null, "HL"]]],
    ["Health checks", [["Write up the API", "done", null, "BO"], ["Plan analytics", "done", null, "FW"], ["Measure analytics", "done", null, "AK"], ["Ship access rules", "open", "17 Dec", "CD"]]]
  ],
  [
    ["Faster calendar", [["Plan access rules", "done", null, "DP"], ["Write up the empty state", "open", "10 Dec", "BO"], ["Fix the empty state", "done", null, "AK"], ["Test the API", "blocked", "21 Nov", "FW"], ["Test the copy", "done", null, "DP"], ["Plan reminders", "blocked", "23 Nov", "BO"]]],
    ["Room sync", [["Review the API", "open", "29 Nov", "DP"], ["Review the empty state", "done", null, "DP"], ["Review edge cases", "open", "24 Nov", "DP"], ["Plan access rules", "open", "16 Nov", "DP"], ["Measure reminders", "open", "17 Dec", "DP"], ["Plan reminders", "open", "25 Nov", "DP"]]],
    ["Audit log", [["Ship the copy", "blocked", "3 Dec", "GR"], ["Fix analytics", "blocked", "17 Nov", "JA"], ["Fix reminders", "done", null, "DP"], ["Plan the copy", "open", "1 Dec", "GR"], ["Write up reminders", "done", null, "JA"]]],
    ["Data export", [["Test edge cases", "open", "16 Dec", "CD"], ["Ship the API", "open", "17 Dec", "DP"], ["Draft the empty state", "done", null, "CD"], ["Measure reminders", "blocked", "22 Nov", "DP"]]]
  ],
  [
    ["Referral rewards", [["Plan the API", "done", null, "KS"], ["Write up the rollout", "done", null, "DP"], ["Draft the API", "done", null, "KS"], ["Fix access rules", "open", "1 Dec", "DP"]]],
    ["Pricing page", [["Review the copy", "done", null, "KS"], ["Fix analytics", "done", null, "FW"], ["Plan the copy", "done", null, "KS"], ["Plan the API", "done", null, "FW"], ["Measure the rollout", "blocked", "7 Dec", "KS"], ["Measure the rollout", "done", null, "FW"]]],
    ["Trial emails", [["Draft the rollout", "open", "19 Dec", "HL"], ["Ship the API", "blocked", "28 Nov", "LF"], ["Draft the copy", "blocked", "11 Dec", "HL"], ["Measure the empty state", "blocked", "30 Nov", "LF"], ["Plan reminders", "blocked", "13 Dec", "HL"], ["Ship access rules", "open", "4 Dec", "LF"]]]
  ],
  [
    ["Card on file", [["Measure the empty state", "open", "28 Nov", "CD"], ["Write up the copy", "done", null, "AK"], ["Measure reminders", "open", "8 Dec", "CD"], ["Measure edge cases", "done", null, "AK"]]],
    ["Deposits", [["Plan the empty state", "open", "14 Nov", "HL"], ["Review the copy", "done", null, "FW"], ["Measure edge cases", "open", "7 Dec", "IM"], ["Write up the API", "open", "2 Dec", "HL"]]],
    ["Refund flow", [["Write up the copy", "done", null, "FW"], ["Ship the API", "blocked", "21 Dec", "AK"], ["Write up the empty state", "open", "16 Dec", "DP"], ["Ship reminders", "open", "21 Dec", "FW"]]]
  ]
]

// -----------------------------------------------------------------------------
// The tree: every box with its rectangle in map units, and its numbers
// -----------------------------------------------------------------------------

const WORLD_W = 1000
const WORLD_H = 620
const ASPECT = WORLD_H / WORLD_W

type Kind = "root" | "team" | "project" | "task"

interface Stats {
  readonly open: number
  readonly blocked: number
  readonly done: number
  readonly total: number
  readonly nextDue: string
  readonly people: ReadonlyArray<string>
}

interface MapNode {
  readonly id: string
  readonly kind: Kind
  readonly name: string
  readonly parent: string | null
  readonly children: Array<string>
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
  /** Index of the team, for its hue. */
  readonly team: number
  readonly stats: Stats
  readonly task?: { readonly status: Status; readonly due: string | null }
}

const dueKey = (due: string) => {
  const [day, month] = due.split(" ")
  return (month === "Dec" ? 12 : 11) * 100 + Number(day)
}

const statsOf = (tasks: ReadonlyArray<RawTask>): Stats => {
  const pending = tasks.filter((t) => t[1] !== "done")
  const dues = pending.flatMap((t) => (t[2] === null ? [] : [t[2]])).sort((a, b) => dueKey(a) - dueKey(b))
  const who: Array<string> = []
  for (const t of tasks) if (!who.includes(t[3])) who.push(t[3])
  return {
    open: pending.length,
    blocked: tasks.filter((t) => t[1] === "blocked").length,
    done: tasks.length - pending.length,
    total: tasks.length,
    nextDue: dues[0] ?? "Nothing due",
    people: who
  }
}

const TEAM_RECTS = [
  [20, 20, 312, 280],
  [344, 20, 312, 280],
  [668, 20, 312, 280],
  [20, 320, 474, 280],
  [506, 320, 474, 280]
] as const

const nodes = new Map<string, MapNode>()
const teams: Array<MapNode> = []
const projects: Array<MapNode> = []
const tasks: Array<MapNode> = []

{
  const everything: Array<RawTask> = raw.flatMap((team) => team.flatMap(([, list]) => list))
  const root: MapNode = {
    id: "root",
    kind: "root",
    name: "Fernhill",
    parent: null,
    children: [],
    x: 0,
    y: 0,
    w: WORLD_W,
    h: WORLD_H,
    team: 0,
    stats: statsOf(everything)
  }
  nodes.set("root", root)
  raw.forEach((list, ti) => {
    const [tx, ty, tw, th] = TEAM_RECTS[ti]!
    const team: MapNode = {
      id: `team-${ti}`,
      kind: "team",
      name: teamNames[ti]!,
      parent: "root",
      children: [],
      x: tx,
      y: ty,
      w: tw,
      h: th,
      team: ti,
      stats: statsOf(list.flatMap(([, t]) => t))
    }
    nodes.set(team.id, team)
    teams.push(team)
    root.children.push(team.id)
    const pw = (tw - 36) / 2
    list.forEach(([pname, list2], pi) => {
      const px = tx + 12 + (pi % 2) * (pw + 12)
      const py = ty + 56 + Math.floor(pi / 2) * 112
      const project: MapNode = {
        id: `${team.id}-p${pi}`,
        kind: "project",
        name: pname,
        parent: team.id,
        children: [],
        x: px,
        y: py,
        w: pw,
        h: 100,
        team: ti,
        stats: statsOf(list2)
      }
      nodes.set(project.id, project)
      projects.push(project)
      team.children.push(project.id)
      const step = 56 / list2.length
      list2.forEach(([tname, status, due], k) => {
        const task: MapNode = {
          id: `${project.id}-t${k}`,
          kind: "task",
          name: tname,
          parent: project.id,
          children: [],
          x: px + 0.06 * pw,
          y: py + 30 + k * step,
          w: 0.88 * pw,
          h: step * 0.82,
          team: ti,
          stats: statsOf([list2[k]!]),
          task: { status, due }
        }
        nodes.set(task.id, task)
        tasks.push(task)
        project.children.push(task.id)
      })
    })
  })
}

const node = (id: string) => nodes.get(id)!

const percent = (n: MapNode) => (n.stats.total === 0 ? 0 : Math.round((n.stats.done / n.stats.total) * 100))

const levelName: Readonly<Record<Kind, string>> = { root: "Company", team: "Team", project: "Project", task: "Task" }

/** What the side panel and the status line say about a box. */
export const describeNode = (id: string) => {
  const n = node(id)
  return {
    name: n.name,
    level: levelName[n.kind],
    open: n.stats.open,
    blocked: n.stats.blocked,
    nextDue: n.stats.nextDue,
    progress: `${n.stats.done} of ${n.stats.total} done`,
    percent: percent(n),
    people: n.stats.people.map((p) => ({ initials: p, name: people[p] ?? p })),
    status: `${n.name}: ${n.stats.open} open task${n.stats.open === 1 ? "" : "s"}, ${percent(n)}% done.${
      n.children.length > 0 ? " Enter zooms in." : ""
    }`
  }
}

const pathTo = (id: string): ReadonlyArray<MapNode> => {
  const path: Array<MapNode> = []
  for (let n: MapNode | undefined = node(id); n !== undefined; n = n.parent === null ? undefined : node(n.parent)) path.unshift(n)
  return path
}

// -----------------------------------------------------------------------------
// The camera
// -----------------------------------------------------------------------------

interface Cam {
  /** Left and top of the view box, and its width; its height keeps the map's aspect. */
  readonly x: number
  readonly y: number
  readonly w: number
}

const MIN_W = 25 // 40x
const MAX_W = 1400 // 0.7x
const STEP = 1.4
const FLIGHT = 0.6
const MARGIN = 1.16

const centerOf = (c: Cam) => ({ x: c.x + c.w / 2, y: c.y + (c.w * ASPECT) / 2 })

const camAt = (cx: number, cy: number, w: number): Cam => ({ x: cx - w / 2, y: cy - (w * ASPECT) / 2, w })

/** The view that frames a box with a little air; a task frames its project. */
const frameOf = (id: string): Cam => {
  const n = node(id)
  if (n.kind === "root") return { x: 0, y: 0, w: WORLD_W }
  if (n.kind === "task") return frameOf(n.parent!)
  return camAt(n.x + n.w / 2, n.y + n.h / 2, Math.max(n.w * MARGIN, (n.h * MARGIN) / ASPECT))
}

const limit = (c: Cam): Cam => {
  const w = clamp(c.w, MIN_W, MAX_W)
  const mid = centerOf(c)
  return camAt(clamp(mid.x, 0, WORLD_W), clamp(mid.y, 0, WORLD_H), w)
}

/** Zooms by `factor`, keeping the map point at screen fraction (fx, fy) in place. */
const zoomAt = (c: Cam, factor: number, fx: number, fy: number): Cam => {
  const w = clamp(c.w / factor, MIN_W, MAX_W)
  const ax = c.x + fx * c.w
  const ay = c.y + fy * c.w * ASPECT
  return { x: ax - fx * w, y: ay - fy * w * ASPECT, w }
}

const zoomText = (c: Cam) => `${(WORLD_W / c.w).toFixed(1)}x`

// Level of detail. A label shows only when its text would be large enough to
// read, and a team's name goes again once it grows past the screen's size.
// The numbers are on-screen pixels; the thresholds are the showcase's, read off
// its opacity at a range of zooms.
const readable = (px: number, from: number, to: number) => clamp((px - from) / (to - from), 0, 1)
const TEAM_FONT = 19
/** A team's label fades out between these on-screen sizes of its title. */
const TEAM_FADE = [118, 160] as const
/** A project's title and bar fade in between these on-screen sizes of its title. */
const PROJECT_READABLE = [2.72, 5.44] as const
/** A project's rows fade in between these on-screen widths of the project box. */
const ROWS_READABLE = [187, 294] as const

const lodOpacity = (kind: string, unit: number, pxPerUnit: number) =>
  kind === "team"
    ? 1 - readable(TEAM_FONT * pxPerUnit, TEAM_FADE[0], TEAM_FADE[1])
    : kind === "proj"
    ? readable(unit * pxPerUnit, PROJECT_READABLE[0], PROJECT_READABLE[1])
    : readable(unit * pxPerUnit, ROWS_READABLE[0], ROWS_READABLE[1])

// -----------------------------------------------------------------------------
// Messages and behavior
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  State: { selected: Schema.String, focus: Schema.String, zoom: Schema.String, touring: Schema.Boolean }
})

/** The stops of the tour, one every 1.8 seconds, ending back at the company. */
const TOUR = ["team-2", "team-2-p0", "team-2-p0-t1", "team-0", "root"] as const
const DWELL_MS = 1800

const ancestorAt = (id: string, depth: number) => pathTo(id)[depth]?.id

/**
 * Owns the camera and everything that happens per frame. Mounted on the whole
 * block: it listens on the map for the pointer, wheel and keys, and on the
 * block for `data-cmd` buttons (zoom, breadcrumbs, the tour).
 */
const Camera = behavior(
  "SemanticZoomCamera",
  {},
  ({ node: root, send }) => {
    const app = root.querySelector<HTMLElement>("[data-map]")!
    const svg = app.querySelector<SVGSVGElement>("svg")!
    const readout = root.querySelector<HTMLElement>("[data-zoom-label]")!
    const lods = [...svg.querySelectorAll<SVGElement>("[data-lod]")].map((el) => ({
      el,
      kind: el.dataset.lod!,
      unit: Number(el.dataset.u ?? 0)
    }))

    let cam: Cam = { x: 0, y: 0, w: WORLD_W }
    let target = cam
    let selected = "team-0"
    let focus = "root"
    let touring = false
    let anim: Tween | null = null
    let tourTimer: ReturnType<typeof setTimeout> | undefined
    let idleTimer: ReturnType<typeof setTimeout> | undefined
    let width = svg.getBoundingClientRect().width || 706

    const publish = () => send(Message.State({ selected, focus, zoom: zoomText(cam), touring }) as never)

    const paint = () => {
      const ppu = width / cam.w
      for (const l of lods) {
        const o = lodOpacity(l.kind, l.unit, ppu)
        l.el.style.opacity = String(o)
        // Rows that cannot be seen are taken out of the layout, so they cannot be hit either.
        if (l.kind === "tasks") l.el.style.display = o > 0 ? "" : "none"
      }
      readout.textContent = zoomText(cam)
    }

    const show = (next: Cam) => {
      cam = next
      svg.setAttribute("viewBox", `${next.x} ${next.y} ${next.w} ${next.w * ASPECT}`)
      paint()
    }

    const stopFlight = () => {
      anim?.stop()
      anim = null
      target = cam
    }

    /** Eases the camera to `to` (a jump under reduced motion). */
    const fly = (to: Cam, duration = FLIGHT) => {
      stopFlight()
      const end = limit(to)
      target = end
      const from = cam
      const a = centerOf(from)
      const b = centerOf(end)
      const lw0 = Math.log(from.w)
      const lw1 = Math.log(end.w)
      const handle = tween({
        duration,
        ease: easeInOut,
        onUpdate: (t) => {
          const w = Math.exp(lw0 + (lw1 - lw0) * t)
          show(t >= 1 ? end : limit(camAt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, w)))
        },
        onComplete: () => {
          anim = null
          publish()
        }
      })
      if (target === end) anim = handle
    }

    /** Flies into a box. A task keeps its project framed and takes the selection. */
    const flyInto = (id: string, cameFrom?: string) => {
      const n = node(id)
      if (n.kind === "task") {
        focus = n.parent!
        selected = id
      } else {
        focus = id
        selected = cameFrom !== undefined && n.children.includes(cameFrom) ? cameFrom : n.children[0] ?? id
      }
      fly(frameOf(id))
      publish()
    }

    const flyOut = () => {
      if (focus === "root") {
        if (target.w !== WORLD_W || target.x !== 0 || target.y !== 0) flyInto("root", ancestorAt(selected, 1))
        return
      }
      flyInto(node(focus).parent!, focus)
    }

    const zoomBy = (factor: number) => fly(zoomAt(target, factor, 0.5, 0.5))

    // -- the tour -------------------------------------------------------------
    const stopTour = () => {
      if (tourTimer !== undefined) clearTimeout(tourTimer)
      tourTimer = undefined
      if (touring) {
        touring = false
        publish()
      }
    }
    const tourStep = (i: number) => {
      if (i >= TOUR.length) return stopTour()
      flyInto(TOUR[i]!)
      tourTimer = setTimeout(() => tourStep(i + 1), DWELL_MS)
    }
    const startTour = () => {
      stopTour()
      touring = true
      tourStep(0)
    }

    // -- keyboard: arrows move between sibling boxes -----------------------------
    const moveSelection = (key: string) => {
      const here = node(selected)
      const cx = here.x + here.w / 2
      const cy = here.y + here.h / 2
      const dx = key === "ArrowRight" ? 1 : key === "ArrowLeft" ? -1 : 0
      const dy = key === "ArrowDown" ? 1 : key === "ArrowUp" ? -1 : 0
      let best: MapNode | undefined
      let bestScore = Infinity
      for (const id of node(here.parent ?? "root").children) {
        if (id === selected) continue
        const s = node(id)
        const ox = s.x + s.w / 2 - cx
        const oy = s.y + s.h / 2 - cy
        const along = ox * dx + oy * dy
        if (along <= 0.5) continue
        const across = Math.abs(dx === 0 ? ox : oy)
        const score = along + 2 * across
        if (score < bestScore) {
          best = s
          bestScore = score
        }
      }
      if (best === undefined) return
      selected = best.id
      // Bring the box into view if the user has panned or zoomed away from it.
      const view = { w: target.w, h: target.w * ASPECT }
      const inside =
        best.x >= target.x && best.y >= target.y && best.x + best.w <= target.x + view.w && best.y + best.h <= target.y + view.h
      if (!inside) fly(camAt(best.x + best.w / 2, best.y + best.h / 2, target.w), 0.4)
      publish()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target !== app || event.altKey || event.ctrlKey || event.metaKey) return
      const key = event.key
      const handled =
        key === "+" || key === "="
          ? (zoomBy(STEP), true)
          : key === "-" || key === "_"
          ? (zoomBy(1 / STEP), true)
          : key === "Home"
          ? (flyInto("root", ancestorAt(selected, 1)), true)
          : key === "Escape"
          ? (flyOut(), true)
          : key === "Enter" || key === " "
          ? (flyInto(selected), true)
          : key.startsWith("Arrow")
          ? (moveSelection(key), true)
          : false
      if (!handled) return
      event.preventDefault()
      stopTour()
    }

    // -- buttons ------------------------------------------------------------------
    const onClick = (event: MouseEvent) => {
      const button = (event.target as Element).closest<HTMLElement>("[data-cmd]")
      if (button === null || !root.contains(button)) return
      const cmd = button.dataset.cmd
      if (cmd === "tour") return startTour()
      stopTour()
      if (cmd === "zoomIn") zoomBy(STEP)
      else if (cmd === "zoomOut") zoomBy(1 / STEP)
      else if (cmd === "go") {
        const id = button.dataset.id!
        const next = pathTo(focus).find((n) => n.parent === id)?.id
        flyInto(id, next)
        // The button may be gone once the breadcrumb shortens: keep the keyboard on the map.
        requestAnimationFrame(() => {
          if (!button.isConnected) app.focus({ preventScroll: true })
        })
      }
    }

    // -- wheel --------------------------------------------------------------------
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      stopTour()
      stopFlight()
      const rect = svg.getBoundingClientRect()
      const dy = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaMode === 2 ? event.deltaY * 100 : event.deltaY
      const factor = Math.exp(-dy * (event.ctrlKey ? 0.01 : 0.0015))
      show(limit(zoomAt(cam, factor, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height)))
      target = cam
      // Say the new zoom once the wheel has stopped, not at every notch.
      clearTimeout(idleTimer)
      idleTimer = setTimeout(publish, 180)
    }

    // -- pointer: drag to pan, two fingers to pinch, tap to fly in -------------------
    const pointers = new Map<number, { x: number; y: number }>()
    let press: { x: number; y: number; id: string | null; moved: boolean } | null = null
    let pinchGap = 0

    const pinchState = () => {
      const [a, b] = [...pointers.values()]
      return { gap: Math.hypot(a!.x - b!.x, a!.y - b!.y), mx: (a!.x + b!.x) / 2, my: (a!.y + b!.y) / 2 }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" && event.button !== 0) return
      if ((event.target as Element).closest("[data-zoom-controls]") !== null) return
      stopTour()
      stopFlight()
      try {
        app.setPointerCapture(event.pointerId)
      } catch {
        // A synthetic pointer cannot be captured; the gesture still works.
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pointers.size === 1) {
        press = {
          x: event.clientX,
          y: event.clientY,
          id: (event.target as Element).closest("[data-node]")?.getAttribute("data-node") ?? null,
          moved: false
        }
      } else {
        press = null
        pinchGap = pinchState().gap
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId)
      if (before === undefined) return
      const rect = svg.getBoundingClientRect()
      if (pointers.size >= 2) {
        const old = pinchState()
        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
        const now = pinchState()
        if (pinchGap > 0 && now.gap > 0) {
          const zoomed = zoomAt(cam, now.gap / old.gap, (old.mx - rect.left) / rect.width, (old.my - rect.top) / rect.height)
          const unit = zoomed.w / rect.width
          show(limit({ x: zoomed.x - (now.mx - old.mx) * unit, y: zoomed.y - (now.my - old.my) * unit, w: zoomed.w }))
          target = cam
        }
        return
      }
      pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (press === null) return
      if (!press.moved && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 4) {
        press.moved = true
        app.dataset.dragging = ""
      }
      if (press.moved) {
        const unit = cam.w / rect.width
        show(limit({ x: cam.x - (event.clientX - before.x) * unit, y: cam.y - (event.clientY - before.y) * unit, w: cam.w }))
        target = cam
      }
    }

    const onPointerEnd = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId)) return
      const tap = press !== null && !press.moved && press.id !== null && event.type === "pointerup" ? press.id : null
      const dragged = press?.moved === true || pinchGap > 0
      press = null
      if (pointers.size < 2) pinchGap = 0
      delete app.dataset.dragging
      if (tap !== null) flyInto(tap)
      else if (dragged) publish()
    }

    const resize = new ResizeObserver(() => {
      width = svg.getBoundingClientRect().width || width
      paint()
    })
    resize.observe(svg)
    app.addEventListener("keydown", onKeyDown)
    app.addEventListener("wheel", onWheel, { passive: false })
    app.addEventListener("pointerdown", onPointerDown)
    app.addEventListener("pointermove", onPointerMove)
    app.addEventListener("pointerup", onPointerEnd)
    app.addEventListener("pointercancel", onPointerEnd)
    root.addEventListener("click", onClick)
    show(cam)
    publish()

    return () => {
      resize.disconnect()
      app.removeEventListener("keydown", onKeyDown)
      app.removeEventListener("wheel", onWheel)
      app.removeEventListener("pointerdown", onPointerDown)
      app.removeEventListener("pointermove", onPointerMove)
      app.removeEventListener("pointerup", onPointerEnd)
      app.removeEventListener("pointercancel", onPointerEnd)
      root.removeEventListener("click", onClick)
      anim?.stop()
      clearTimeout(tourTimer)
      clearTimeout(idleTimer)
    }
  },
  { restart: false }
)

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const TITLE = "semantic-zoom-title"
const STATUS = "semantic-zoom-status"

const dotHue = (status: Status) => dataHues[status === "open" ? 0 : status === "done" ? 1 : 2]!

const rightText = (n: MapNode) =>
  n.task!.status === "done" ? "Done" : n.task!.status === "blocked" ? `Blocked, due ${n.task!.due}` : `Due ${n.task!.due}`

export const SemanticZoom = Html.component({
  name: "SemanticZoomBlock",
  model: Schema.Struct({
    /** The box with the selection ring and the side panel. */
    selected: Schema.String,
    /** The box the camera last flew into: the breadcrumb ends here. */
    focus: Schema.String,
    zoom: Schema.String,
    touring: Schema.Boolean
  }),
  message: Message
}).make({
  init: () => ({ selected: "team-0", focus: "root", zoom: "1.0x", touring: false }),
  update: {
    State: ($, { selected, focus, zoom, touring }) => $.evolve({ selected, focus, zoom, touring })
  },
  view: (h, model) => {
    const info = describeNode(model.selected)
    const crumbs = pathTo(model.focus)

    const svgAttrs = (attrs: Record<string, string | number>) =>
      Object.fromEntries(Object.entries(attrs).map(([k, v]) => [k, String(v)])) as never

    const teamEls: ReadonlyArray<any> = teams.map((t) => {
      const hue = dataHues[t.team]!
      const picked = t.id === model.selected
      return h.g.key(t.id).attr("data-node", t.id).children(
        h.rect.attrs(
          svgAttrs({
            x: t.x,
            y: t.y,
            width: t.w,
            height: t.h,
            rx: 10,
            fill: `color-mix(in oklch, ${hue} 16%, var(--card))`,
            stroke: picked ? "var(--foreground)" : `color-mix(in oklch, ${hue} 70%, var(--card))`,
            "stroke-width": picked ? 2.5 : 1.5,
            "vector-effect": "non-scaling-stroke"
          })
        ),
        h.svgText
          .attrs(
            svgAttrs({
              x: t.x + 14,
              y: t.y + 26,
              "font-size": TEAM_FONT,
              "font-weight": 600,
              fill: "var(--foreground)",
              "data-lod": "team",
              "pointer-events": "none"
            })
          )
          .children(t.name),
        h.svgText
          .attrs(
            svgAttrs({
              x: t.x + t.w - 14,
              y: t.y + 26,
              "text-anchor": "end",
              "font-size": 15,
              fill: "var(--muted-foreground)",
              "data-lod": "team",
              "pointer-events": "none"
            })
          )
          .children(`${percent(t)}% done`)
      )
    })

    const projectEls: ReadonlyArray<any> = projects.map((p) => {
      const hue = dataHues[p.team]!
      const picked = p.id === model.selected
      const font = Math.min(10, 0.055 * p.w)
      return h.g.key(p.id).attr("data-node", p.id).children(
        h.rect.attrs(
          svgAttrs({
            x: p.x,
            y: p.y,
            width: p.w,
            height: p.h,
            rx: 6,
            fill: `color-mix(in oklch, ${hue} 10%, var(--card))`,
            stroke: picked ? "var(--foreground)" : `color-mix(in oklch, ${hue} 55%, var(--card))`,
            "stroke-width": picked ? 2 : 1,
            "vector-effect": "non-scaling-stroke"
          })
        ),
        h.svgText
          .attrs(
            svgAttrs({
              x: p.x + 0.06 * p.w,
              y: p.y + 12,
              "dominant-baseline": "middle",
              "font-size": font,
              "font-weight": 600,
              fill: "var(--foreground)",
              "data-lod": "proj",
              "data-u": font,
              "pointer-events": "none"
            })
          )
          .children(p.name),
        h.g.attrs(svgAttrs({ "data-lod": "proj", "data-u": font, "pointer-events": "none" })).children(
          h.rect.attrs(svgAttrs({ x: p.x + 0.06 * p.w, y: p.y + 20, width: 0.88 * p.w, height: 2.5, rx: 1, fill: "var(--muted)" })),
          h.rect.attrs(
            svgAttrs({
              x: p.x + 0.06 * p.w,
              y: p.y + 20,
              width: 0.88 * p.w * (p.stats.done / p.stats.total),
              height: 2.5,
              rx: 1,
              fill: hue
            })
          )
        )
      )
    })

    const taskEls: ReadonlyArray<any> = projects.map((p) =>
      h.g
        .key(`rows-${p.id}`)
        .attrs(svgAttrs({ "data-lod": "tasks", "data-u": p.w }))
        .children(
          ...p.children.map((id) => {
            const t = node(id)
            const picked = id === model.selected
            return h.g.key(id).attr("data-node", id).children(
              h.rect.attrs(
                svgAttrs({
                  x: t.x,
                  y: t.y,
                  width: t.w,
                  height: t.h,
                  rx: 0.25 * t.h,
                  fill: "var(--card)",
                  stroke: picked ? "var(--foreground)" : "none",
                  "stroke-width": 2,
                  "vector-effect": "non-scaling-stroke"
                })
              ),
              h.circle.attrs(
                svgAttrs({ cx: t.x + t.h / 2, cy: t.y + t.h / 2, r: 0.18 * t.h, fill: dotHue(t.task!.status), "pointer-events": "none" })
              ),
              h.svgText
                .attrs(
                  svgAttrs({
                    x: t.x + t.h,
                    y: t.y + t.h / 2,
                    "dominant-baseline": "central",
                    "font-size": 0.42 * t.h,
                    fill: "var(--foreground)",
                    "pointer-events": "none"
                  })
                )
                .children(t.name),
              h.svgText
                .attrs(
                  svgAttrs({
                    x: t.x + t.w - 0.4 * t.h,
                    y: t.y + t.h / 2,
                    "dominant-baseline": "central",
                    "text-anchor": "end",
                    "font-size": 0.36 * t.h,
                    fill: "var(--muted-foreground)",
                    "pointer-events": "none"
                  })
                )
                .children(rightText(t))
            )
          }),
          // Who works on the project, under its rows.
          ...p.stats.people.map((who, i) =>
            h.g.key(`who-${p.id}-${who}`).attrs(svgAttrs({ "pointer-events": "none" })).children(
              h.circle.attrs(
                svgAttrs({ cx: p.x + 0.06 * p.w + 5 + i * 11.5, cy: p.y + 92, r: 5, fill: `color-mix(in oklch, ${dataHues[p.team]!} 45%, var(--card))` })
              ),
              h.svgText
                .attrs(
                  svgAttrs({
                    x: p.x + 0.06 * p.w + 5 + i * 11.5,
                    y: p.y + 92,
                    "text-anchor": "middle",
                    "dominant-baseline": "central",
                    "font-size": 4,
                    fill: "var(--foreground)"
                  })
                )
                .children(who)
            )
          )
        )
    )

    const crumbEls: Array<any> = []
    crumbs.forEach((n, i) => {
      const last = i === crumbs.length - 1
      if (i > 0) {
        crumbEls.push(
          h.span.key(`sep-${n.id}`).attr("aria-hidden", "true").class("text-muted-foreground").children(
            Icon(h, ChevronRight, { className: "size-3.5" })
          )
        )
      }
      crumbEls.push(
        Button(h, { variant: "ghost", className: cn("h-7 px-2 text-sm font-medium", last && "text-foreground!") })
          .key(`crumb-${n.id}`)
          .attr("data-cmd", "go")
          .attr("data-id", n.id)
          .attr("aria-current", last ? "location" : undefined)
          .children(n.name)
      )
    })

    const outline = (id: string): any => {
      const n = node(id)
      const label = n.kind === "team" ? `${n.name}, ${percent(n)}% done` : n.kind === "task" ? `${n.name}, ${n.task!.status}` : n.name
      return h.li.key(id).children(
        label,
        n.children.length > 0 ? h.ul.children(n.children.map(outline)) : undefined
      )
    }

    const stat = (label: string, value: string | number) =>
      h.div.key(label).class("flex flex-col gap-0.5 @3xl:flex-row @3xl:items-baseline @3xl:justify-between").children(
        h.dt.class("text-sm text-muted-foreground").children(label),
        h.dd.class("text-sm font-semibold tabular-nums").children(String(value))
      )

    return Shell(h, { labelledBy: TITLE })
      .onMount(Camera({}))
      .children(
        h.header.class("flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-5 pt-5").children(
          h.div.children(
            h.h2.attr("id", TITLE).class("text-base font-semibold").children("Fernhill at every scale"),
            h.p.class("text-sm text-muted-foreground").children("5 teams, 17 projects and 83 tasks on one map.")
          ),
          Button(h, { variant: "outline", size: "sm", className: "gap-2 text-sm! font-semibold!" })
            .attr("data-cmd", model.touring ? "stop" : "tour")
            .children(
              model.touring
                ? Glyph(h, { viewBox: "0 0 24 24", paths: [{ d: "M6 6h12v12H6z" }], size: 14, strokeWidth: "2" })
                : Glyph(h, { viewBox: "0 0 24 24", paths: [{ d: "M6 3l14 9-14 9z" }], size: 14, strokeWidth: "2" }),
              model.touring ? "Stop tour" : "Take the tour"
            )
        ),
        h.nav.attr("aria-label", "Map level").class("flex flex-wrap items-center gap-0.5 px-4 pt-3").children(...crumbEls),
        h.div.class("grid gap-5 px-5 py-3 @3xl:grid-cols-[1fr_15rem]").children(
          h.div.class("flex min-w-0 flex-col gap-3").children(
            h.div
              .attr("data-map", "")
              .attr("role", "application")
              .attr("aria-roledescription", "zoomable map")
              .attr(
                "aria-label",
                "Work map. Arrows move between boxes, Enter zooms in, Escape zooms out, plus and minus zoom, Home fits the company."
              )
              .attr("tabindex", "0")
              .class(
                "relative cursor-grab touch-none overflow-hidden rounded-xl outline-none select-none focus-visible:ring-2 focus-visible:ring-ring data-[dragging]:cursor-grabbing"
              )
              .children(
                h.svg
                  .attrs(svgAttrs({ viewBox: `0 0 ${WORLD_W} ${WORLD_H}`, "aria-hidden": "true" }))
                  .class("block h-auto w-full select-none")
                  .children(
                    h.rect.attrs(
                      svgAttrs({ x: 0, y: 0, width: WORLD_W, height: WORLD_H, rx: 14, fill: "var(--muted)", "fill-opacity": 0.5 })
                    ),
                    ...teamEls,
                    ...projectEls,
                    ...taskEls
                  ),
                h.div
                  .attr("data-zoom-controls", "")
                  .class("absolute right-2 bottom-2 flex items-center gap-1 rounded-full border border-border bg-popover p-0.5 shadow-sm")
                  .children(
                    Button(h, { variant: "ghost", size: "icon-sm", className: "size-7! rounded-full!" })
                      .attr("data-cmd", "zoomOut")
                      .attr("aria-label", "Zoom out")
                      .children(Icon(h, Minus, { className: "size-4" })),
                    h.span.attr("data-zoom-label", "").attr("aria-hidden", "true").class("min-w-10 text-center text-xs tabular-nums"),
                    h.span.attr("aria-live", "polite").class("sr-only").children(`Zoom ${model.zoom}`),
                    Button(h, { variant: "ghost", size: "icon-sm", className: "size-7! rounded-full!" })
                      .attr("data-cmd", "zoomIn")
                      .attr("aria-label", "Zoom in")
                      .children(Icon(h, Plus, { className: "size-4" }))
                  )
              ),
            h.p.attr("id", STATUS).attr("role", "status").class("text-sm text-muted-foreground").children(info.status)
          ),
          h.div.class("flex flex-col gap-4").children(
            h.div.children(
              h.h3.class("text-base font-semibold").children(info.name),
              h.p.class("text-xs text-muted-foreground").children(info.level)
            ),
            h.dl.class("grid grid-cols-3 gap-2 @3xl:grid-cols-1").children(
              stat("Open tasks", info.open),
              stat("Blocked", info.blocked),
              stat("Next due", info.nextDue)
            ),
            h.div.class("flex flex-col gap-1.5").children(
              h.div.class("flex items-baseline justify-between text-sm text-muted-foreground").children(
                h.span.children("Progress"),
                h.span.children(info.progress)
              ),
              h.div
                .attr("role", "progressbar")
                .attr("aria-label", "Progress")
                .attr("aria-valuemin", "0")
                .attr("aria-valuemax", "100")
                .attr("aria-valuenow", String(info.percent))
                .class("h-1.5 overflow-hidden rounded-full bg-muted")
                .children(
                  h.div
                    .class("h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none")
                    .style({ width: `${info.percent}%`, backgroundColor: dataHues[0]! })
                )
            ),
            h.div.class("flex flex-col gap-2").children(
              h.span.class("text-sm text-muted-foreground").children("People"),
              h.ul.class("flex flex-wrap gap-1").children(
                info.people.map((p) =>
                  h.li
                    .key(p.initials)
                    .class("flex size-7 items-center justify-center rounded-full bg-muted text-xs font-medium")
                    .children(h.span.attr("aria-hidden", "true").children(p.initials), h.span.class("sr-only").children(p.name))
                )
              )
            )
          )
        ),
        h.div.class("sr-only").children(h.p.children("Outline of the map"), h.ul.children(node("root").children.map(outline)))
      )
  }
})
