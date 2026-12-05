// Pivot table builder: put fields in rows, columns, filters and values, and
// read the totals the table works out. A field moves by dragging its chip into
// a box (or to the field list to take it out) or, without a pointer, from the
// menu on its chip: move to another box, earlier or later, or remove.
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from "@/components/ui/dropdown-menu"
import { Switch } from "@/components/ui/switch"
import { ChevronDown, GripVertical, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { DownloadText } from "./_auth-ui"
import { clamp, DownloadIcon, fmt, hue, Panel, PanelHeader, rng, ShuffleIcon, Trash2Icon } from "./_charts-kit"

// -----------------------------------------------------------------------------
// Data: 5,398 bookings from August to October, split by clinic, visit type,
// month and channel
// -----------------------------------------------------------------------------

type FieldId = "clinic" | "visit" | "channel" | "month" | "bookings" | "revenue"
type DimId = "clinic" | "visit" | "channel" | "month"
type ZoneId = "filters" | "columns" | "rows" | "values"

interface FieldInfo {
  readonly label: string
  readonly kind: "dimension" | "measure"
}

const fieldInfo: { readonly [F in FieldId]: FieldInfo } = {
  clinic: { label: "Clinic", kind: "dimension" },
  visit: { label: "Visit type", kind: "dimension" },
  channel: { label: "Channel", kind: "dimension" },
  month: { label: "Month", kind: "dimension" },
  bookings: { label: "Bookings", kind: "measure" },
  revenue: { label: "Revenue", kind: "measure" }
}
const dimensions: ReadonlyArray<DimId> = ["clinic", "visit", "channel", "month"]
const measures: ReadonlyArray<FieldId> = ["bookings", "revenue"]
const zoneIds: ReadonlyArray<ZoneId> = ["filters", "columns", "rows", "values"]
const zoneTitle: { readonly [Z in ZoneId]: string } = { filters: "Filters", columns: "Columns", rows: "Rows", values: "Values" }

const dimValues: { readonly [D in DimId]: ReadonlyArray<string> } = {
  clinic: ["Harbour Street", "Mill Lane", "Northgate", "Orchard Road", "The Quay"],
  visit: ["First visit", "Follow-up", "Treatment"],
  channel: ["Booking page", "Phone", "Front desk"],
  month: ["Aug", "Sep", "Oct"]
}

/** Bookings per clinic and visit type for August, September and October. */
const table: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[125, 152, 167], [235, 226, 266], [92, 109, 117]],
  [[97, 122, 149], [190, 200, 248], [71, 85, 98]],
  [[89, 111, 123], [168, 174, 182], [63, 79, 82]],
  [[77, 84, 92], [123, 137, 173], [57, 63, 70]],
  [[64, 66, 74], [113, 103, 138], [42, 49, 53]]
]

interface Booking {
  readonly clinic: string
  readonly visit: string
  readonly channel: string
  readonly month: string
  readonly bookings: number
  readonly revenue: number
}

const price = [88, 61, 134]
const clinicFactor = [1.04, 0.98, 1, 0.95, 1.08]

const records: ReadonlyArray<Booking> = (() => {
  const out: Array<Booking> = []
  const next = rng(5398)
  table.forEach((visits, c) =>
    visits.forEach((months, v) =>
      months.forEach((n, m) => {
        const booking = Math.round(n * (0.5 + next() * 0.12))
        const phone = Math.round((n - booking) * (0.55 + next() * 0.16))
        const split = [booking, phone, n - booking - phone]
        const unit = price[v]! * clinicFactor[c]! * (0.96 + next() * 0.08)
        split.forEach((count, k) =>
          out.push({
            clinic: dimValues.clinic[c]!,
            visit: dimValues.visit[v]!,
            channel: dimValues.channel[k]!,
            month: dimValues.month[m]!,
            bookings: count,
            revenue: Math.round(count * unit)
          })
        )
      })
    )
  )
  return out
})()

const money = (n: number) => `$${fmt(n)}`
const formatMeasure = (measure: FieldId, n: number) => (measure === "revenue" ? money(n) : fmt(n))

// -----------------------------------------------------------------------------
// Layout: which field is in which box
// -----------------------------------------------------------------------------

interface Zones {
  readonly filters: ReadonlyArray<FieldId>
  readonly columns: ReadonlyArray<FieldId>
  readonly rows: ReadonlyArray<FieldId>
  readonly values: ReadonlyArray<FieldId>
}

const defaultZones: Zones = { filters: ["channel"], columns: ["month"], rows: ["clinic", "visit"], values: ["bookings"] }
const emptyZones: Zones = { filters: [], columns: [], rows: [], values: [] }

const whereOf = (zones: Zones, field: FieldId): ZoneId | undefined => zoneIds.find((z) => zones[z].includes(field))

const allowed = (field: FieldId, zone: ZoneId) => (fieldInfo[field].kind === "measure" ? zone === "values" : zone !== "values")

const place = (zones: Zones, field: FieldId, zone: ZoneId | "", index: number): Zones => {
  const without = Object.fromEntries(zoneIds.map((z) => [z, zones[z].filter((f) => f !== field)])) as unknown as Zones
  if (zone === "" || !allowed(field, zone)) return without
  const list = [...without[zone]]
  list.splice(clamp(index, 0, list.length), 0, field)
  return { ...without, [zone]: list }
}

const nudge = (zones: Zones, field: FieldId, delta: number): Zones => {
  const zone = whereOf(zones, field)
  if (zone === undefined) return zones
  const at = zones[zone].indexOf(field)
  const to = clamp(at + delta, 0, zones[zone].length - 1)
  return to === at ? zones : place(zones, field, zone, to)
}

const hiddenKey = (dim: DimId, value: string) => `${dim}:${value}`

// -----------------------------------------------------------------------------
// Working out the table
// -----------------------------------------------------------------------------

interface RowNode {
  readonly key: string
  readonly label: string
  readonly depth: number
  readonly leaf: boolean
  readonly path: ReadonlyArray<string>
  readonly children: ReadonlyArray<RowNode>
}

const buildRows = (dims: ReadonlyArray<DimId>): ReadonlyArray<RowNode> => {
  const level = (depth: number, path: ReadonlyArray<string>): ReadonlyArray<RowNode> =>
    dimValues[dims[depth]!].map((value) => {
      const p = [...path, value]
      const leaf = depth === dims.length - 1
      return { key: p.join("/"), label: value, depth, leaf, path: p, children: leaf ? [] : level(depth + 1, p) }
    })
  return dims.length === 0 ? [] : level(0, [])
}

const columnLeaves = (dims: ReadonlyArray<DimId>): ReadonlyArray<ReadonlyArray<string>> =>
  dims.reduce<ReadonlyArray<ReadonlyArray<string>>>((paths, dim) => paths.flatMap((p) => dimValues[dim].map((v) => [...p, v])), [[]])

interface Query {
  readonly rowDims: ReadonlyArray<DimId>
  readonly colDims: ReadonlyArray<DimId>
  readonly filterDims: ReadonlyArray<DimId>
  readonly hidden: ReadonlySet<string>
}

const sum = (q: Query, measure: FieldId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) => {
  let total = 0
  for (const r of records) {
    let ok = true
    for (let i = 0; ok && i < rowPath.length; i++) ok = r[q.rowDims[i]!] === rowPath[i]
    for (let i = 0; ok && i < colPath.length; i++) ok = r[q.colDims[i]!] === colPath[i]
    for (const d of q.filterDims) if (ok && q.hidden.has(hiddenKey(d, r[d]))) ok = false
    if (ok) total += r[measure as "bookings" | "revenue"]
  }
  return total
}

const flatten = (nodes: ReadonlyArray<RowNode>, folded: ReadonlySet<string>): ReadonlyArray<RowNode> =>
  nodes.flatMap((n) => [n, ...(n.leaf || folded.has(n.key) ? [] : flatten(n.children, folded))])

const flattenAll = (nodes: ReadonlyArray<RowNode>): ReadonlyArray<RowNode> => nodes.flatMap((n) => [n, ...flattenAll(n.children)])

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s)

// -----------------------------------------------------------------------------
// Dragging a chip
// -----------------------------------------------------------------------------

const Message = UiSchema.TaggedEnum({
  DragMoved: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  Dropped: { field: Schema.String, zone: Schema.String, index: Schema.Number },
  DragEnded: {},
  Placed: { field: Schema.String, zone: Schema.String },
  Nudged: { field: Schema.String, delta: Schema.Number },
  Removed: { field: Schema.String },
  Swapped: {},
  Cleared: {},
  Restored: {},
  Downloaded: {},
  Shaded: { on: Schema.Boolean },
  Filtered: { dim: Schema.String, value: Schema.String, on: Schema.Boolean },
  Folded: { key: Schema.String }
})

/**
 * Drag a chip by pointer: past a few pixels a copy follows the pointer, the
 * box under it lights up with a mark where the chip would land, and letting go
 * drops it there. Dropping on the field list takes the field out; Escape
 * cancels. Attach it to the element holding every chip and box.
 */
const PivotDrag = behavior<{ on: typeof Schema.String }, typeof Message.Type>(
  "PivotBuilderDrag",
  { on: Schema.String },
  ({ node, send }) => {
    let field = ""
    let chip: HTMLElement | null = null
    let startX = 0
    let startY = 0
    let offsetX = 0
    let offsetY = 0
    let dragging = false
    let ghost: HTMLElement | null = null
    let lastKey = ""
    let target: { zone: string; index: number } = { zone: "", index: 0 }

    const aim = (e: PointerEvent) => {
      const zoneEl = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-zone]") ?? null
      if (zoneEl === null || !node.contains(zoneEl)) return { zone: "", index: 0 }
      const zone = zoneEl.dataset.zone ?? ""
      if (zone === "pool") return { zone, index: 0 }
      const chips = [...zoneEl.querySelectorAll<HTMLElement>("[data-field]")].filter((c) => c.dataset.field !== field)
      let index = 0
      for (const c of chips) {
        const r = c.getBoundingClientRect()
        if (e.clientY > r.bottom || (e.clientY >= r.top && e.clientX > r.left + r.width / 2)) index++
      }
      return { zone, index }
    }

    const report = () => {
      const key = `${field}|${target.zone}|${target.index}`
      if (key === lastKey) return
      lastKey = key
      send(Message.DragMoved({ field, zone: target.zone, index: target.index }))
    }

    const finish = () => {
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", up)
      window.removeEventListener("pointercancel", cancel)
      window.removeEventListener("keydown", key, true)
      ghost?.remove()
      ghost = null
      dragging = false
      field = ""
      chip = null
      lastKey = ""
    }

    const move = (e: PointerEvent) => {
      if (!dragging) {
        if (Math.hypot(e.clientX - startX, e.clientY - startY) < 5 || chip === null) return
        dragging = true
        const box = chip.getBoundingClientRect()
        offsetX = startX - box.left
        offsetY = startY - box.top
        ghost = chip.cloneNode(true) as HTMLElement
        ghost.removeAttribute("data-field")
        ghost.setAttribute("aria-hidden", "true")
        ghost.setAttribute("data-pivot-ghost", "")
        Object.assign(ghost.style, {
          position: "fixed",
          left: "0",
          top: "0",
          width: `${box.width}px`,
          zIndex: "80",
          pointerEvents: "none",
          opacity: "0.95",
          boxShadow: "0 0.5rem 1.5rem -0.25rem rgb(0 0 0 / 0.5)"
        })
        document.body.append(ghost)
      }
      if (ghost !== null) ghost.style.transform = `translate(${e.clientX - offsetX}px, ${e.clientY - offsetY}px)`
      target = aim(e)
      report()
    }

    const up = (e: PointerEvent) => {
      const wasDragging = dragging
      const dropped = wasDragging ? aim(e) : target
      const f = field
      finish()
      if (!wasDragging) return
      if (dropped.zone === "") send(Message.DragEnded())
      else send(Message.Dropped({ field: f, zone: dropped.zone, index: dropped.index }))
    }

    const cancel = () => {
      const was = dragging
      finish()
      if (was) send(Message.DragEnded())
    }

    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      e.preventDefault()
      e.stopPropagation()
      cancel()
    }

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !(e.target instanceof Element)) return
      if (e.target.closest("button") !== null) return
      const el = e.target.closest<HTMLElement>("[data-field]")
      if (el === null || !node.contains(el)) return
      field = el.dataset.field ?? ""
      chip = el
      startX = e.clientX
      startY = e.clientY
      dragging = false
      target = { zone: "", index: 0 }
      window.addEventListener("pointermove", move)
      window.addEventListener("pointerup", up)
      window.addEventListener("pointercancel", cancel)
      window.addEventListener("keydown", key, true)
    }

    node.addEventListener("pointerdown", down)
    return () => {
      node.removeEventListener("pointerdown", down)
      finish()
    }
  },
  { restart: false }
)

/** Puts focus on the first button inside its element when it appears or `seq` changes (0 does nothing). */
const FocusChild = behavior<{ seq: typeof Schema.Number }>("PivotBuilderFocusChild", { seq: Schema.Number }, ({ node, args }) => {
  if (args.seq > 0) node.querySelector<HTMLElement>("button")?.focus({ preventScroll: true })
})

// -----------------------------------------------------------------------------
// The block
// -----------------------------------------------------------------------------

const ZoneSchema = Schema.Struct({
  filters: Schema.Array(Schema.String),
  columns: Schema.Array(Schema.String),
  rows: Schema.Array(Schema.String),
  values: Schema.Array(Schema.String)
})

const BLUE = "oklch(0.62 0.12 250)"

export const PivotBuilder = Html.component({
  name: "PivotBuilder",
  model: Schema.Struct({
    zones: ZoneSchema,
    /** Filter values switched off, as `dim:value`. */
    hidden: Schema.Array(Schema.String),
    /** Row groups folded away, by their path. */
    folded: Schema.Array(Schema.String),
    shade: Schema.Boolean,
    downloads: Schema.Number,
    dragField: Schema.String,
    dragZone: Schema.String,
    dragIndex: Schema.Number,
    /** The field a move last touched, and a count that carries focus to it. */
    focusField: Schema.String,
    focusSeq: Schema.Number,
    note: Schema.String
  }),
  message: Message
}).make({
  init: () => ({
    zones: defaultZones,
    hidden: [],
    folded: [],
    shade: true,
    downloads: 0,
    dragField: "",
    dragZone: "",
    dragIndex: 0,
    focusField: "",
    focusSeq: 0,
    note: ""
  }),
  update: {
    DragMoved: ($, { field, zone, index }) => $.evolve({ dragField: field, dragZone: zone, dragIndex: index }),
    DragEnded: ($) => $.evolve({ dragField: "", dragZone: "", dragIndex: 0 }),
    Dropped: ($, { field, zone, index }) => {
      const f = field as FieldId
      const z = zone === "pool" ? "" : (zone as ZoneId)
      const ok = z === "" || allowed(f, z)
      const zones = ok ? place($.model.zones as Zones, f, z, index) : ($.model.zones as Zones)
      const where = z === "" ? "removed" : `moved to ${zoneTitle[z].toLowerCase()}`
      return $.evolve({
        zones,
        dragField: "",
        dragZone: "",
        dragIndex: 0,
        note: ok ? `${fieldInfo[f].label} ${where}.` : `${fieldInfo[f].label} cannot go in ${zoneTitle[z as ZoneId].toLowerCase()}.`
      })
    },
    Placed: ($, { field, zone }) => {
      const f = field as FieldId
      const z = zone as ZoneId
      return $.evolve({
        zones: place($.model.zones as Zones, f, z, Number.MAX_SAFE_INTEGER),
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: `${fieldInfo[f].label} moved to ${zoneTitle[z].toLowerCase()}.`
      })
    },
    Nudged: ($, { field, delta }) => {
      const f = field as FieldId
      const zones = nudge($.model.zones as Zones, f, delta)
      const zone = whereOf(zones, f)
      return $.evolve({
        zones,
        focusField: f,
        focusSeq: $.model.focusSeq + 1,
        note: zone === undefined ? "" : `${fieldInfo[f].label} is now ${zones[zone].indexOf(f) + 1} of ${zones[zone].length} in ${zoneTitle[zone].toLowerCase()}.`
      })
    },
    Removed: ($, { field }) =>
      $.evolve({ zones: place($.model.zones as Zones, field as FieldId, "", 0), focusField: field, focusSeq: $.model.focusSeq + 1, note: `${fieldInfo[field as FieldId].label} removed.` }),
    Swapped: ($) => {
      const z = $.model.zones as Zones
      return $.evolve({ zones: { ...z, rows: z.columns, columns: z.rows }, folded: [], note: "Rows and columns swapped." })
    },
    Cleared: ($) => $.evolve({ zones: emptyZones, folded: [], note: "Table cleared." }),
    Restored: ($) => $.evolve({ zones: defaultZones, hidden: [], folded: [], note: "Table restored." }),
    Downloaded: ($) => $.evolve({ downloads: $.model.downloads + 1, note: "Downloaded bookings-pivot.csv." }),
    Shaded: ($, { on }) => $.evolve({ shade: on }),
    Filtered: ($, { dim, value, on }) => {
      const key = hiddenKey(dim as DimId, value)
      const rest = $.model.hidden.filter((k) => k !== key)
      return $.evolve({ hidden: on ? rest : [...rest, key] })
    },
    Folded: ($, { key }) => $.evolve({ folded: $.model.folded.includes(key) ? $.model.folded.filter((k) => k !== key) : [...$.model.folded, key] })
  },
  view: (h, model) => {
    const zones = model.zones as Zones
    const hidden = new Set(model.hidden)
    const folded = new Set(model.folded)
    const rowDims = zones.rows as ReadonlyArray<DimId>
    const colDims = zones.columns as ReadonlyArray<DimId>
    const filterDims = zones.filters as ReadonlyArray<DimId>
    const values = zones.values
    const query: Query = { rowDims, colDims, filterDims, hidden }

    const selectedOf = (dim: DimId) => dimValues[dim].filter((v) => !hidden.has(hiddenKey(dim, v)))

    // ---- Chips -----------------------------------------------------------

    const menuFor = (field: FieldId): ReadonlyArray<any> => {
      const where = whereOf(zones, field)
      const info = fieldInfo[field]
      const nodes: Array<any> = []
      if (info.kind === "dimension" && where === "filters") {
        nodes.push(
          DropdownMenuLabel({}, `Show ${info.label.toLowerCase()}`),
          ...dimValues[field as DimId].map((v) =>
            DropdownMenuCheckboxItem(
              {
                value: `filter-${v}`,
                label: v,
                checked: !hidden.has(hiddenKey(field as DimId, v)),
                onCheckedChange: (on: boolean) => Message.Filtered({ dim: field, value: v, on })
              },
              v
            )
          ),
          DropdownMenuSeparator()
        )
      }
      if (info.kind === "dimension") {
        const targets = (["filters", "columns", "rows"] as const).filter((z) => z !== where)
        for (const z of where === undefined ? (["filters", "columns", "rows"] as const) : targets) {
          nodes.push(DropdownMenuItem({ value: `to-${z}`, onSelect: () => Message.Placed({ field, zone: z }) }, where === undefined ? `Add to ${z}` : `Move to ${z}`))
        }
      } else if (where === undefined) {
        nodes.push(DropdownMenuItem({ value: "to-values", onSelect: () => Message.Placed({ field, zone: "values" }) }, "Add to values"))
      }
      if (where !== undefined) {
        const list = zones[where]
        const at = list.indexOf(field)
        if (info.kind === "dimension") nodes.push(DropdownMenuSeparator())
        nodes.push(
          DropdownMenuItem({ value: "earlier", disabled: at === 0, onSelect: () => Message.Nudged({ field, delta: -1 }) }, "Move earlier"),
          DropdownMenuItem({ value: "later", disabled: at === list.length - 1, onSelect: () => Message.Nudged({ field, delta: 1 }) }, "Move later"),
          DropdownMenuSeparator(),
          DropdownMenuItem({ value: "remove", onSelect: () => Message.Removed({ field }) }, "Remove")
        )
      }
      return nodes
    }

    const chip = (where: "pool" | ZoneId, field: FieldId) => {
      const info = fieldInfo[field]
      const placedIn = whereOf(zones, field)
      const primary = where === "pool" ? placedIn === undefined : true
      const dragging = model.dragField === field
      const suffix =
        where === "pool"
          ? placedIn === undefined
            ? ""
            : placedIn
          : where === "filters"
            ? `${selectedOf(field as DimId).length} of ${dimValues[field as DimId].length}`
            : ""
      const menuLabel = placedIn === undefined ? `${info.label}: place it` : `${info.label}, ${placedIn}: move or remove`
      return h.div
        .key(`chip-${where}-${field}`)
        .attr("data-field", field)
        .attr("data-where", where)
        .attr("class", cn("flex h-[37px] touch-none select-none items-center gap-2 rounded-lg border border-border bg-card/60 pl-2.5 pr-1 text-sm", dragging ? "opacity-40" : "", "cursor-grab"))
        .onMount(FocusChild({ seq: primary && model.focusField === field ? model.focusSeq : 0 }) as never)
        .children(
          Icon(h, GripVertical, { className: "size-3.5 shrink-0 text-muted-foreground" }),
          h.span.key("name").attr("class", "font-medium text-foreground").children(info.label),
          suffix === "" ? "" : h.span.key("suffix").attr("class", "text-muted-foreground").children(suffix),
          DropdownMenu(h, {
            key: `pivot-menu-${where}-${field}`,
            trigger: Button(h, { variant: "ghost", className: "size-7 shrink-0 p-0" })
              .attr("type", "button")
              .attr("aria-label", menuLabel)
              .children(Icon(h, ChevronDown, { className: "size-4" })),
            align: "start",
            className: "w-48",
            nodes: menuFor(field)
          } as any)
        )
    }

    const zoneBox = (zone: ZoneId) => {
      const list = zones[zone]
      const over = model.dragField !== "" && model.dragZone === zone
      const accepts = model.dragField !== "" && allowed(model.dragField as FieldId, zone)
      const lit = over && accepts
      const dragged = model.dragField as FieldId
      const rendered = list.filter((f) => f !== dragged)
      const marker = h.span.key("drop-mark").attr("aria-hidden", "true").attr("class", "h-[37px] w-0.5 shrink-0 rounded-full bg-primary")
      const cells: Array<unknown> = rendered.map((f) => chip(zone, f as FieldId))
      if (lit) cells.splice(clamp(model.dragIndex, 0, cells.length), 0, marker)
      // The dragged chip stays in place (dimmed) while it is inside its own box.
      const children: Array<any> = over && !accepts ? list.map((f) => chip(zone, f as FieldId)) : lit ? [...cells] : list.map((f) => chip(zone, f as FieldId))
      return h.div
        .key(`zone-${zone}`)
        .attr("data-zone", zone)
        .attr("role", "group")
        .attr("aria-label", `${zoneTitle[zone]}: ${list.length === 0 ? "empty" : list.map((f) => fieldInfo[f as FieldId].label).join(", ")}`)
        .attr("class", cn("min-h-24 rounded-xl border p-3 motion-safe:transition-colors", lit ? "border-primary/60 bg-primary/5" : "border-border"))
        .children(
          h.h3.key("title").attr("class", "text-sm font-medium leading-5 text-foreground").children(zoneTitle[zone]),
          h.div
            .key("chips")
            .attr("class", "mt-2 flex min-h-[37px] flex-wrap items-center gap-2")
            .children(
              ...(children.length === 0 && !lit
                ? [h.span.key("empty").attr("class", "text-sm text-muted-foreground").children("Drop a field here")]
                : children)
            )
        )
    }

    // ---- The table -------------------------------------------------------

    const rowTree = buildRows(rowDims)
    const visibleRows = flatten(rowTree, folded)
    const leaves = columnLeaves(colDims)
    const hasColumns = colDims.length > 0
    const measureCount = values.length
    const headerLevels = Math.max(colDims.length, 1)

    const cell = (m: FieldId, rowPath: ReadonlyArray<string>, colPath: ReadonlyArray<string>) => sum(query, m, rowPath, colPath)

    // The strongest cell for each figure, to shade against.
    const peak: Record<string, number> = {}
    if (model.shade && hasColumns) {
      for (const m of values) {
        let best = 0
        for (const node of flattenAll(rowTree)) if (node.leaf) for (const col of leaves) best = Math.max(best, cell(m as FieldId, node.path, col))
        peak[m] = best
      }
    }
    const shadeStyle = (m: FieldId, n: number): Record<string, string> => {
      const top = peak[m]
      if (top === undefined || top <= 0) return {}
      const t = n / top
      return { background: `color-mix(in oklch, ${BLUE} ${Math.round(8 + 34 * t * t)}%, transparent)` }
    }

    const grand = values.map((m) => cell(m as FieldId, [], []))
    const summaryParts = values.map((m, i) => (m === "revenue" ? `${money(grand[i]!)} in revenue` : `${fmt(grand[i]!)} bookings`))
    const summary = values.length === 0 ? "Add a figure to Values to see totals." : `${summaryParts.join(" and ")} in total.`

    const rowHeading = rowDims.length === 0 ? "All records" : rowDims.map((d, i) => (i === 0 ? fieldInfo[d].label : `then ${fieldInfo[d].label}`)).join(", ").replace(", then", ", then")
    const rowHeadingText = rowDims.length === 0 ? rowHeading : rowDims.map((d) => fieldInfo[d].label).join(", then ")

    const caption =
      values.length === 0
        ? "Empty pivot table."
        : `${values.map((m) => fieldInfo[m as FieldId].label).join(" and ")}${rowDims.length === 0 ? "" : ` by ${rowDims.map((d) => fieldInfo[d].label.toLowerCase()).join(", then ")}`}${
            colDims.length === 0 ? "" : `, with a column for each ${colDims.map((d) => fieldInfo[d].label.toLowerCase()).join(" and ")}`
          }. Grand total: ${summaryParts.join(" and ")}.`

    const numberCell = (key: string, text: string, strong: boolean, style: Record<string, string> = {}) =>
      h.td.key(key).attr("class", cn("px-2 text-right tabular-nums", strong ? "font-medium" : "")).style(style).children(text)

    const dataCells = (rowPath: ReadonlyArray<string>, strong: boolean, shaded: boolean) => [
      ...leaves.flatMap((col) =>
        values.map((m) => {
          const n = cell(m as FieldId, rowPath, col)
          return numberCell(`v-${col.join("/")}-${m}`, formatMeasure(m as FieldId, n), strong, shaded ? shadeStyle(m as FieldId, n) : {})
        })
      ),
      ...values.map((m) => numberCell(`t-${m}`, formatMeasure(m as FieldId, cell(m as FieldId, rowPath, [])), strong))
    ]
    // With no columns the leaves hold one empty path, which is the same as the total; show only the total then.
    const bodyCells = (rowPath: ReadonlyArray<string>, strong: boolean, shaded: boolean) =>
      hasColumns ? dataCells(rowPath, strong, shaded) : values.map((m) => numberCell(`t-${m}`, formatMeasure(m as FieldId, cell(m as FieldId, rowPath, [])), strong))

    const bodyRows = visibleRows.map((node) => {
      if (node.leaf) {
        return h.tr
          .key(`row-${node.key}`)
          .attr("class", "h-10 border-b border-border")
          .children(h.th.key("label").attr("scope", "row").attr("class", cn("py-0 text-left text-sm font-normal text-foreground", node.depth === 0 ? "pl-2" : "pl-6")).children(node.label), ...bodyCells(node.path, false, true))
      }
      const isFolded = folded.has(node.key)
      return h.tr
        .key(`row-${node.key}`)
        .attr("class", "h-10 border-b border-border")
        .children(
          h.th
            .key("label")
            .attr("scope", "row")
            .attr("class", cn("py-0 text-left text-sm font-normal", node.depth === 0 ? "pl-[18px]" : "pl-[34px]"))
            .children(
              h.div
                .attr("class", "flex items-center gap-3.5")
                .children(
                  h.button
                    .attr("type", "button")
                    .attr("aria-label", `${isFolded ? "Unfold" : "Fold"} ${node.label}`)
                    .attr("aria-expanded", isFolded ? "false" : "true")
                    .attr("class", "-m-1 flex size-6 items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring")
                    .on("click", Message.Folded({ key: node.key }))
                    .children(Icon(h, ChevronDown, { className: cn("size-4 motion-safe:transition-transform", isFolded ? "-rotate-90" : "") })),
                  h.span.attr("class", "font-medium text-foreground").children(node.label, h.span.attr("class", "ml-1 font-normal text-muted-foreground").children("subtotal"))
                )
            ),
          ...bodyCells(node.path, true, false)
        )
    })

    const groupHeaders = (level: number) => {
      const cells: Array<any> = []
      const seen = new Set<string>()
      for (const col of leaves) {
        const prefix = col.slice(0, level + 1).join("/")
        if (seen.has(prefix)) continue
        seen.add(prefix)
        const span = leaves.filter((c) => c.slice(0, level + 1).join("/") === prefix).length * measureCount
        cells.push(
          h.th.key(`g-${prefix}`).attr("colspan", String(span)).attr("scope", "colgroup").attr("class", "h-10 border-b border-l border-border px-2 text-right text-sm font-medium text-foreground").children(col[level]!)
        )
      }
      return cells
    }

    const head = h.thead.children(
      h.tr.key("h0").children(
        h.th
          .key("corner")
          .attr("rowspan", String(headerLevels + 1))
          .attr("class", "pb-2.5 pl-2 text-left align-bottom text-sm font-normal text-muted-foreground")
          .children(rowHeadingText),
        ...(hasColumns ? groupHeaders(0) : []),
        h.th
          .key("total")
          .attr("colspan", String(measureCount))
          .attr("rowspan", String(headerLevels))
          .attr("scope", "colgroup")
          .attr("class", "h-10 border-b border-l border-border px-2 text-right text-sm font-medium text-foreground")
          .children("Total")
      ),
      ...Array.from({ length: Math.max(colDims.length - 1, 0) }, (_, l) => h.tr.key(`h${l + 1}`).children(...groupHeaders(l + 1))),
      h.tr
        .key("measures")
        .children(
          ...[...(hasColumns ? leaves : []), [] as ReadonlyArray<string>].flatMap((col, ci) =>
            values.map((m) => h.th.key(`m-${ci}-${m}`).attr("scope", "col").attr("class", "h-10 border-b border-border px-2 text-right text-sm font-normal text-muted-foreground").children(fieldInfo[m as FieldId].label))
          )
        )
    )

    const grandRow = h.tr
      .key("grand")
      .attr("class", "h-10")
      .children(h.th.key("label").attr("scope", "row").attr("class", "pl-2 text-left text-sm font-medium text-foreground").children("Grand total"), ...bodyCells([], true, false))

    const emptyTable = h.div
      .key("empty-table")
      .attr("class", "flex flex-col items-center gap-3 rounded-lg border border-dashed border-border py-12 text-center")
      .children(
        h.p.attr("class", "text-sm text-muted-foreground").children(values.length === 0 ? "Drag a field into a box, or open its menu to place it." : "Nothing to show."),
        Button(h, { variant: "outline" }).class("h-8 px-3 text-sm").on("click", Message.Restored()).children("Restore the table")
      )

    // ---- Download ------------------------------------------------------

    const csv = (() => {
      const header = [rowHeadingText, ...(hasColumns ? leaves : []).flatMap((c) => values.map((m) => `${c.join(" ")} ${fieldInfo[m as FieldId].label}`.trim())), ...values.map((m) => `Total ${fieldInfo[m as FieldId].label}`)]
      const lines = flattenAll(rowTree).map((n) => [n.leaf ? n.label : `${n.label} subtotal`, ...(hasColumns ? leaves : []).flatMap((c) => values.map((m) => String(cell(m as FieldId, n.path, c)))), ...values.map((m) => String(cell(m as FieldId, n.path, [])))])
      const total = ["Grand total", ...(hasColumns ? leaves : []).flatMap((c) => values.map((m) => String(cell(m as FieldId, [], c)))), ...grand.map(String)]
      return [header, ...lines, total].map((l) => l.map(csvCell).join(",")).join("\n")
    })()

    // ---- The card --------------------------------------------------------

    const toolButton = (label: string, note: string, icon: unknown, message: unknown, extra?: (b: any) => any) => {
      const b = Button(h, { variant: "outline" })
        .class("h-8 gap-2 px-3 text-sm")
        .attr("type", "button")
        .on("click", message as never)
        .children(Icon(h, icon as never, { className: "size-3.5" }), label, h.span.attr("class", "sr-only").children(` ${note}`))
      return extra === undefined ? b : extra(b)
    }

    return Panel(h, { labelledBy: "pivot-builder-title" }).children(
      PanelHeader(
        h,
        { id: "pivot-builder-title", title: "Bookings pivot", subtitle: "August to October, five clinics" },
        toolButton("Swap", "rows and columns", ShuffleIcon, Message.Swapped()),
        toolButton("Clear", "the table", Trash2Icon, Message.Cleared()),
        toolButton("Download", "data", DownloadIcon, Message.Downloaded(), (b) => b.onMount(DownloadText({ seq: model.downloads, name: "bookings-pivot.csv", text: csv }) as never))
      ),
      h.div
        .key("builder")
        .attr("class", "grid grid-cols-[16rem_1fr] border-b border-border")
        .onMount(PivotDrag({ on: "1" }) as never)
        .children(
          h.div
            .key("pool")
            .attr("data-zone", "pool")
            .attr("class", cn("border-r border-border p-5 motion-safe:transition-colors", model.dragZone === "pool" && model.dragField !== "" ? "bg-primary/5" : ""))
            .children(
              h.h3.attr("class", "text-sm font-medium leading-5 text-foreground").children("Group by"),
              h.div.key("dims").attr("class", "mt-2 flex flex-col items-start gap-[9px]").children(...dimensions.map((d) => chip("pool", d))),
              h.h3.attr("class", "mt-4 text-sm font-medium leading-5 text-foreground").children("Figures"),
              h.div.key("measures").attr("class", "mt-2 flex flex-col items-start gap-[9px]").children(...measures.map((m) => chip("pool", m)))
            ),
          h.div
            .key("zones")
            .attr("class", "p-5")
            .children(
              h.p.key("hint").attr("class", "sr-only").children("Drag a field into a box, or open its menu to place it."),
              h.div.attr("class", "grid grid-cols-2 gap-3").children(...(["filters", "columns", "rows", "values"] as const).map(zoneBox))
            )
        ),
      h.div
        .key("summary")
        .attr("class", "flex items-center justify-between px-5 pt-5")
        .children(
          h.p.key("total").attr("class", "text-sm leading-5 text-muted-foreground").children(summary),
          h.label
            .key("shade")
            .attr("class", "flex items-center gap-2 text-sm text-muted-foreground")
            .children("Shade cells", Switch(h, { key: "pivot-shade", checked: model.shade, onCheckedChange: (on: boolean) => Message.Shaded({ on }), attrs: { "aria-label": "Shade cells" } }))
        ),
      h.div
        .key("table-wrap")
        .attr("role", "region")
        .attr("aria-label", "Pivot table")
        .attr("tabindex", "0")
        .attr("class", "mx-5 mb-5 mt-3.5 overflow-x-auto rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring")
        .children(
          values.length === 0 || (rowDims.length === 0 && colDims.length === 0 && values.length === 0)
            ? emptyTable
            : h.table
                .key("table")
                .attr("class", "w-full table-fixed border-collapse text-sm")
                .style({ minWidth: `calc(24.5rem + ${(hasColumns ? leaves.length + 1 : 1) * measureCount * 6.5}rem)` })
                .children(
                  h.caption.attr("class", "sr-only").children(caption),
                  h.colgroup.children(h.col.attr("class", "w-[24.5rem]"), ...Array.from({ length: (hasColumns ? leaves.length + 1 : 1) * measureCount }, () => h.col)),
                  head,
                  h.tbody.children(...bodyRows, grandRow)
                )
        ),
      h.p.key("note").attr("role", "status").attr("class", "sr-only").children(model.note)
    )
  }
})
