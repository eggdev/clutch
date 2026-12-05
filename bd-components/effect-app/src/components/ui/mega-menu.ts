import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, type Target, type Transition } from "@/lib/motion"
import { reactTaskCommand } from "@/lib/react-task"
import { installCss } from "./_ai-shared"
import { behavior } from "./_menu-behavior"

/** An inline `style` attribute: the fixed rules, then a first paint's. */
const styled = (base: string, first: Record<string, string>): string =>
  `${base} ${Object.entries(first).map(([name, value]) => `${name}: ${value};`).join(" ")}`.trim()

// Mega Menu: hover a trigger to open a panel of columns. The panel slides in
// and out (motion `AnimatePresence`), the content of the panel slides from
// the side the new trigger is on (`mode="popLayout"`), and an indicator
// follows the active trigger (`layoutId`).

installCss(
  "mega-menu-link-css",
  `.mega-menu-link {
          transition: background-color 0.15s;
        }
        .mega-menu-link:hover {
          background-color: var(--muted);
        }`
)

export interface MegaMenuColumn {
  readonly title: string
  readonly items: ReadonlyArray<string>
}

export interface MegaMenuItem {
  readonly id: string
  readonly label: string
  readonly columns: ReadonlyArray<MegaMenuColumn>
}

const MegaMenuMessage = UiSchema.TaggedEnum({
  /** The pointer entered a trigger or left the menu: applied a task later (`HoverApplied`), as React renders it. */
  Hovered: { id: Schema.String },
  Left: {},
  HoverApplied: { id: Schema.NullOr(Schema.String) },
  LayerExited: { id: Schema.String },
  PanelGone: {}
})

const HoverTask = reactTaskCommand("MegaMenuHoverTask", { id: Schema.NullOr(Schema.String) }, ({ id }) =>
  MegaMenuMessage.HoverApplied({ id }))

const defaults = {
  columnStagger: 0.04,
  indicatorTransition: { type: "spring", stiffness: 500, damping: 35 },
  panelOffsetY: -8,
  panelEnterTransition: { type: "spring", stiffness: 500, damping: 35 },
  panelExitTransition: { duration: 0.15, ease: "easeOut" },
  contentOffsetX: 40,
  contentTransition: { type: "spring", stiffness: 300, damping: 30 },
  columnOffsetY: 8,
  columnTransition: { type: "spring", stiffness: 400, damping: 30 }
} as const

// A layer of the panel's content, one per trigger id. `direction` is the
// direction it entered with: it fixes the layer's first paint.
const Layer = Schema.Struct({ id: Schema.String, direction: Schema.Number })

/**
 * One content layer: `contentVariants` of the original. It enters from
 * `x: direction * offset`, and when it stops being the shown one it leaves
 * to `x: -direction * offset`, using the direction at that moment (motion's
 * `custom`), popped out of the layout (`mode="popLayout"`: absolute, at the
 * size and place it had).
 */
const LayerMotion = behavior(
  "MegaMenuLayer",
  {
    id: Schema.String,
    present: Schema.Boolean,
    direction: Schema.Number,
    offset: Schema.Number,
    spec: Schema.String
  },
  ({ args, node, send }) => {
    const transition = JSON.parse(args.spec) as Transition
    let present = args.present
    let generation = 0
    let controls = animate(node, { opacity: 0, x: args.direction ? args.direction * args.offset : 0 } as any, {
      duration: 0
    } as never)
    controls = animate(node, { opacity: 1, x: 0 } as any, transition as never)
    const cleanup = () => controls.stop()
    cleanup.update = (next: typeof args) => {
      if (present && !next.present) {
        present = false
        const id = ++generation
        // popLayout: measure, then take the layer out of the flow.
        const width = node.offsetWidth
        const height = node.offsetHeight
        const top = node.offsetTop
        const left = node.offsetLeft
        node.style.setProperty("position", "absolute", "important")
        node.style.setProperty("width", `${width}px`, "important")
        node.style.setProperty("height", `${height}px`, "important")
        node.style.setProperty("top", `${top}px`, "important")
        node.style.setProperty("left", `${left}px`, "important")
        controls.stop()
        controls = animate(
          node,
          { opacity: 0, x: next.direction ? next.direction * -next.offset : 0 } as any,
          transition as never
        )
        controls.finished.then(
          () => {
            if (id === generation && !present) send(MegaMenuMessage.LayerExited({ id: next.id }))
          },
          () => undefined
        )
      } else if (!present && next.present) {
        present = true
        generation++
        for (const name of ["position", "width", "height", "top", "left"]) node.style.removeProperty(name)
        controls.stop()
        controls = animate(node, { opacity: 1, x: 0 } as any, transition as never)
      }
    }
    return cleanup
  },
  { restart: "update" }
)

const MegaMenuState = Html.component({
  name: "MegaMenu",
  props: Schema.Struct({
    items: Schema.Array(
      Schema.Struct({
        id: Schema.String,
        label: Schema.String,
        columns: Schema.Array(Schema.Struct({ title: Schema.String, items: Schema.Array(Schema.String) }))
      })
    ),
    columnStagger: Schema.Number,
    indicatorTransition: Schema.Unknown,
    panelOffsetY: Schema.Number,
    panelEnterTransition: Schema.Unknown,
    panelExitTransition: Schema.Unknown,
    contentOffsetX: Schema.Number,
    contentTransition: Schema.Unknown,
    columnOffsetY: Schema.Number,
    columnTransition: Schema.Unknown
  }),
  model: Schema.Struct({
    // `activeMenu`, `direction`
    active: Schema.NullOr(Schema.String),
    direction: Schema.Number,
    // The last trigger that was active: the panel keeps its content while it
    // leaves.
    shown: Schema.NullOr(Schema.String),
    // The layers drawn: `shown`, and the ones still on their way out.
    layers: Schema.Array(Layer)
  }),
  message: MegaMenuMessage
}).make({
  init: () => ({ active: null, direction: 0, shown: null, layers: [] }),
  update: {
    Hovered: ($, { id }) => $.run(HoverTask.make({ id })),
    Left: ($) => $.run(HoverTask.make({ id: null })),
    HoverApplied: ($, { id }) => {
      if (id === null) return $.evolve({ direction: 0, active: null })
      const { active, layers } = $.model
      let direction = 0
      if (active !== null && active !== id) {
        const oldIdx = $.props.items.findIndex((n) => n.id === active)
        const newIdx = $.props.items.findIndex((n) => n.id === id)
        direction = newIdx > oldIdx ? 1 : -1
      }
      return $.evolve({
        active: id,
        direction,
        shown: id,
        layers: layers.some((layer) => layer.id === id) ? layers : [...layers, { id, direction }]
      })
    },
    LayerExited: ($, { id }) =>
      $.model.shown === id ? $.model : $.evolve({ layers: $.model.layers.filter((layer) => layer.id !== id) }),
    PanelGone: ($) => ($.model.active === null ? $.evolve({ shown: null, layers: [] }) : $.model)
  },
  view: (h, model) => {
    const { items, columnStagger, panelOffsetY, contentOffsetX, columnOffsetY } = h.props
    const indicatorTransition = h.props.indicatorTransition as Transition
    const panelEnterTransition = h.props.panelEnterTransition as Transition
    const panelExitTransition = h.props.panelExitTransition as Transition
    const contentTransition = h.props.contentTransition as Transition
    const columnTransition = h.props.columnTransition as Transition
    const { active } = model
    const open = active !== null
    const rotate = (id: string): Target => ({ rotate: active === id ? 180 : 0 })
    const chevron = (id: string) => {
      const options = { animate: rotate(id), transition: { type: "spring", stiffness: 500, damping: 30 } as Transition }
      return (h.svg as any)
        .attrs({ width: "10", height: "6", viewBox: "0 0 10 6", fill: "none" })
        .style({ ...firstStyle(options), "margin-left": "6px" })
        .onMount(motion(options))
        .children(
          h.path.attrs({
            d: "M1 1l4 4 4-4",
            stroke: "currentColor",
            "stroke-width": "1.5",
            "stroke-linecap": "round",
            "stroke-linejoin": "round"
          })
        )
    }
    const indicator = { layoutId: "mega-menu-indicator", transition: indicatorTransition }
    const panelOptions = presence({
      present: open,
      initial: { opacity: 0, y: panelOffsetY },
      animate: { opacity: 1, y: 0 },
      exit: { opacity: 0, y: panelOffsetY },
      transition: panelEnterTransition,
      exitTransition: panelExitTransition,
      style: {
        position: "absolute",
        top: "100%",
        left: "0px",
        right: "0px",
        "z-index": "50",
        "background-color": "var(--card)",
        border: "1px solid var(--border)",
        "border-radius": "12px",
        padding: "24px",
        "transform-origin": "top center",
        overflow: "hidden",
        "will-change": "transform, opacity",
        "box-shadow": "0 12px 40px rgba(0, 0, 0, 0.35)"
      }
    })
    const itemById = (id: string) => items.find((item) => item.id === id)
    return h.div
      .attr("style", "display: flex; justify-content: center; align-items: flex-start; width: 100%;")
      .children(
        h.div
          .attr("style", "position: relative; width: 100%; padding-bottom: 8px;")
          .on("pointerleave", MegaMenuMessage.Left())
          .children(
            h.nav
              .attr(
                "style",
                "display: flex; gap: 2px; padding: 6px; background-color: var(--background); border: 1px solid var(--border); border-radius: 12px;"
              )
              .children(
                items.map((item) =>
                  h.button
                    .key(item.id)
                    .on("pointerenter", MegaMenuMessage.Hovered({ id: item.id }))
                    .attr(
                      "style",
                      `position: relative; flex: 1; padding: 10px 16px; font-size: 14px; font-weight: 500; font-family: inherit; border: none; background: none; cursor: pointer; transition: color 0.2s; color: ${
                        active === item.id ? "var(--foreground)" : "var(--muted-foreground)"
                      };`
                    )
                    .children(
                      active === item.id
                        ? h.div
                          .attr("style", "position: absolute; inset: 2px; border-radius: 8px; background-color: var(--muted);")
                          .onMount(motion(indicator))
                        : null,
                      h.span
                        .attr("style", "position: relative; z-index: 1; display: inline-flex; align-items: center;")
                        .children(item.label, chevron(item.id))
                    )
                )
              ),
            Presence(h, {
              key: h.id("mega-menu-panel"),
              props: panelOptions,
              onEmit: { ExitComplete: () => MegaMenuMessage.PanelGone() },
              view: (panel: any) =>
                panel.element(h.div)?.children(
                  model.layers.map((layer) => {
                    const item = itemById(layer.id)
                    if (item === undefined) return null
                    const enterX = layer.direction ? layer.direction * contentOffsetX : 0
                    return h.div
                      .key(layer.id)
                      .attr(
                        "style",
                        styled(
                          "display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; will-change: transform, opacity;",
                          firstStyle({ initial: { opacity: 0, x: enterX }, animate: { opacity: 1, x: 0 } })
                        )
                      )
                      .onMount(
                        LayerMotion({
                          id: layer.id,
                          present: model.shown === layer.id,
                          direction: model.direction,
                          offset: contentOffsetX,
                          spec: JSON.stringify(contentTransition)
                        })
                      )
                      .children(
                        item.columns.map((col, i) => {
                          const options = {
                            initial: { opacity: 0, y: layer.direction ? 0 : columnOffsetY },
                            animate: { opacity: 1, y: 0 },
                            transition: { ...columnTransition, delay: i * columnStagger } as Transition
                          }
                          return h.div
                            .key(col.title)
                            .attr("style", styled("will-change: transform, opacity;", firstStyle(options)))
                            .onMount(motion(options))
                            .children(
                              h.div
                                .attr(
                                  "style",
                                  "font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted-foreground); padding: 0 10px 12px;"
                                )
                                .children(col.title),
                              col.items.map((link) =>
                                h.div
                                  .key(link)
                                  .attr("class", "mega-menu-link")
                                  .attr("style", "font-size: 14px; color: var(--foreground); padding: 8px 10px; border-radius: 6px; cursor: pointer;")
                                  .children(link)
                              )
                            )
                        })
                      )
                  })
                )
            })
          )
      )
  }
})

export interface MegaMenuOptions {
  /** Tells two menus in one view apart. */
  readonly key?: string | undefined
  readonly items: ReadonlyArray<MegaMenuItem>
  readonly columnStagger?: number | undefined
  readonly indicatorTransition?: Transition | undefined
  readonly panelOffsetY?: number | undefined
  readonly panelEnterTransition?: Transition | undefined
  readonly panelExitTransition?: Transition | undefined
  readonly contentOffsetX?: number | undefined
  readonly contentTransition?: Transition | undefined
  readonly columnOffsetY?: number | undefined
  readonly columnTransition?: Transition | undefined
}

/**
 * ```ts
 * MegaMenu(h, { items: [{ id: "products", label: "Products", columns: [{ title: "Build", items: ["API"] }] }] })
 * ```
 */
const MegaMenu = <M>(h: Html.H<M>, options: MegaMenuOptions) =>
  MegaMenuState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      items: options.items.map((item) => ({
        id: item.id,
        label: item.label,
        columns: item.columns.map((column) => ({ title: column.title, items: [...column.items] }))
      })),
      columnStagger: options.columnStagger ?? defaults.columnStagger,
      indicatorTransition: options.indicatorTransition ?? defaults.indicatorTransition,
      panelOffsetY: options.panelOffsetY ?? defaults.panelOffsetY,
      panelEnterTransition: options.panelEnterTransition ?? defaults.panelEnterTransition,
      panelExitTransition: options.panelExitTransition ?? defaults.panelExitTransition,
      contentOffsetX: options.contentOffsetX ?? defaults.contentOffsetX,
      contentTransition: options.contentTransition ?? defaults.contentTransition,
      columnOffsetY: options.columnOffsetY ?? defaults.columnOffsetY,
      columnTransition: options.columnTransition ?? defaults.columnTransition
    }
  })

export { MegaMenu }
