/**
 * recharts' default tooltip and legend content: `DefaultTooltipContent` (what
 * `<Tooltip>` renders without a `content` prop) and `DefaultLegendContent`
 * (what `<Legend>` renders without one), with the same markup, class names and
 * inline styles. The renderer calls these when `content` is not a function.
 */
import { isNil, isNumber, isNumOrStr } from "./numeric.ts"

type Any = any

const UNITLESS = new Set([
  "animationIterationCount", "aspectRatio", "borderImageOutset", "borderImageSlice", "borderImageWidth", "boxFlex",
  "boxFlexGroup", "boxOrdinalGroup", "columnCount", "columns", "flex", "flexGrow", "flexPositive", "flexShrink",
  "flexNegative", "flexOrder", "gridArea", "gridRow", "gridRowEnd", "gridRowSpan", "gridRowStart", "gridColumn",
  "gridColumnEnd", "gridColumnSpan", "gridColumnStart", "fontWeight", "lineClamp", "lineHeight", "opacity", "order",
  "orphans", "scale", "tabSize", "widows", "zIndex", "zoom", "fillOpacity", "floodOpacity", "stopOpacity",
  "strokeDasharray", "strokeDashoffset", "strokeMiterlimit", "strokeOpacity", "strokeWidth"
])

const hexToRgb = (text: string) =>
  text.replace(/#([0-9a-f]{3}|[0-9a-f]{6})\b/gi, (_, hex: string) => {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex
    return `rgb(${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)})`
  })

/**
 * A React style object (camelCase keys, bare numbers as pixels) as a `style`
 * attribute value, written the way the browser serializes what React sets:
 * `0` is `0px`, a hex color is `rgb(...)` and each declaration ends in `;`.
 */
export const styleText = (style: Record<string, any>): string =>
  Object.entries(style)
    .filter(([, v]) => v !== undefined && v !== null && v !== false && v !== "")
    .map(([k, v]) => {
      const name = k.startsWith("--") ? k : k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
      const value = typeof v === "number" && !UNITLESS.has(k) ? `${v}px` : hexToRgb(String(v))
      return `${name}: ${value};`
    })
    .join(" ")

const clsx = (...parts: Array<unknown>) => parts.filter(Boolean).join(" ")

const build = (h: Any, value: unknown): Any => (typeof value === "function" ? (value as (h: Any) => Any)(h) : value)

/** The renderer's list diff needs real nodes: no empty strings, nulls or `false`. */
const kids = (...xs: Array<unknown>): Array<Any> => xs.flat(Infinity).filter((x) => x !== "" && x !== null && x !== undefined && x !== false)

/** lodash `sortBy(list, iteratee)`: a stable ascending sort by a key or a function. */
const sortBy = <T>(list: ReadonlyArray<T>, iteratee: unknown): Array<T> => {
  const by = typeof iteratee === "function" ? (iteratee as (t: T) => any) : (t: T) => (t as Any)?.[iteratee as string]
  return list
    .map((value, index) => ({ value, index, key: by(value) }))
    .sort((a, b) => {
      if (a.key !== b.key) {
        if (a.key > b.key || a.key === undefined) return 1
        if (a.key < b.key || b.key === undefined) return -1
      }
      return a.index - b.index
    })
    .map((x) => x.value)
}

/** recharts' `getUniqPayload`. */
export const uniqPayload = (payload: ReadonlyArray<Any>, option: unknown, defaultBy: (entry: Any) => unknown): ReadonlyArray<Any> => {
  const by = option === true ? defaultBy : typeof option === "function" ? (option as (entry: Any) => unknown) : null
  if (by === null) return payload
  const seen = new Set<unknown>()
  return payload.filter((entry) => {
    const key = by(entry)
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

const defaultFormatter = (value: Any) =>
  Array.isArray(value) && isNumOrStr(value[0]) && isNumOrStr(value[1]) ? value.join(" ~ ") : value

/** `DefaultTooltipContent`. `props` are the tooltip's props plus `payload`, `label` and `accessibilityLayer`. */
export const renderDefaultTooltipContent = (h: Any, props: Any) => {
  const {
    separator = " : ",
    contentStyle = {},
    itemStyle = {},
    labelStyle = {},
    payload,
    formatter,
    itemSorter,
    wrapperClassName,
    labelClassName,
    label,
    labelFormatter,
    accessibilityLayer = false
  } = props

  const renderItems = () => {
    if (!payload || !payload.length) return null
    const items = (itemSorter ? sortBy(payload, itemSorter) : payload).map((entry: Any, i: number) => {
      if (entry.type === "none") return null
      const finalItemStyle = {
        display: "block",
        paddingTop: 4,
        paddingBottom: 4,
        color: entry.color || "#000",
        ...itemStyle
      }
      const finalFormatter = entry.formatter || formatter || defaultFormatter
      const { value, name } = entry
      let finalValue = value
      let finalName = name
      if (finalFormatter && finalValue != null && finalName != null) {
        const formatted = finalFormatter(value, name, entry, i, payload)
        if (Array.isArray(formatted)) {
          finalValue = formatted[0]
          finalName = formatted[1]
        } else {
          finalValue = formatted
        }
      }
      const named = isNumOrStr(finalName)
      const text = (value: unknown) => (isNil(value) ? [] : [typeof value === "number" ? String(value) : build(h, value)])
      return h.li
        .attrs({ class: "recharts-tooltip-item", style: styleText(finalItemStyle) })
        .key(`tooltip-item-${i}`)
        .children(
          kids(
            named ? h.span.attrs({ class: "recharts-tooltip-item-name" }).children(kids(text(finalName))) : null,
            named ? h.span.attrs({ class: "recharts-tooltip-item-separator" }).children(kids(String(separator))) : null,
            h.span.attrs({ class: "recharts-tooltip-item-value" }).children(kids(text(finalValue))),
            h.span.attrs({ class: "recharts-tooltip-item-unit" }).children(kids(entry.unit || ""))
          )
        )
    })
    return h.ul.attrs({ class: "recharts-tooltip-item-list", style: styleText({ padding: 0, margin: 0 }) }).children(kids(items))
  }

  const finalStyle = {
    margin: 0,
    padding: 10,
    backgroundColor: "#fff",
    border: "1px solid #ccc",
    whiteSpace: "nowrap",
    ...contentStyle
  }
  const finalLabelStyle = { margin: 0, ...labelStyle }
  const hasLabel = !isNil(label)
  let finalLabel = hasLabel ? label : ""
  if (hasLabel && labelFormatter && payload !== undefined && payload !== null) finalLabel = labelFormatter(label, payload)

  return h.div
    .attrs({
      class: clsx("recharts-default-tooltip", wrapperClassName),
      style: styleText(finalStyle),
      ...(accessibilityLayer ? { role: "status", "aria-live": "assertive" } : {})
    })
    .children(
      kids(
        h.p
          .attrs({ class: clsx("recharts-tooltip-label", labelClassName), style: styleText(finalLabelStyle) })
          .children(kids(typeof finalLabel === "function" ? finalLabel(h) : `${finalLabel}`)),
        renderItems()
      )
    )
}

// -----------------------------------------------------------------------------
// Legend
// -----------------------------------------------------------------------------

const SIZE = 32
const RADIAN = Math.PI / 180

type SymbolType = "circle" | "cross" | "diamond" | "square" | "star" | "triangle" | "wye"

/** The area `Symbols` gives d3's symbol for a diameter of `size`. */
const symbolArea = (type: string, size: number) => {
  switch (type) {
    case "cross":
      return (5 * size * size) / 9
    case "diamond":
      return (0.5 * size * size) / Math.sqrt(3)
    case "square":
      return size * size
    case "star": {
      const angle = 18 * RADIAN
      return 1.25 * size * size * (Math.tan(angle) - Math.tan(angle * 2) * Math.pow(Math.tan(angle), 2))
    }
    case "triangle":
      return (Math.sqrt(3) * size * size) / 4
    case "wye":
      return ((21 - 10 * Math.sqrt(3)) * size * size) / 8
    default:
      return (Math.PI * size * size) / 4
  }
}

export interface LegendHooks {
  readonly symbolPath: (type: string, area: number) => string
  /** Turns a spec element a `legendIcon` returns into a builder. */
  readonly resolve: (h: Any, value: unknown) => Any
  /** The message of a legend item event, or `undefined` when nothing listens. */
  readonly event?: ((kind: "click" | "enter" | "leave", index: number) => Any) | undefined
}

const renderLegendIcon = (h: Any, data: Any, inactiveColor: string, hooks: LegendHooks) => {
  const halfSize = SIZE / 2
  const sixthSize = SIZE / 6
  const thirdSize = SIZE / 3
  const color = data.inactive ? inactiveColor : data.color
  if (data.type === "plainline") {
    return h.line.attrs({
      "stroke-width": "4",
      fill: "none",
      stroke: color,
      ...(data.payload?.strokeDasharray === undefined ? {} : { "stroke-dasharray": String(data.payload.strokeDasharray) }),
      x1: "0",
      y1: String(halfSize),
      x2: String(SIZE),
      y2: String(halfSize),
      class: "recharts-legend-icon"
    })
  }
  if (data.type === "line") {
    return h.path.attrs({
      "stroke-width": "4",
      fill: "none",
      stroke: color,
      d: `M0,${halfSize}h${thirdSize}
            A${sixthSize},${sixthSize},0,1,1,${2 * thirdSize},${halfSize}
            H${SIZE}M${2 * thirdSize},${halfSize}
            A${sixthSize},${sixthSize},0,1,1,${thirdSize},${halfSize}`,
      class: "recharts-legend-icon"
    })
  }
  if (data.type === "rect") {
    return h.path.attrs({
      stroke: "none",
      fill: color,
      d: `M0,${SIZE / 8}h${SIZE}v${(SIZE * 3) / 4}h${-SIZE}z`,
      class: "recharts-legend-icon"
    })
  }
  if (data.legendIcon !== undefined && data.legendIcon !== null) {
    // recharts clones the element with the entry's data; a function gets that data.
    const { legendIcon, ...iconProps } = data
    return hooks.resolve(h, typeof legendIcon === "function" ? legendIcon(iconProps) : legendIcon)
  }
  const type: SymbolType | string = data.type ?? "circle"
  return h.path.attrs({
    fill: color,
    cx: String(halfSize),
    cy: String(halfSize),
    class: "recharts-symbols",
    transform: `translate(${halfSize}, ${halfSize})`,
    d: hooks.symbolPath(type, symbolArea(type, SIZE))
  })
}

/**
 * `DefaultLegendContent`. `props` are the legend's props plus `payload`.
 * `onClick`, `onMouseEnter` and `onMouseLeave` props make the item listen
 * (recharts' `adaptEventsOfChild`); `hooks.event` builds the message.
 */
export const renderDefaultLegendContent = (h: Any, props: Any, hooks: LegendHooks) => {
  const { payload, iconSize = 14, layout = "horizontal", align = "center", formatter, inactiveColor = "#ccc" } = props
  if (!payload || !payload.length) return null
  const itemStyle = { display: layout === "horizontal" ? "inline-block" : "block", marginRight: 10 }
  const svgStyle = { display: "inline-block", verticalAlign: "middle", marginRight: 4 }
  const items = payload.map((entry: Any, i: number) => {
    if (entry.type === "none") return null
    const finalFormatter = entry.formatter || formatter
    const className = clsx("recharts-legend-item", `legend-item-${i}`, entry.inactive && "inactive")
    const entryValue = typeof entry.value !== "function" ? entry.value : null
    const color = entry.inactive ? inactiveColor : entry.color
    const text = finalFormatter ? finalFormatter(entryValue, entry, i) : entryValue
    let item = h.li.attrs({ class: className, style: styleText(itemStyle) }).key(`legend-item-${i}`)
    const listen = (prop: string, dom: string, kind: "click" | "enter" | "leave") => {
      if (typeof props[prop] === "function" && hooks.event) item = item.on(dom, () => hooks.event!(kind, i))
    }
    listen("onClick", "click", "click")
    listen("onMouseEnter", "pointerenter", "enter")
    listen("onMouseLeave", "pointerleave", "leave")
    return item
      .children(
        kids(
          h.svg
            .attrs({
              class: "recharts-surface",
              width: String(iconSize),
              height: String(iconSize),
              viewBox: `0 0 ${SIZE} ${SIZE}`,
              style: styleText(svgStyle)
            })
            .children(h.el("title"), h.el("desc"), renderLegendIcon(h, entry, inactiveColor, hooks)),
          h.span
            .attrs({ class: "recharts-legend-item-text", style: styleText({ color }) })
            .children(kids(isNil(text) ? "" : isNumber(text) ? String(text) : build(h, text)))
        )
      )
  })
  return h.ul
    .attrs({
      class: "recharts-default-legend",
      style: styleText({ padding: 0, margin: 0, textAlign: layout === "horizontal" ? align : "left" })
    })
    .children(kids(items))
}
