// TreeView: keyboard-navigable file tree with animated expand/collapse and typeahead.

import { Effect, Schema, Stream } from "effect"
import { Component, Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, reducedMotion } from "@/lib/motion"
import { freeze } from "./_motion-small.ts"
import { presenceMount, type PresenceReport } from "./_motion-steps"

const EASE = [0.23, 1, 0.32, 1] as const

const LEAVE = [0.4, 0, 1, 1] as const

const SMALL = { type: "spring", stiffness: 700, damping: 46, mass: 0.5 } as const

const OPEN_H = { duration: 0.28, ease: EASE } as const
const OPEN_O = { duration: 0.18, ease: EASE } as const
const SHUT_H = { duration: 0.2, ease: LEAVE } as const
const SHUT_O = { duration: 0.14, ease: LEAVE } as const
const STILL = { duration: 0 } as const

export type TreeNode = {
  id: string
  label: string
  meta?: string
  children?: ReadonlyArray<TreeNode>
}

export type TreeRow = {
  node: TreeNode
  level: number
  parentId: string | null
  posinset: number
  setsize: number
  branch: boolean
  open: boolean
}

function flatten(
  nodes: ReadonlyArray<TreeNode>,
  openSet: ReadonlySet<string>,
  level = 1,
  parentId: string | null = null,
  out: Array<TreeRow> = []
): Array<TreeRow> {
  nodes.forEach((node, i) => {
    const children = node.children ?? []
    const branch = children.length > 0
    const open = branch && openSet.has(node.id)
    out.push({ node, level, parentId, posinset: i + 1, setsize: nodes.length, branch, open })
    if (open) flatten(children, openSet, level + 1, node.id, out)
  })
  return out
}

const TreeMessage = UiSchema.TaggedEnum({
  Clicked: { id: Schema.String },
  Pressed: { id: Schema.String, key: Schema.String },
  Focused: { id: Schema.String },
  /** A folder's group finished its exit animation. */
  GroupExited: { id: Schema.String }
})

export const TreeEvents = UiSchema.TaggedEnum({
  ExpandedChanged: { expanded: Schema.Array(Schema.String) },
  SelectedChanged: { selected: Schema.String }
})

/**
 * `useTreeView`'s `focusRow`: moves DOM focus to the `index`th tree item
 * (visible rows are in document order) each time `seq` changes.
 */
const FocusRow = Mount.make(
  "IxTreeFocusRow",
  { args: { seq: Schema.Number, index: Schema.Number } },
  (node: unknown, args, changes) =>
    Effect.gen(function*() {
      if (!(node instanceof HTMLElement)) return Component.noop
      let seq = args.seq
      yield* Stream.runForEach(changes, (next) =>
        Effect.sync(() => {
          if (next.seq === seq) return
          seq = next.seq
          node.querySelectorAll<HTMLElement>('[role="treeitem"]')[next.index]?.focus()
        })
      )
      return Component.noop
    }).pipe(Effect.scoped)
)

const typeahead = (rows: ReadonlyArray<TreeRow>, at: number, key: string, meta: boolean, ctrl: boolean): TreeRow | undefined => {
  if (key.length !== 1 || meta || ctrl) return undefined
  const letter = key.toLowerCase()
  if (letter === " ") return undefined
  for (let step = 1; step <= rows.length; step++) {
    const candidate = rows[(at + step) % rows.length]!
    if (candidate.node.label.toLowerCase().startsWith(letter)) return candidate
  }
  return undefined
}

const HANDLED = new Set(["ArrowDown", "ArrowUp", "ArrowRight", "ArrowLeft", "Home", "End", "Enter", " "])

const TreeState = Html.component({
  name: "IxTreeView",
  props: Schema.Struct({
    nodes: Schema.Unknown,
    label: Schema.String,
    expanded: Schema.optional(Schema.Array(Schema.String)),
    defaultExpanded: Schema.optional(Schema.Array(Schema.String)),
    selected: Schema.optional(Schema.NullOr(Schema.String)),
    defaultSelected: Schema.optional(Schema.NullOr(Schema.String)),
    className: Schema.String
  }),
  model: Schema.Struct({
    internalOpen: Schema.Array(Schema.String),
    internalSel: Schema.NullOr(Schema.String),
    focusId: Schema.NullOr(Schema.String),
    focusSeq: Schema.Number,
    focusIndex: Schema.Number,
    /** Folders that closed and whose group is still animating out. */
    exiting: Schema.Array(Schema.String)
  }),
  message: TreeMessage,
  events: TreeEvents
}).make({
  init: ($) => ({
    internalOpen: $.props.defaultExpanded ?? [],
    internalSel: $.props.defaultSelected ?? null,
    focusId: null,
    focusSeq: 0,
    focusIndex: 0,
    exiting: []
  }),
  update: {
    Focused: ($, { id }) => ($.model.focusId === id ? $.model : $.evolve({ focusId: id })),
    GroupExited: ($, { id }) => ($.model.exiting.includes(id) ? $.evolve({ exiting: $.model.exiting.filter((v) => v !== id) }) : $.model),
    Clicked: ($, { id }) => {
      const nodes = $.props.nodes as ReadonlyArray<TreeNode>
      const openList = $.props.expanded ?? $.model.internalOpen
      const rows = flatten(nodes, new Set(openList))
      const at = rows.findIndex((r) => r.node.id === id)
      const row = rows[at]
      let draft: any = $
      if ($.props.selected === undefined) draft = draft.evolve({ internalSel: id })
      draft = draft.emit(TreeEvents.SelectedChanged({ selected: id }))
      draft = draft.evolve({ focusId: id, focusSeq: (n: number) => n + 1, focusIndex: at })
      if (row?.branch) draft = toggle(draft, $, id)
      return draft
    },
    Pressed: ($, { id, key }) => {
      const nodes = $.props.nodes as ReadonlyArray<TreeNode>
      const openList = $.props.expanded ?? $.model.internalOpen
      const rows = flatten(nodes, new Set(openList))
      const at = rows.findIndex((r) => r.node.id === id)
      const row = rows[at]
      if (row === undefined) return $.model
      const go = (index: number) => {
        const target = rows[index]
        return target === undefined
          ? $.model
          : $.evolve({ focusId: target.node.id, focusSeq: (n: number) => n + 1, focusIndex: index })
      }
      switch (key) {
        case "ArrowDown":
          return go(at + 1)
        case "ArrowUp":
          return go(at - 1)
        case "ArrowRight":
          if (row.branch && !row.open) return toggle($, $, id)
          if (row.open) return go(at + 1)
          return $.model
        case "ArrowLeft":
          if (row.open) return toggle($, $, id)
          if (row.parentId) {
            const parent = rows.findIndex((r) => r.node.id === row.parentId)
            return $.evolve({ focusId: row.parentId, focusSeq: (n: number) => n + 1, focusIndex: parent })
          }
          return $.model
        case "Home":
          return go(0)
        case "End":
          return go(rows.length - 1)
        case "Enter":
        case " ": {
          let draft: any = $
          if ($.props.selected === undefined) draft = draft.evolve({ internalSel: id })
          draft = draft.emit(TreeEvents.SelectedChanged({ selected: id }))
          if (row.branch) draft = toggle(draft, $, id)
          return draft
        }
        default: {
          const found = typeahead(rows, at, key, false, false)
          if (found === undefined) return $.model
          const index = rows.findIndex((r) => r.node.id === found.node.id)
          return $.evolve({ focusId: found.node.id, focusSeq: (n: number) => n + 1, focusIndex: index })
        }
      }
    }
  },
  view: (h, model) => {
    const props = h.props
    const nodes = props.nodes as ReadonlyArray<TreeNode>
    const reduced = reducedMotion()
    const uid = h.id("ix-tree", undefined)
    const hintId = h.id("ix-tree-hint", undefined)

    const openList = props.expanded ?? model.internalOpen
    const openSet = new Set(openList)
    const selectedId = props.selected !== undefined ? props.selected : model.internalSel
    const rows = flatten(nodes, openSet)
    const visible = model.focusId !== null && rows.some((r) => r.node.id === model.focusId)
      ? model.focusId
      : (rows.find((r) => r.node.id === selectedId)?.node.id ?? rows[0]?.node.id ?? null)

    const caret = (id: string, open: boolean) => {
      const options = { initial: false as const, animate: { rotate: open ? 90 : 0 }, transition: reduced ? STILL : SMALL }
      return h.span
        .key("caret")
        .attr("aria-hidden", "true")
        .attr("class", "flex size-4 shrink-0 items-center justify-center text-muted-foreground/70")
        .style(freeze(uid, `caret-${id}`, () => firstStyle(options)))
        .onMount(motion(options))
        .children(
          (h.svg as any)
            .attrs({ viewBox: "0 0 12 12", width: "10", height: "10", focusable: "false" })
            .children(
              h.path.attrs({
                d: "M4.5 2.5 8 6l-3.5 3.5",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "1.6",
                "stroke-linecap": "round",
                "stroke-linejoin": "round"
              } as any)
            )
        )
    }

    const renderNodes = (list: ReadonlyArray<TreeNode>, level: number, parentId: string | null): Array<any> =>
      list.map((node, i) => {
        const children = node.children ?? []
        const branch = children.length > 0
        const open = branch && openSet.has(node.id)
        const isSelected = selectedId === node.id
        const row: TreeRow = { node, level, parentId, posinset: i + 1, setsize: list.length, branch, open }
        const at = rows.findIndex((r) => r.node.id === node.id)

        return h.li
          .key(node.id)
          .attr("role", "none")
          .children(
            h.div
              .key("item")
              .attr("role", "treeitem")
              .attr("aria-level", String(level))
              .attr("aria-posinset", String(i + 1))
              .attr("aria-setsize", String(list.length))
              .attr("aria-expanded", row.branch ? (row.open ? "true" : "false") : undefined)
              .attr("aria-selected", isSelected ? "true" : "false")
              .attr("aria-describedby", hintId)
              .attr("tabindex", visible === node.id ? "0" : "-1")
              .on("focus", TreeMessage.Focused({ id: node.id }))
              .on(
                "keydown",
                ({ key, meta, ctrl }) =>
                  at >= 0 && (HANDLED.has(key) || typeahead(rows, at, key, meta, ctrl) !== undefined)
                    ? TreeMessage.Pressed({ id: node.id, key })
                    : undefined,
                { preventDefault: true }
              )
              .on("click", TreeMessage.Clicked({ id: node.id }))
              .attr(
                "class",
                `flex h-7 cursor-default select-none items-center gap-1 rounded-md px-1.5 outline-none transition-colors duration-fast focus-visible:bg-[var(--ring)]/10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                  isSelected ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/60"
                }`
              )
              .children(
                row.branch ? caret(node.id, row.open) : h.span.key("caret").attr("class", "size-4 shrink-0"),
                h.span
                  .key("label")
                  .attr("class", `min-w-0 flex-1 truncate text-[0.7813rem] ${isSelected ? "font-medium" : ""}`)
                  .children(node.label),
                node.meta
                  ? h.span
                    .key("meta")
                    .attr("class", "shrink-0 font-mono text-[0.6563rem] tabular-nums text-muted-foreground/70")
                    .children(node.meta)
                  : null
              ),
            row.branch && (row.open || model.exiting.includes(node.id))
              ? h.ul
                .key("group")
                .attr("role", "group")
                .attr("class", "overflow-hidden")
                .onMount(
                  presenceMount(row.open, {
                    initial: reduced ? { opacity: 0 } : { height: 0, opacity: 0 },
                    animate: { height: "auto", opacity: 1 },
                    exit: reduced
                      ? { opacity: 0 }
                      : { height: 0, opacity: 0 },
                    transition: reduced ? STILL : { height: OPEN_H, opacity: OPEN_O },
                    exitTransition: reduced ? STILL : { height: SHUT_H, opacity: SHUT_O },
                    // `<AnimatePresence initial={false}>`: a folder open on its first render starts open.
                    skipInitial: freeze(uid, `open-${node.id}`, () => ({ open: row.open ? "1" : "0" })).open === "1"
                  }).pipe(
                    Mount.map((report: PresenceReport) =>
                      report._tag === "Exited" ? TreeMessage.GroupExited({ id: node.id }) : Component.noop
                    )
                  )
                )
                .children(
                  h.div
                    .attr("class", "ml-[0.8125rem] border-l border-border pl-[0.4375rem]")
                    .children(renderNodes(children, level + 1, node.id))
                )
              : ""
          )
      })

    return h.div
      .attr(
        "class",
        `rounded-lg border border-border bg-card p-[0.3125rem] shadow-sm ${props.className}`
      )
      .children(
        h.ul
          .attr("role", "tree")
          .attr("aria-label", props.label)
          .onMount(FocusRow({ seq: model.focusSeq, index: model.focusIndex }))
          .children(renderNodes(nodes, 1, null)),
        h.span
          .attr("id", hintId)
          .attr("class", "sr-only")
          .children(
            "Use the arrow keys to move. Right expands a folder, left collapses it or climbs to its parent. Home and End jump to the ends, and typing a letter jumps to the next name starting with it."
          )
      )
  }
})

const toggle = ($d: any, $: any, id: string) => {
  const openList: ReadonlyArray<string> = $.props.expanded ?? $.model.internalOpen
  const next = openList.includes(id) ? openList.filter((v) => v !== id) : [...openList, id]
  const closing = openList.includes(id)
  const exiting: ReadonlyArray<string> = closing
    ? [...$.model.exiting.filter((v: string) => v !== id), id]
    : $.model.exiting.filter((v: string) => v !== id)
  const draft = ($.props.expanded === undefined ? $d.evolve({ internalOpen: next }) : $d).evolve({ exiting })
  return draft.emit(TreeEvents.ExpandedChanged({ expanded: next }))
}

export interface TreeViewOptions<M> {
  /** Tells two trees in one view apart. */
  readonly key?: string | undefined
  readonly nodes: ReadonlyArray<TreeNode>
  readonly label: string
  readonly expanded?: ReadonlyArray<string> | undefined
  readonly defaultExpanded?: ReadonlyArray<string> | undefined
  readonly onExpandedChange?: ((expanded: ReadonlyArray<string>) => M | undefined) | undefined
  readonly selected?: string | null | undefined
  readonly defaultSelected?: string | null | undefined
  readonly onSelectedChange?: ((selected: string) => M | undefined) | undefined
  readonly className?: string | undefined
}

/** A keyboard-navigable tree with animated folders and typeahead. */
export const TreeView = <M>(h: Html.H<M>, options: TreeViewOptions<M>) =>
  TreeState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      nodes: options.nodes,
      label: options.label,
      ...(options.expanded === undefined ? {} : { expanded: options.expanded }),
      ...(options.defaultExpanded === undefined ? {} : { defaultExpanded: options.defaultExpanded }),
      ...(options.selected === undefined ? {} : { selected: options.selected }),
      ...(options.defaultSelected === undefined ? {} : { defaultSelected: options.defaultSelected }),
      className: options.className ?? ""
    },
    onEmit: {
      ExpandedChanged: ({ expanded }: { expanded: ReadonlyArray<string> }) => options.onExpandedChange?.(expanded),
      SelectedChanged: ({ selected }: { selected: string }) => options.onSelectedChange?.(selected)
    }
  } as any)
