import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { Icon, Search } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { behavior } from "./_menu-behavior"
import { Dialog } from "./dialog"

// Command: shadcn's `Command*` over cmdk 1.1.1, with no React and no cmdk. The
// engine below follows cmdk's own: `commandScore` for the match, the value of
// an item is its `data-value`, the first enabled item is selected after each
// search, and the list is sorted by moving nodes (so, as in cmdk, the order
// stays as sorted when the search is cleared, and an item that comes back is
// put before the next item that is in the page).

// -----------------------------------------------------------------------------
// commandScore (cmdk's, unchanged)
// -----------------------------------------------------------------------------

const SCORE_CONTINUE_MATCH = 1
const SCORE_SPACE_WORD_JUMP = 0.9
const SCORE_NON_SPACE_WORD_JUMP = 0.8
const SCORE_CHARACTER_JUMP = 0.17
const SCORE_TRANSPOSITION = 0.1
const PENALTY_SKIPPED = 0.999
const PENALTY_CASE_MISMATCH = 0.9999
const PENALTY_NOT_COMPLETE = 0.99
const IS_GAP_REGEXP = /[\\/_+.#"@[({&]/
const COUNT_GAPS_REGEXP = /[\\/_+.#"@[({&]/g
const IS_SPACE_REGEXP = /[\s-]/
const COUNT_SPACE_REGEXP = /[\s-]/g

const scoreOf = (
  string: string,
  abbreviation: string,
  lowerString: string,
  lowerAbbreviation: string,
  stringIndex: number,
  abbreviationIndex: number,
  memo: Record<string, number>
): number => {
  if (abbreviationIndex === abbreviation.length) {
    return stringIndex === string.length ? SCORE_CONTINUE_MATCH : PENALTY_NOT_COMPLETE
  }
  const memoKey = `${stringIndex},${abbreviationIndex}`
  if (memo[memoKey] !== undefined) return memo[memoKey]!
  const abbreviationChar = lowerAbbreviation.charAt(abbreviationIndex)
  let index = lowerString.indexOf(abbreviationChar, stringIndex)
  let highScore = 0
  while (index >= 0) {
    let score = scoreOf(string, abbreviation, lowerString, lowerAbbreviation, index + 1, abbreviationIndex + 1, memo)
    if (score > highScore) {
      if (index === stringIndex) {
        score *= SCORE_CONTINUE_MATCH
      } else if (IS_GAP_REGEXP.test(string.charAt(index - 1))) {
        score *= SCORE_NON_SPACE_WORD_JUMP
        const breaks = string.slice(stringIndex, index - 1).match(COUNT_GAPS_REGEXP)
        if (breaks && stringIndex > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length)
      } else if (IS_SPACE_REGEXP.test(string.charAt(index - 1))) {
        score *= SCORE_SPACE_WORD_JUMP
        const breaks = string.slice(stringIndex, index - 1).match(COUNT_SPACE_REGEXP)
        if (breaks && stringIndex > 0) score *= Math.pow(PENALTY_SKIPPED, breaks.length)
      } else {
        score *= SCORE_CHARACTER_JUMP
        if (stringIndex > 0) score *= Math.pow(PENALTY_SKIPPED, index - stringIndex)
      }
      if (string.charAt(index) !== abbreviation.charAt(abbreviationIndex)) score *= PENALTY_CASE_MISMATCH
    }
    if (
      (score < SCORE_TRANSPOSITION &&
        lowerString.charAt(index - 1) === lowerAbbreviation.charAt(abbreviationIndex + 1)) ||
      (lowerAbbreviation.charAt(abbreviationIndex + 1) === lowerAbbreviation.charAt(abbreviationIndex) &&
        lowerString.charAt(index - 1) !== lowerAbbreviation.charAt(abbreviationIndex))
    ) {
      const transposed = scoreOf(
        string,
        abbreviation,
        lowerString,
        lowerAbbreviation,
        index + 1,
        abbreviationIndex + 2,
        memo
      )
      if (transposed * SCORE_TRANSPOSITION > score) score = transposed * SCORE_TRANSPOSITION
    }
    if (score > highScore) highScore = score
    index = lowerString.indexOf(abbreviationChar, index + 1)
  }
  memo[memoKey] = highScore
  return highScore
}

const formatInput = (value: string) => value.toLowerCase().replace(COUNT_SPACE_REGEXP, " ")

/** cmdk's default filter: how well `search` matches `value` (and `keywords`). */
export const commandScore = (value: string, search: string, keywords?: ReadonlyArray<string>): number => {
  const string = keywords && keywords.length > 0 ? `${value + " " + keywords.join(" ")}` : value
  return scoreOf(string, search, formatInput(string), formatInput(search), 0, 0, {})
}

// -----------------------------------------------------------------------------
// The tree a view declares, and cmdk's DOM bookkeeping over it
// -----------------------------------------------------------------------------

interface ItemNode {
  readonly kind: "item"
  readonly id: string
  readonly value: string
  readonly keywords: ReadonlyArray<string>
  readonly disabled: boolean
  readonly forceMount: boolean
  readonly className: string | undefined
  readonly children: ReadonlyArray<unknown>
}
interface GroupNode {
  readonly kind: "group"
  readonly id: string
  readonly value: string
  readonly heading: unknown
  readonly forceMount: boolean
  readonly className: string | undefined
  readonly nodes: ReadonlyArray<CommandNode>
}
interface SeparatorNode {
  readonly kind: "separator"
  readonly id: string
  readonly alwaysRender: boolean
  readonly className: string | undefined
}
interface EmptyNode {
  readonly kind: "empty"
  readonly id: string
  readonly className: string | undefined
  readonly children: ReadonlyArray<unknown>
}

/** What `c.item`, `c.group`, `c.separator` and `c.empty` return: placed by `c.list` or the view. */
export type CommandNode = ItemNode | GroupNode | SeparatorNode | EmptyNode

const isNode = (value: unknown): value is CommandNode =>
  typeof value === "object" && value !== null && "kind" in value && "id" in value &&
  ["item", "group", "separator", "empty"].includes((value as { kind: string }).kind)

type Filter = (value: string, search: string, keywords?: ReadonlyArray<string>) => number

interface Tree {
  /** Nodes the view returns itself, outside the list. */
  readonly root: ReadonlyArray<CommandNode>
  /** Nodes of `c.list`, or `null` when the view has none. */
  readonly list: ReadonlyArray<CommandNode> | null
}

interface Flat {
  readonly node: CommandNode
  readonly container: string
}

const ROOT = "root"
const LIST = "list"

const flatten = (tree: Tree): ReadonlyArray<Flat> => {
  const out: Array<Flat> = []
  const add = (nodes: ReadonlyArray<CommandNode>, container: string) => {
    for (const node of nodes) {
      out.push({ node, container })
      if (node.kind === "group") add(node.nodes, node.id)
    }
  }
  add(tree.root, ROOT)
  if (tree.list !== null) add(tree.list, LIST)
  return out
}

interface Resolved {
  readonly search: string
  readonly filtering: boolean
  readonly scores: ReadonlyMap<string, number>
  readonly groupsShown: ReadonlySet<string>
  readonly count: number
  readonly mounted: ReadonlySet<string>
}

const resolve = (tree: Tree, search: string, shouldFilter: boolean, filter: Filter): Resolved => {
  const flat = flatten(tree)
  const filtering = search !== "" && shouldFilter
  const scores = new Map<string, number>()
  let count = 0
  for (const { node } of flat) {
    if (node.kind !== "item") continue
    if (filtering) {
      const score = node.value ? filter(node.value, search, node.keywords) : 0
      scores.set(node.id, score)
      if (score > 0) count++
    } else {
      count++
    }
  }
  const groupsShown = new Set<string>()
  for (const { node } of flat) {
    if (node.kind !== "group") continue
    if (!filtering || node.forceMount || node.nodes.some((child) => child.kind === "item" && (scores.get(child.id) ?? 0) > 0)) {
      groupsShown.add(node.id)
    }
  }
  const mounted = new Set<string>()
  for (const { node } of flat) {
    switch (node.kind) {
      case "item":
        if (node.forceMount || !filtering || (scores.get(node.id) ?? 0) > 0) mounted.add(node.id)
        break
      case "group":
        mounted.add(node.id)
        break
      case "separator":
        if (node.alwaysRender || search === "") mounted.add(node.id)
        break
      case "empty":
        if (count === 0) mounted.add(node.id)
        break
    }
  }
  return { search, filtering, scores, groupsShown, count, mounted }
}

const siblingsOf = (tree: Tree, container: string): ReadonlyArray<CommandNode> => {
  if (container === ROOT) return tree.root
  if (container === LIST) return tree.list ?? []
  for (const { node } of flatten(tree)) if (node.kind === "group" && node.id === container) return node.nodes
  return []
}

const containersOf = (tree: Tree): ReadonlyArray<string> => [
  ROOT,
  ...(tree.list !== null ? [LIST] : []),
  ...flatten(tree).filter(({ node }) => node.kind === "group").map(({ node }) => node.id)
]

/** The page order of the items in `dom`: the list, with each group's items in place. */
const itemsInOrder = (tree: Tree, dom: ReadonlyArray<string>): ReadonlyArray<ItemNode> => {
  const byId = new Map(flatten(tree).map(({ node }) => [node.id, node] as const))
  const out: Array<ItemNode> = []
  const walk = (container: string) => {
    const ids = new Set(siblingsOf(tree, container).map((node) => node.id))
    for (const id of dom) {
      if (!ids.has(id)) continue
      const node = byId.get(id)
      if (node === undefined) continue
      if (node.kind === "item") out.push(node)
      else if (node.kind === "group") walk(node.id)
    }
  }
  walk(ROOT)
  if (tree.list !== null) walk(LIST)
  return out
}

const initialDom = (tree: Tree, resolved: Resolved): ReadonlyArray<string> => {
  const out: Array<string> = []
  for (const container of containersOf(tree)) {
    for (const node of siblingsOf(tree, container)) if (resolved.mounted.has(node.id)) out.push(node.id)
  }
  return out
}

/**
 * The order of the nodes in the page after the search changes to `search`:
 * cmdk sorts by moving nodes to the end of their parent (items by score, then
 * the groups that match), React then removes what no longer matches and puts
 * what comes back before the next sibling that is in the page.
 */
const nextDom = (
  tree: Tree,
  previous: ReadonlyArray<string>,
  search: string,
  shouldFilter: boolean,
  filter: Filter
): ReadonlyArray<string> => {
  const resolved = resolve(tree, search, shouldFilter, filter)
  const start = resolve(tree, "", shouldFilter, filter)
  let dom = previous.length > 0 ? [...previous] : [...initialDom(tree, start)]
  if (resolved.filtering && tree.list !== null) {
    const move = (id: string) => {
      dom = dom.filter((other) => other !== id)
      dom.push(id)
    }
    const ordered = itemsInOrder(tree, dom)
      .filter((item) => !item.disabled)
      .map((item, index) => ({ item, index, score: resolved.scores.get(item.id) ?? 0 }))
      .sort((a, b) => b.score - a.score || a.index - b.index)
    for (const { item } of ordered) move(item.id)
    const groups = flatten(tree)
      .filter(({ node }) => node.kind === "group")
      .map(({ node }, index) => {
        const group = node as GroupNode
        const score = group.nodes.reduce(
          (max, child) => (child.kind === "item" ? Math.max(max, resolved.scores.get(child.id) ?? 0) : max),
          0
        )
        return { group, index, score }
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || a.index - b.index)
    for (const { group } of groups) move(group.id)
  }
  dom = dom.filter((id) => resolved.mounted.has(id))
  const existing = new Set(dom)
  for (const container of containersOf(tree)) {
    const siblings = siblingsOf(tree, container)
    siblings.forEach((node, position) => {
      if (!resolved.mounted.has(node.id) || existing.has(node.id)) return
      const anchor = siblings.slice(position + 1).find((later) => existing.has(later.id))
      if (anchor === undefined) dom.push(node.id)
      else dom.splice(dom.indexOf(anchor.id), 0, node.id)
    })
  }
  return dom
}

// -----------------------------------------------------------------------------
// The component: cmdk's store (search, value) and the order of the nodes
// -----------------------------------------------------------------------------

const CommandMessage = UiSchema.TaggedEnum({
  Searched: { search: Schema.String, dom: Schema.Array(Schema.String) },
  Highlighted: { value: Schema.String },
  Chosen: { value: Schema.String }
})

const CommandEvents = UiSchema.TaggedEnum({
  ValueChanged: { value: Schema.String },
  Selected: { value: Schema.String }
})

interface RootArgs {
  readonly loop: boolean
  readonly vim: boolean
  readonly search: string
}

const ITEM = '[cmdk-item=""]'
const ENABLED_ITEM = `${ITEM}:not([aria-disabled="true"])`
const GROUP = '[cmdk-group=""]'

/**
 * cmdk's root: arrow, Home, End and Enter on the page order of the list's
 * items, and the scroll that keeps the selected item in view.
 */
const CommandRoot = behavior(
  "CommandRoot",
  { loop: Schema.Boolean, vim: Schema.Boolean, search: Schema.String },
  ({ args, node, send }) => {
    let current: RootArgs = args
    const sizer = () => node.querySelector<HTMLElement>("[cmdk-list-sizer]")
    const enabled = () => Array.from(sizer()?.querySelectorAll<HTMLElement>(ENABLED_ITEM) ?? [])
    const selected = () => sizer()?.querySelector<HTMLElement>(`${ITEM}[aria-selected="true"]`) ?? null
    const reveal = (item: HTMLElement | null) => {
      if (item === null) return
      if (item.parentElement?.firstChild === item) {
        item.closest(GROUP)?.querySelector('[cmdk-group-heading=""]')?.scrollIntoView({ block: "nearest" })
      }
      item.scrollIntoView({ block: "nearest" })
    }
    const choose = (item: HTMLElement | undefined) => {
      if (item === undefined) return
      send(CommandMessage.Highlighted({ value: item.getAttribute("data-value") ?? "" }))
      reveal(item)
    }
    const step = (delta: number) => {
      const items = enabled()
      const index = items.findIndex((item) => item === selected())
      let next: HTMLElement | undefined = items[index + delta]
      if (current.loop) {
        next = index + delta < 0 ? items[items.length - 1] : index + delta === items.length ? items[0] : items[index + delta]
      }
      choose(next)
    }
    const stepGroup = (delta: number) => {
      let group: Element | null | undefined = selected()?.closest(GROUP)
      let target: HTMLElement | null = null
      while (group && !target) {
        let sibling: Element | null = delta > 0 ? group.nextElementSibling : group.previousElementSibling
        while (sibling && !sibling.matches(GROUP)) {
          sibling = delta > 0 ? sibling.nextElementSibling : sibling.previousElementSibling
        }
        group = sibling
        target = group?.querySelector<HTMLElement>(ENABLED_ITEM) ?? null
      }
      if (target) choose(target)
      else step(delta)
    }
    const next = (event: KeyboardEvent) => {
      event.preventDefault()
      if (event.metaKey) choose(enabled()[enabled().length - 1])
      else if (event.altKey) stepGroup(1)
      else step(1)
    }
    const previous = (event: KeyboardEvent) => {
      event.preventDefault()
      if (event.metaKey) choose(enabled()[0])
      else if (event.altKey) stepGroup(-1)
      else step(-1)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.keyCode === 229) return
      switch (event.key) {
        case "n":
        case "j":
          if (current.vim && event.ctrlKey) next(event)
          break
        case "ArrowDown":
          next(event)
          break
        case "p":
        case "k":
          if (current.vim && event.ctrlKey) previous(event)
          break
        case "ArrowUp":
          previous(event)
          break
        case "Home":
          event.preventDefault()
          choose(enabled()[0])
          break
        case "End":
          event.preventDefault()
          choose(enabled()[enabled().length - 1])
          break
        case "Enter": {
          event.preventDefault()
          // cmdk dispatches its select event on the selected item; its click
          // handler does the same work.
          selected()?.click()
          break
        }
      }
    }
    node.addEventListener("keydown", onKeyDown)
    let frame = requestAnimationFrame(() => reveal(selected()))
    const cleanup = () => {
      cancelAnimationFrame(frame)
      node.removeEventListener("keydown", onKeyDown)
    }
    cleanup.update = (args: RootArgs) => {
      const searched = args.search !== current.search
      current = args
      if (searched) {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => frame = requestAnimationFrame(() => reveal(selected())))
      }
    }
    return cleanup
  },
  { restart: "update" }
)

type CommandStateParts = {
  readonly search: string
  readonly value: string | null
  readonly dom: ReadonlyArray<string>
  readonly baseId: string
  readonly root: (...args: ReadonlyArray<any>) => any
  readonly input: (...args: ReadonlyArray<any>) => any
  readonly item: (...args: ReadonlyArray<any>) => any
}

const CommandState = Html.component({
  name: "CommandState",
  props: Schema.Struct({
    value: Schema.optional(Schema.String),
    defaultValue: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    search: Schema.String,
    value: Schema.NullOr(Schema.String),
    dom: Schema.Array(Schema.String)
  }),
  message: CommandMessage,
  events: CommandEvents
} as any).make({
  init: ($: any) => ({ search: "", value: $.props.defaultValue ?? null, dom: [] }),
  update: {
    Searched: ($: any, { search, dom }: { search: string; dom: ReadonlyArray<string> }) =>
      $.evolve({ search, dom, value: null }),
    Highlighted: ($: any, { value }: { value: string }) =>
      $.model.value === value
        ? $.evolve({})
        : $.evolve({ value }).emit(CommandEvents.ValueChanged({ value })),
    Chosen: ($: any, { value }: { value: string }) =>
      ($.model.value === value ? $.evolve({}) : $.evolve({ value }).emit(CommandEvents.ValueChanged({ value })))
        .emit(CommandEvents.Selected({ value }))
  },
  parts: (p: any, model: { search: string; value: string | null; dom: ReadonlyArray<string> }): CommandStateParts => ({
    search: model.search,
    value: p.props.value ?? model.value,
    dom: model.dom,
    baseId: p.id("cmdk"),
    root: p.part("div", (b: any, args: RootArgs) => b.onMount(CommandRoot(args))),
    input: p.part(
      "input",
      (b: any, compute: (search: string) => ReadonlyArray<string>) =>
        b.on("input", ({ value }: { value: string }) => CommandMessage.Searched({ search: value, dom: compute(value) }))
    ),
    item: p.part("div", (b: any, value: string, disabled: boolean) =>
      disabled
        ? b
        : b
          .on("pointermove", CommandMessage.Highlighted({ value }))
          .on("click", CommandMessage.Chosen({ value })))
  })
} as any) as any

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

type ClassOption = { readonly className?: string | undefined }
type Div<M> = ReturnType<Html.H<M>["div"]["attr"]>

const rootClass = "flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground"
const srOnly =
  "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0, 0, 0, 0);white-space:nowrap;border-width:0"

export interface CommandParts<M> {
  /** The search text. */
  readonly search: string
  /** The selected item's value, `""` when none is. */
  readonly value: string
  /**
   * `<CommandInput>`: the wrapper, the search icon and the input.
   */
  readonly input: (options?: ClassOption & { readonly placeholder?: string | undefined }) => Div<M>
  /** `<CommandList>`: the listbox and its sizer, around `nodes`. */
  readonly list: (options: ClassOption | undefined, ...nodes: ReadonlyArray<CommandNode | unknown>) => Div<M>
  /** `<CommandEmpty>`: shown while nothing matches. */
  readonly empty: (options?: ClassOption, ...children: ReadonlyArray<unknown>) => CommandNode
  /** `<CommandGroup heading>`. */
  readonly group: (
    options: ClassOption & { readonly heading?: unknown; readonly value?: string | undefined; readonly forceMount?: boolean | undefined },
    ...nodes: ReadonlyArray<CommandNode>
  ) => CommandNode
  /**
   * `<CommandItem value keywords disabled onSelect>`. `value` is what cmdk
   * matches and reports: pass the text cmdk would take from the item when
   * there is no `value` prop.
   */
  readonly item: (
    options: ClassOption & {
      readonly value: string
      readonly keywords?: ReadonlyArray<string> | undefined
      readonly disabled?: boolean | undefined
      readonly forceMount?: boolean | undefined
      readonly onSelect?: ((value: string) => M | undefined) | undefined
    },
    ...children: ReadonlyArray<unknown>
  ) => CommandNode
  /** `<CommandSeparator>`: hidden while there is a search. */
  readonly separator: (options?: ClassOption & { readonly alwaysRender?: boolean | undefined }) => CommandNode
}

export interface CommandOptions<M, C> {
  /** Tells two commands in one view apart. */
  readonly key?: string | undefined
  readonly className?: string | undefined
  /** cmdk's `label`: the hidden label of the input. */
  readonly label?: string | undefined
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly onValueChange?: ((value: string) => M | undefined) | undefined
  /** cmdk's `filter`: a score from `0`, `0` hides the item. */
  readonly filter?: Filter | undefined
  readonly shouldFilter?: boolean | undefined
  readonly loop?: boolean | undefined
  readonly vimBindings?: boolean | undefined
  readonly view: (command: CommandParts<M>) => C | ReadonlyArray<C>
}

const itemClass =
  "relative flex cursor-default select-none items-center rounded-sm px-2 py-1.5 text-sm outline-none aria-selected:bg-accent aria-selected:text-accent-foreground data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50"
const groupClass =
  "overflow-hidden p-1 text-foreground [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground"

const slug = (value: string) => value.replace(/\s+/g, "_")

/**
 * cmdk's `Command` with the shadcn classes.
 *
 * ```ts
 * Command(h, {
 *   className: "rounded-lg border shadow-md",
 *   view: (c) => [
 *     c.input({ placeholder: "Type a command or search..." }),
 *     c.list({}, c.empty({}, "No results found."), c.group({ heading: "Suggestions" }, c.item({ value: "Calendar" }, "Calendar")))
 *   ]
 * })
 * ```
 */
const Command = <M, C extends View.Content<M, any> | CommandNode>(h: Html.H<M>, options: CommandOptions<M, C>) => {
  const filter: Filter = options.filter ?? commandScore
  const shouldFilter = options.shouldFilter !== false
  const selects = new Map<string, (value: string) => M | undefined>()
  return (CommandState as any)(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue })
    },
    onEmit: {
      ValueChanged: ({ value }: { value: string }) => options.onValueChange?.(value),
      Selected: ({ value }: { value: string }) => selects.get(value)?.(value)
    },
    view: (parts: CommandStateParts) => {
      // The view runs twice: the first time to learn the tree (the input
      // names the selected item before the list, which declares the items).
      let tree: Tree = { root: [], list: null }
      const first = styledParts(h, parts, filter, shouldFilter, selects, undefined)
      const content = [options.view(first.parts)].flat() as ReadonlyArray<unknown>
      tree = { root: content.filter(isNode), list: first.tree().list }
      const second = styledParts(h, parts, filter, shouldFilter, selects, tree)
      const out = [options.view(second.parts)].flat() as ReadonlyArray<unknown>
      const rootNodes = second.renderRoot(out.filter(isNode))
      let placed = false
      const children: Array<unknown> = []
      for (const child of out) {
        if (!isNode(child)) children.push(child)
        else if (!placed) {
          placed = true
          children.push(...rootNodes)
        }
      }
      return parts
        .root(
          h.div
            .attr("class", cn(rootClass, options.className))
            .attr("tabindex", "-1")
            .attr("cmdk-root", ""),
          { loop: options.loop === true, vim: options.vimBindings !== false, search: parts.search }
        )
        .children(
          h.label
            .attr("cmdk-label", "")
            .attr("for", `${parts.baseId}-input`)
            .attr("id", `${parts.baseId}-label`)
            .attr("style", srOnly)
            .children(options.label ?? ""),
          ...(children.filter((c) => c !== undefined && c !== null) as any)
        )
    }
  })
}

const styledParts = <M>(
  h: Html.H<M>,
  parts: CommandStateParts,
  filter: Filter,
  shouldFilter: boolean,
  selects: Map<string, (value: string) => M | undefined>,
  known: Tree | undefined
) => {
  const base = parts.baseId
  let counter = 0
  let listNodes: ReadonlyArray<CommandNode> | null = null
  const tree = (): Tree => ({ root: known?.root ?? [], list: known?.list ?? listNodes })
  // The tree this pass renders from: the first pass has none and renders nothing real.
  const resolved = known === undefined ? undefined : resolve(known, parts.search, shouldFilter, filter)
  const hasList = known?.list !== null && known?.list !== undefined
  const dom: ReadonlyArray<string> =
    known === undefined || resolved === undefined
      ? []
      : (() => {
        const stored = parts.dom.length > 0 ? parts.dom : initialDom(known, resolve(known, "", shouldFilter, filter))
        // A node the stored order lacks (a view that changed) goes last.
        const missing = [...resolved.mounted].filter((id) => !stored.includes(id))
        return [...stored.filter((id) => resolved.mounted.has(id)), ...missing]
      })()
  // cmdk selects the first enabled item once a list holds the items; with none
  // the value stays what the pointer set.
  const items = known === undefined ? [] : itemsInOrder(known, dom)
  const explicit = parts.value
  const selectedValue: string =
    explicit !== null && explicit !== "" && items.some((item) => item.value === explicit)
      ? explicit
      : hasList
      ? items.find((item) => !item.disabled)?.value ?? ""
      : ""
  const selectedItem = selectedValue === "" ? undefined : items.find((item) => item.value === selectedValue)
  const itemId = (node: ItemNode) => `${base}-item-${slug(node.value)}`
  const selectedId = selectedItem === undefined ? undefined : itemId(selectedItem)

  const ordered = (nodes: ReadonlyArray<CommandNode>): ReadonlyArray<CommandNode> => {
    const ids = new Map(nodes.map((node) => [node.id, node] as const))
    return dom.filter((id) => ids.has(id)).map((id) => ids.get(id)!)
  }

  const render = (node: CommandNode, container: string): unknown => {
    if (resolved === undefined) return undefined
    switch (node.kind) {
      case "item": {
        const selected = node.value === selectedValue
        return parts
          .item(
            h.div
              .attr("class", cn(itemClass, node.className))
              .attr("id", itemId(node))
              .attr("cmdk-item", "")
              .attr("role", "option")
              .attr("aria-disabled", node.disabled ? "true" : "false")
              .attr("aria-selected", selected ? "true" : "false")
              .attr("data-disabled", String(node.disabled))
              .attr("data-selected", String(selected))
              .attr("data-value", node.value),
            node.value,
            node.disabled
          )
          .children(...(node.children as any))
      }
      case "group": {
        const hidden = !resolved.groupsShown.has(node.id)
        const headingId = `${base}-group-${node.id}-heading`
        return h.div
          .attr("class", cn(groupClass, node.className))
          .attr("cmdk-group", "")
          .attr("role", "presentation")
          .attr("data-value", node.value)
          .attr("hidden", hidden ? "" : undefined)
          .children(
            node.heading !== undefined && node.heading !== null && node.heading !== ""
              ? h.div
                .attr("cmdk-group-heading", "")
                .attr("aria-hidden", "true")
                .attr("id", headingId)
                .children(...([node.heading].flat() as any))
              : null,
            h.div
              .attr("cmdk-group-items", "")
              .attr("role", "group")
              .attr("aria-labelledby", node.heading ? headingId : undefined)
              .children(...(ordered(node.nodes).map((child) => render(child, node.id)).filter((c) => c !== undefined) as any))
          )
      }
      case "separator":
        return h.div
          .attr("class", cn("-mx-1 h-px bg-border", node.className))
          .attr("cmdk-separator", "")
          .attr("role", "separator")
      case "empty":
        return h.div
          .attr("class", cn("py-6 text-center text-sm", node.className))
          .attr("cmdk-empty", "")
          .attr("role", "presentation")
          .children(...(node.children as any))
    }
  }

  const rendered = (nodes: ReadonlyArray<CommandNode>, container: string) =>
    ordered(nodes).filter((node) => resolved?.mounted.has(node.id) ?? false).map((node) => render(node, container))

  const compute = (search: string) => {
    const t = known ?? { root: [], list: null }
    return nextDom(t, parts.dom, search, shouldFilter, filter)
  }

  const c: CommandParts<M> = {
    search: parts.search,
    value: selectedValue,
    input: (opts = {}) =>
      h.div
        .attr("class", "flex items-center border-b px-3")
        .attr("cmdk-input-wrapper", "")
        .children(
          Icon(h, Search, { className: "mr-2 h-4 w-4 shrink-0 opacity-50" }),
          parts
            .input(
              h.input
                .attr(
                  "class",
                  cn(
                    "flex h-11 w-full rounded-md bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
                    opts.className
                  )
                )
                .attr("cmdk-input", "")
                .attr("autocomplete", "off")
                .attr("autocorrect", "off")
                .attr("spellcheck", "false")
                .attr("aria-autocomplete", "list")
                .attr("role", "combobox")
                .attr("aria-expanded", "true")
                .attr("aria-controls", `${base}-list`)
                .attr("aria-labelledby", `${base}-label`)
                .attr("aria-activedescendant", selectedId)
                .attr("id", `${base}-input`)
                .attr("type", "text")
                .attr("placeholder", opts.placeholder)
                .value(parts.search),
              compute
            )
        ) as any,
    list: (opts = {}, ...nodes) => {
      const own = nodes.filter(isNode)
      listNodes = own
      return h.div
        .attr("class", cn("max-h-[18.75rem] overflow-y-auto overflow-x-hidden", opts?.className))
        .attr("cmdk-list", "")
        .attr("role", "listbox")
        .attr("tabindex", "-1")
        .attr("aria-activedescendant", selectedId)
        .attr("aria-label", "Suggestions")
        .attr("id", `${base}-list`)
        .children(
          h.div
            .attr("cmdk-list-sizer", "")
            .children(
              ...(nodes.map((child) => (isNode(child) ? undefined : child)).filter((child) => child !== undefined) as any),
              ...(rendered(own, LIST).filter((child) => child !== undefined) as any)
            )
        ) as any
    },
    empty: (opts = {}, ...children) => ({
      kind: "empty",
      id: `empty-${counter++}`,
      className: opts.className,
      children
    }),
    group: (opts, ...nodes) => ({
      kind: "group",
      id: `group-${counter++}`,
      value: opts.value ?? (typeof opts.heading === "string" ? opts.heading.trim() : ""),
      heading: opts.heading,
      forceMount: opts.forceMount === true,
      className: opts.className,
      nodes
    }),
    item: (opts, ...children) => {
      if (opts.onSelect !== undefined) selects.set(opts.value, opts.onSelect)
      return {
        kind: "item",
        id: `item-${counter++}`,
        value: opts.value,
        keywords: opts.keywords ?? [],
        disabled: opts.disabled === true,
        forceMount: opts.forceMount === true,
        className: opts.className,
        children
      }
    },
    separator: (opts = {}) => ({
      kind: "separator",
      id: `separator-${counter++}`,
      alwaysRender: opts.alwaysRender === true,
      className: opts.className
    })
  }
  return {
    parts: c,
    tree,
    renderRoot: (nodes: ReadonlyArray<CommandNode>) => rendered(nodes, ROOT)
  }
}

// -----------------------------------------------------------------------------
// Other shadcn parts
// -----------------------------------------------------------------------------

/** `<CommandShortcut>`. */
const CommandShortcut = <M>(h: Html.H<M>, options: ClassOption = {}) =>
  h.span.attr("class", cn("ml-auto text-xs tracking-widest text-muted-foreground", options.className))

const dialogCommandClass =
  "[&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:font-medium [&_[cmdk-group-heading]]:text-muted-foreground [&_[cmdk-group]:not([hidden])_~[cmdk-group]]:pt-0 [&_[cmdk-group]]:px-2 [&_[cmdk-input-wrapper]_svg]:h-5 [&_[cmdk-input-wrapper]_svg]:w-5 [&_[cmdk-input]]:h-12 [&_[cmdk-item]]:px-2 [&_[cmdk-item]]:py-3 [&_[cmdk-item]_svg]:h-5 [&_[cmdk-item]_svg]:w-5"

export interface CommandDialogOptions<M, C> extends Omit<CommandOptions<M, C>, "className" | "key"> {
  /** Tells two dialogs in one view apart. */
  readonly key?: string | undefined
  readonly open?: boolean | undefined
  readonly defaultOpen?: boolean | undefined
  readonly onOpenChange?: ((open: boolean) => M | undefined) | undefined
}

/**
 * `<CommandDialog>`: a command inside a dialog.
 */
const CommandDialog = <M, C extends View.Content<M, any> | CommandNode>(h: Html.H<M>, options: CommandDialogOptions<M, C>) => {
  const { key, open, defaultOpen, onOpenChange, ...command } = options
  return Dialog(h, {
    ...(key === undefined ? {} : { key }),
    ...(open === undefined ? {} : { open }),
    ...(defaultOpen === undefined ? {} : { defaultOpen }),
    ...(onOpenChange === undefined ? {} : { onOpenChange }),
    view: (d) =>
      h.div
        .style({ display: "contents" })
        .children(
          d.content({ className: "overflow-hidden p-0 shadow-lg" })?.children(
            Command(h, { ...command, key: `${key ?? "command-dialog"}-command`, className: dialogCommandClass })
          )
        )
  })
}

export { Command, CommandDialog, CommandShortcut }
