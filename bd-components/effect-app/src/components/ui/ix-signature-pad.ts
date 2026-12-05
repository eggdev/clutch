import { Schema } from "effect"
import { UiSchema, View } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

import { behavior } from "./_motion-small.ts"
import {
  getSignaturePadStrokePath,
  round,
  serializeSignaturePad,
  signaturePadToDataURL,
  signaturePadToSVG,
  type SignaturePadExportOptions,
  type SignaturePadFormat,
  type SignaturePadPoint,
  type SignaturePadPointerType,
  type SignaturePadSizing,
  type SignaturePadStroke
} from "./ix-signature-pad-ink.ts"

// -----------------------------------------------------------------------------
// Data
// -----------------------------------------------------------------------------

const PointSchema = Schema.Tuple([Schema.Number, Schema.Number, Schema.Number])

/** A stroke as Schema data, for models and messages. */
export const SignaturePadStrokeSchema = Schema.Struct({
  points: Schema.Array(PointSchema),
  color: Schema.optional(Schema.String)
})

export const SignaturePadStrokesSchema = Schema.Array(SignaturePadStrokeSchema)

type Strokes = ReadonlyArray<SignaturePadStroke>

const HISTORY_LIMIT = 100

/* Structural, not identity: react-hook-form and other stores hand back a
   deep copy of the value, and identity alone read every copy as an outside
   change and voided undo. First and last point are enough to tell a copy from
   a real edit. */
const sameStrokes = (a: Strokes, b: Strokes) => {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((stroke, index) => {
    const other = b[index]!
    if (stroke === other) return true
    const { points } = stroke
    const last = points.length - 1
    return (
      stroke.color === other.color &&
      points.length === other.points.length &&
      (last < 0 ||
        (points[0]!.join() === other.points[0]!.join() && points[last]!.join() === other.points[last]!.join()))
    )
  })
}

// -----------------------------------------------------------------------------
// State
// -----------------------------------------------------------------------------

const PointerType = Schema.Literals(["mouse", "pen", "touch"])

export const SignaturePadMessage = UiSchema.TaggedEnum({
  /** A stroke began under a pointer. */
  StrokeStarted: { pointerType: Schema.String },
  /** The platform took the pointer back; the stroke is dropped. */
  StrokeDiscarded: {},
  StrokeCommitted: { stroke: SignaturePadStrokeSchema },
  Cleared: {},
  Undone: {},
  Redone: {},
  /** A native form reset restores the default value. */
  ResetRequested: {}
})

export const SignaturePadEvents = UiSchema.TaggedEnum({
  /** `onValueChange`: once per finished stroke, and on clear, undo and redo. */
  ValueChanged: { value: SignaturePadStrokesSchema },
  /** `onStrokeStart`. */
  StrokeStarted: { pointerType: Schema.String },
  /** `onStrokeEnd`. */
  StrokeEnded: { stroke: SignaturePadStrokeSchema }
})

const Sizing = Schema.Literals(["auto", "pressure", "velocity"])
const Format = Schema.Literals(["png", "jpeg", "svg", "json"])

// -----------------------------------------------------------------------------
// The drawing area's behavior
// -----------------------------------------------------------------------------

interface LiveStroke {
  pointerId: number
  pointerType: string
  points: Array<SignaturePadPoint>
  left: number
  top: number
  scaleX: number
  scaleY: number
  time: number
  velocity: number
  size: number
  /* The unsmoothed last position. Streamline trails the pointer, so without
     it a stroke lifted in motion ended short (12px on a fast 200px line). */
  rawX: number
  rawY: number
}

const AreaFields = {
  interactive: Schema.Boolean,
  color: Schema.String,
  minWidth: Schema.Number,
  maxWidth: Schema.Number,
  smoothing: Schema.Number,
  sizing: Sizing,
  pointerTypes: Schema.String,
  canUndo: Schema.Boolean,
  canRedo: Schema.Boolean,
  fieldValue: Schema.String
}

const strokesCanvas = (node: HTMLElement) =>
  node.querySelector<SVGElement>(":scope > svg[data-slot=signature-pad-canvas]")

const focusArea = (node: HTMLElement) => node.focus({ preventScroll: true })

/**
 * The pointer, keyboard and form behavior of the area: draws the live stroke
 * into its last `<path>` on animation frames, reports finished strokes, runs
 * the undo and redo shortcuts and restores the default on a form reset.
 */
const AreaBehavior = behavior(
  "IxSignaturePadArea",
  AreaFields,
  ({ node, args, send }) => {
    const message = (m: unknown) => send(m as never)
    let config = args
    let live: LiveStroke | null = null
    let frame = 0
    let pending = 0

    const input = () => node.querySelector<HTMLInputElement>(":scope > input[type=text][aria-hidden=true]")
    const syncField = () => {
      const field = input()
      if (field !== null) field.value = config.fieldValue
    }
    syncField()

    const paint = () => {
      frame = 0
      const path = strokesCanvas(node)?.lastElementChild
      path?.setAttribute("d", live ? getSignaturePadStrokePath({ points: live.points }) : "")
    }
    const schedulePaint = () => {
      if (!frame) frame = requestAnimationFrame(paint)
    }

    const addSample = (target: LiveStroke, clientX: number, clientY: number, pressure: number, time: number) => {
      const x = (clientX - target.left) * target.scaleX
      const y = (clientY - target.top) * target.scaleY
      target.rawX = x
      target.rawY = y
      const { minWidth, maxWidth, sizing, smoothing } = config
      const usePressure = sizing === "pressure" || (sizing === "auto" && target.pointerType === "pen")
      const pressed = minWidth + (maxWidth - minWidth) * Math.min(pressure, 1)
      const previous = target.points[target.points.length - 1]

      if (!previous) {
        /* A pen at rest is slow, so it starts near full width; at the midpoint
           a tap left a dot a third the weight of the line beside it. */
        target.size = usePressure ? pressed : minWidth + (maxWidth - minWidth) * 0.8
        target.time = time
        target.points.push([round(x), round(y), round(target.size)])
        return
      }

      /* Streamline: each point moves only part of the way toward the pointer. */
      const follow = 1 - smoothing * 0.85
      const sx = previous[0] + (x - previous[0]) * follow
      const sy = previous[1] + (y - previous[1]) * follow
      const distance = Math.hypot(sx - previous[0], sy - previous[1])
      if (distance < 0.75) return

      const speed = distance / Math.max(time - target.time, 1)
      target.velocity = target.velocity * 0.3 + speed * 0.7
      target.time = time
      const wanted = usePressure ? pressed : Math.max(maxWidth / (target.velocity + 1), minWidth)
      target.size += (wanted - target.size) * 0.35
      target.points.push([round(sx), round(sy), round(target.size)])
    }

    /** `commit: false` discards: a pointercancel is the platform taking the pointer back, often a rejected palm. */
    const finish = (pointerId: number, commit = true) => {
      const stroke = live
      if (!stroke || stroke.pointerId !== pointerId) return
      live = null
      cancelAnimationFrame(frame)
      frame = 0
      /* Cleared in the same discrete event that commits the stroke, so the
         committed path paints in this frame and the ink never blinks. */
      strokesCanvas(node)?.lastElementChild?.setAttribute("d", "")
      if (!commit) {
        message(SignaturePadMessage.StrokeDiscarded())
        return
      }
      const last = stroke.points[stroke.points.length - 1]
      if (last && Math.hypot(stroke.rawX - last[0], stroke.rawY - last[1]) >= 0.5) {
        stroke.points.push([round(stroke.rawX), round(stroke.rawY), round(stroke.size)])
      }
      message(
        SignaturePadMessage.StrokeCommitted({
          stroke: config.color === "" ? { points: stroke.points } : { points: stroke.points, color: config.color }
        })
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      const pointerType = event.pointerType as SignaturePadPointerType
      const types = config.pointerTypes === "" ? undefined : config.pointerTypes.split(",")
      if (
        event.defaultPrevented ||
        !config.interactive ||
        event.target !== node ||
        !event.isPrimary ||
        (pointerType === "mouse" && event.button !== 0) ||
        (types && !types.includes(pointerType))
      ) {
        return
      }

      /* A pen landing mid-stroke means the touch stroke was a resting palm. */
      if (live) {
        if (live.pointerType !== "touch" || pointerType !== "pen") return
        live = null
      }

      /* No preventDefault: the native mousedown focuses the area without
         `:focus-visible`, where a scripted focus() lit the keyboard ring on
         every mouse stroke. */
      try {
        node.setPointerCapture(event.pointerId)
      } catch {
        /* Only a pointer that is no longer active refuses capture. */
      }

      const rect = node.getBoundingClientRect()
      const next: LiveStroke = {
        pointerId: event.pointerId,
        pointerType,
        points: [],
        /* The ink layer starts inside the border, and a transformed ancestor
           (a zooming dialog) scales the rect but not the coordinate space. */
        left: rect.left + node.clientLeft * (rect.width / node.offsetWidth || 1),
        top: rect.top + node.clientTop * (rect.height / node.offsetHeight || 1),
        scaleX: rect.width ? node.offsetWidth / rect.width : 1,
        scaleY: rect.height ? node.offsetHeight / rect.height : 1,
        time: event.timeStamp,
        velocity: 0,
        size: 0,
        rawX: 0,
        rawY: 0
      }
      live = next
      addSample(next, event.clientX, event.clientY, event.pressure, event.timeStamp)
      schedulePaint()
      message(SignaturePadMessage.StrokeStarted({ pointerType }))
    }

    const onPointerMove = (event: PointerEvent) => {
      const stroke = live
      if (!stroke || stroke.pointerId !== event.pointerId) return
      /* A fast pen reports several samples per frame; the coalesced list keeps
         curves round instead of cutting across them. */
      const samples = event.getCoalescedEvents?.() ?? []
      for (const sample of samples.length ? samples : [event]) {
        addSample(stroke, sample.clientX, sample.clientY, sample.pressure, sample.timeStamp)
      }
      schedulePaint()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !config.interactive) return
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      /* The physical key when the layout types no Latin letter (Cyrillic,
         Greek, Hebrew), so the shortcut survives a layout switch. */
      const typed = event.key.toLowerCase()
      const key = /^[a-z]$/.test(typed) ? typed : event.code.replace(/^Key/, "").toLowerCase()
      /* Pressed on a pinned control, the action may disable that control
         (Undo at the start of history, Clear or Save on an emptied pad), and
         focus would fall to <body>; it moves to the area instead. */
      const fromControl = event.target !== node
      if (key === "z" && !event.shiftKey && config.canUndo) {
        event.preventDefault()
        message(SignaturePadMessage.Undone())
        if (fromControl) focusArea(node)
      } else if ((key === "y" || (key === "z" && event.shiftKey)) && config.canRedo) {
        event.preventDefault()
        message(SignaturePadMessage.Redone())
        if (fromControl) focusArea(node)
      }
    }

    const listeners: ReadonlyArray<readonly [string, (event: any) => void]> = [
      ["pointerdown", onPointerDown],
      ["pointermove", onPointerMove],
      ["pointerup", (event: PointerEvent) => finish(event.pointerId)],
      ["pointercancel", (event: PointerEvent) => finish(event.pointerId, false)],
      ["lostpointercapture", (event: PointerEvent) => finish(event.pointerId)],
      ["keydown", onKeyDown],
      /* A long press on touch opens the context menu mid-stroke. */
      ["contextmenu", (event: Event) => live && event.preventDefault()],
      /* A failed `required` check focuses the field; hand that to the pad. */
      [
        "focusin",
        (event: FocusEvent) => {
          if (event.target !== node && event.target === input()) focusArea(node)
        }
      ]
    ]
    for (const [name, listener] of listeners) node.addEventListener(name, listener)

    /* Listens on the input's own root (the document, or a shadow root) and asks
       for its form at reset time. The restore waits a task, like a native
       reset's default action, because any listener may still cancel it. */
    const root: Node = node.isConnected ? node.getRootNode() : node.ownerDocument
    const onReset = (event: Event) => {
      const field = input()
      if (field === null || event.target !== field.form) return
      pending = window.setTimeout(() => {
        if (!event.defaultPrevented) message(SignaturePadMessage.ResetRequested())
      })
    }
    root.addEventListener("reset", onReset, true)

    const cleanup = () => {
      for (const [name, listener] of listeners) node.removeEventListener(name, listener)
      root.removeEventListener("reset", onReset, true)
      cancelAnimationFrame(frame)
      window.clearTimeout(pending)
    }
    return Object.assign(cleanup, {
      update: (next: typeof args) => {
        config = next
        syncField()
      }
    })
  },
  { restart: "update" }
)

/**
 * A control that disables itself would strand keyboard focus on `<body>`, so
 * each one hands focus to the area when its own action empties it. Runs in the
 * click, before the render that disables the button, as the original's
 * handler does.
 */
const FocusAreaOnClick = behavior(
  "IxSignaturePadFocusArea",
  { focus: Schema.Boolean },
  ({ node, args }) => {
    let focus = args.focus
    /* On the window's capture phase, ahead of the host's own click handling:
       that handling renders at once and would change `focus` first. */
    const onClick = (event: MouseEvent) => {
      if (!focus || !event.composedPath().includes(node)) return
      const area = node.closest("[data-slot=signature-pad]")?.querySelector<HTMLElement>("[data-slot=signature-pad-area]")
      area?.focus({ preventScroll: true })
    }
    window.addEventListener("click", onClick, true)
    return Object.assign(() => window.removeEventListener("click", onClick, true), {
      update: (next: typeof args) => {
        focus = next.focus
      }
    })
  },
  { restart: "update" }
)

// -----------------------------------------------------------------------------
// The component
// -----------------------------------------------------------------------------

const SignaturePadState = Html.component({
  name: "IxSignaturePad",
  props: Schema.Struct({
    value: Schema.optional(SignaturePadStrokesSchema),
    defaultValue: Schema.optional(SignaturePadStrokesSchema),
    color: Schema.optional(Schema.String),
    minWidth: Schema.Number,
    maxWidth: Schema.Number,
    smoothing: Schema.Number,
    sizing: Sizing,
    pointerTypes: Schema.optional(Schema.Array(PointerType)),
    disabled: Schema.Boolean,
    readOnly: Schema.Boolean,
    name: Schema.optional(Schema.String),
    form: Schema.optional(Schema.String),
    required: Schema.Boolean,
    format: Format,
    statusId: Schema.String
  }),
  model: Schema.Struct({
    strokes: SignaturePadStrokesSchema,
    /** What a form reset restores, as a native field returns to its default. */
    initial: SignaturePadStrokesSchema,
    past: Schema.Array(SignaturePadStrokesSchema),
    future: Schema.Array(SignaturePadStrokesSchema),
    /** The value the history leads to. A value it does not match came from outside, and the history is void. */
    present: SignaturePadStrokesSchema,
    drawing: Schema.Boolean
  }),
  message: SignaturePadMessage,
  events: SignaturePadEvents
}).make({
  init: ($) => {
    return {
      strokes: $.props.defaultValue ?? [],
      initial: $.props.defaultValue ?? [],
      past: [],
      future: [],
      present: $.props.value ?? $.props.defaultValue ?? [],
      drawing: false
    }
  },
  update: {
    StrokeStarted: ($, { pointerType }) =>
      $.evolve({ drawing: true }).emit(SignaturePadEvents.StrokeStarted({ pointerType })),
    StrokeDiscarded: ($) => $.evolve({ drawing: false }),
    StrokeCommitted: ($, { stroke }) => {
      const strokes = $.props.value ?? $.model.strokes
      const synced = sameStrokes($.model.present, strokes)
      const past = synced ? $.model.past : []
      const next = [...strokes, stroke]
      return $.evolve({
        drawing: false,
        strokes: $.props.value === undefined ? next : $.model.strokes,
        past: [...past, strokes].slice(-HISTORY_LIMIT),
        future: [],
        present: next
      }).emit(
        SignaturePadEvents.ValueChanged({ value: next }),
        SignaturePadEvents.StrokeEnded({ stroke })
      )
    },
    Cleared: ($) => {
      const strokes = $.props.value ?? $.model.strokes
      if (strokes.length === 0) return $.model
      const synced = sameStrokes($.model.present, strokes)
      const past = synced ? $.model.past : []
      return $.evolve({
        strokes: $.props.value === undefined ? [] : $.model.strokes,
        past: [...past, strokes].slice(-HISTORY_LIMIT),
        future: [],
        present: []
      }).emit(SignaturePadEvents.ValueChanged({ value: [] }))
    },
    Undone: ($) => {
      const strokes = $.props.value ?? $.model.strokes
      const synced = sameStrokes($.model.present, strokes)
      const past = synced ? $.model.past : []
      const future = synced ? $.model.future : []
      const previous = past[past.length - 1]
      if (!previous) return $.model
      return $.evolve({
        strokes: $.props.value === undefined ? previous : $.model.strokes,
        past: past.slice(0, -1),
        future: [strokes, ...future],
        present: previous
      }).emit(SignaturePadEvents.ValueChanged({ value: previous }))
    },
    Redone: ($) => {
      const strokes = $.props.value ?? $.model.strokes
      const synced = sameStrokes($.model.present, strokes)
      const past = synced ? $.model.past : []
      const future = synced ? $.model.future : []
      const next = future[0]
      if (!next) return $.model
      return $.evolve({
        strokes: $.props.value === undefined ? next : $.model.strokes,
        past: [...past, strokes],
        future: future.slice(1),
        present: next
      }).emit(SignaturePadEvents.ValueChanged({ value: next }))
    },
    ResetRequested: ($) => {
      const strokes = $.props.value ?? $.model.strokes
      if (sameStrokes(strokes, $.model.initial)) return $.model
      const synced = sameStrokes($.model.present, strokes)
      const past = synced ? $.model.past : []
      return $.evolve({
        strokes: $.props.value === undefined ? $.model.initial : $.model.strokes,
        past: [...past, strokes].slice(-HISTORY_LIMIT),
        future: [],
        present: $.model.initial
      }).emit(SignaturePadEvents.ValueChanged({ value: $.model.initial }))
    }
  },
  parts: (p, model) => {
    const strokes = p.props.value ?? model.strokes
    const synced = sameStrokes(model.present, strokes)
    const past = synced ? model.past : []
    const future = synced ? model.future : []
    const interactive = !p.props.disabled && !p.props.readOnly
    const canUndo = past.length > 0
    const canRedo = future.length > 0
    const hasField = p.props.name !== undefined && p.props.name !== ""
    return {
      strokes,
      isEmpty: strokes.length === 0,
      isDrawing: model.drawing,
      canUndo,
      canRedo,
      disabled: p.props.disabled,
      readOnly: p.props.readOnly,
      interactive,
      undoDepth: past.length,
      redoDepth: future.length,
      /** The drawing surface: pointer, keyboard and form behavior. */
      area: p.part("div", (b) =>
        b.onMount(
          AreaBehavior({
            interactive,
            color: p.props.color ?? "",
            minWidth: p.props.minWidth,
            maxWidth: Math.max(p.props.minWidth, p.props.maxWidth),
            smoothing: Math.min(Math.max(p.props.smoothing, 0), 1),
            sizing: p.props.sizing,
            pointerTypes: (p.props.pointerTypes ?? []).join(","),
            canUndo,
            canRedo,
            fieldValue: hasField ? serializeSignaturePad(strokes, p.props.format) : ""
          })
        )),
      clear: p.part("button", (b, focus: boolean) =>
        b.on("click", SignaturePadMessage.Cleared()).onMount(FocusAreaOnClick({ focus }))),
      undo: p.part("button", (b, focus: boolean) =>
        b.on("click", SignaturePadMessage.Undone()).onMount(FocusAreaOnClick({ focus }))),
      redo: p.part("button", (b, focus: boolean) =>
        b.on("click", SignaturePadMessage.Redone()).onMount(FocusAreaOnClick({ focus })))
    }
  }
})

type KitParts = Parameters<Parameters<typeof SignaturePadState>[1]["view"]>[0]

// -----------------------------------------------------------------------------
// Styled parts
// -----------------------------------------------------------------------------

const AREA_BASE_CLASS =
  "relative h-40 w-full overflow-hidden border text-foreground outline-none touch-none select-none [-webkit-touch-callout:none] cursor-crosshair data-disabled:cursor-not-allowed data-disabled:opacity-50 data-readonly:cursor-default"

/* Radius, focus and invalid rings, the same tokens a design system's text
   area uses, so the pad reads as the same kind of control. Every variant
   takes these. */
const AREA_STATE_CLASS =
  "rounded-md transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

/* Kept apart from the rings so a variant's fill never fights them. The
   disabled fill is `data-disabled:`, since a div never matches `:disabled`. */
const AREA_VARIANT_CLASS = {
  default: "border-input bg-transparent shadow-xs data-disabled:bg-muted/50",
  muted: "border-border bg-muted/50",
  ghost: "border-transparent bg-transparent"
}

const CONTROLS_POSITION_CLASS = {
  "top-start": "top-2 start-2",
  "top-end": "top-2 end-2",
  "bottom-start": "bottom-2 start-2",
  "bottom-end": "bottom-2 end-2"
}

type Builder<M, Tag extends "div" | "span" | "svg" | "button" | "input" | "path"> = ReturnType<Html.H<M>[Tag]["attr"]>

export interface SignaturePadParts<M> {
  readonly strokes: Strokes
  readonly isEmpty: boolean
  readonly isDrawing: boolean
  readonly canUndo: boolean
  readonly canRedo: boolean
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly undoDepth: number
  readonly redoDepth: number
  /** The `h` the pad was drawn with, for the controls' icons. */
  readonly h: Html.H<M>
  /** With `crop: false` and no size, these frame the whole area as rendered. */
  readonly toSVG: (options?: SignaturePadExportOptions) => string
  readonly toDataURL: (options?: SignaturePadExportOptions) => string
  readonly serialize: (format?: SignaturePadFormat, options?: SignaturePadExportOptions) => string
  /** `<SignaturePad className>`: the root `<div>`. */
  readonly root: (options?: { readonly className?: string | undefined }) => Builder<M, "div">
  /**
   * `<SignaturePadArea variant>`: the drawing surface. `children` are its
   * overlays (a guide, a placeholder, pinned controls), which sit before the
   * ink as in the original; they must be `pointer-events-none` unless they are
   * controls.
   */
  readonly area: (options?: {
    readonly variant?: keyof typeof AREA_VARIANT_CLASS | undefined
    readonly className?: string | undefined
    readonly label?: string | undefined
    readonly labelledBy?: string | undefined
    readonly describedBy?: string | undefined
    readonly children?: ReadonlyArray<unknown> | undefined
  }) => Builder<M, "div">
  /** `<SignaturePadGuide>`: a dashed signing line with a cross at its start. */
  readonly guide: (options?: {
    readonly className?: string | undefined
    readonly children?: ReadonlyArray<unknown> | undefined
  }) => Builder<M, "div">
  /** `<SignaturePadPlaceholder>`: `null` unless the pad is empty and nobody is drawing. */
  readonly placeholder: (options?: {
    readonly className?: string | undefined
    readonly children?: ReadonlyArray<unknown> | string | undefined
  }) => Builder<M, "div"> | null
  /** `<SignaturePadControls>`: a corner group above the ink. Chain its children. */
  readonly controls: (options?: {
    readonly position?: keyof typeof CONTROLS_POSITION_CLASS | undefined
    readonly className?: string | undefined
  }) => Builder<M, "div">
  /** The state behind `SignaturePadClear`, `Undo` and `Redo`: wraps a `<button>` builder. */
  readonly press: {
    readonly clear: (button: Builder<M, "button">, focus: boolean) => Builder<M, "button">
    readonly undo: (button: Builder<M, "button">, focus: boolean) => Builder<M, "button">
    readonly redo: (button: Builder<M, "button">, focus: boolean) => Builder<M, "button">
  }
}

export interface SignaturePadOptions<M, C> {
  /** Tells two pads in one view apart. */
  readonly key?: string | undefined
  /** Strokes are compared by content, so a copy of the same value keeps undo; a different value from outside clears it. */
  readonly value?: Strokes | undefined
  readonly defaultValue?: Strokes | undefined
  /** Fires once per finished stroke, and on clear, undo and redo. Never per pointer move. */
  readonly onValueChange?: ((value: Strokes) => M | undefined) | undefined
  readonly onStrokeStart?: ((details: { readonly pointerType: string }) => M | undefined) | undefined
  readonly onStrokeEnd?: ((stroke: SignaturePadStroke) => M | undefined) | undefined
  /** Any CSS color. Unset, the ink follows the area's text color, so it tracks the theme. */
  readonly color?: string | undefined
  /** Ink diameter range in CSS pixels. Equal values draw a constant line. */
  readonly minWidth?: number | undefined
  readonly maxWidth?: number | undefined
  /** 0 is raw input; higher trades a little lag for smoother curves. */
  readonly smoothing?: number | undefined
  readonly sizing?: SignaturePadSizing | undefined
  /** Accept only these pointers, e.g. `["pen"]` to ignore a resting palm. */
  readonly pointerTypes?: ReadonlyArray<SignaturePadPointerType> | undefined
  readonly disabled?: boolean | undefined
  readonly readOnly?: boolean | undefined
  /** Submits the signature with a native form under this name. */
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly required?: boolean | undefined
  /** What the form field carries. */
  readonly format?: SignaturePadFormat | undefined
  readonly view: (pad: SignaturePadParts<M>) => C
}

/**
 * A signature pad: the strokes, their undo history and the form field, with
 * the drawing area and its controls composed by the caller.
 *
 * ```ts
 * SignaturePad(h, {
 *   view: (pad) =>
 *     pad.root().children(
 *       pad.area({ children: [pad.guide(), pad.placeholder(), pad.controls().children(SignaturePadClear(h, pad))] })
 *     )
 * })
 * ```
 */
export const SignaturePad = <M, C extends View.Content<M, any>>(h: Html.H<M>, options: SignaturePadOptions<M, C>) => {
  const statusId = h.id("signature-pad-status", options.key)
  const minWidth = options.minWidth ?? 0.8
  const maxWidth = options.maxWidth ?? 3.2
  return SignaturePadState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.value === undefined ? {} : { value: options.value }),
      ...(options.defaultValue === undefined ? {} : { defaultValue: options.defaultValue }),
      ...(options.color === undefined ? {} : { color: options.color }),
      minWidth,
      maxWidth,
      smoothing: options.smoothing ?? 0.5,
      sizing: options.sizing ?? "auto",
      ...(options.pointerTypes === undefined ? {} : { pointerTypes: options.pointerTypes }),
      disabled: options.disabled ?? false,
      readOnly: options.readOnly ?? false,
      ...(options.name === undefined ? {} : { name: options.name }),
      ...(options.form === undefined ? {} : { form: options.form }),
      required: options.required ?? false,
      format: options.format ?? "svg",
      statusId
    },
    onEmit: {
      ValueChanged: ({ value }: { value: Strokes }) => options.onValueChange?.(value),
      StrokeStarted: ({ pointerType }: { pointerType: string }) => options.onStrokeStart?.({ pointerType }),
      StrokeEnded: ({ stroke }: { stroke: SignaturePadStroke }) => options.onStrokeEnd?.(stroke)
    },
    view: (parts: KitParts) => options.view(styledParts(h, parts, options, statusId))
  } as any)
}

const styledParts = <M>(
  h: Html.H<M>,
  parts: KitParts,
  options: SignaturePadOptions<M, any>,
  statusId: string
): SignaturePadParts<M> => {
  const color = options.color
  const statusText = `${parts.isEmpty ? "Empty" : "Signed"}${parts.readOnly ? ", read only" : ""}`
  const hasField = options.name !== undefined && options.name !== ""

  /* With `crop: false` and no size, an export frames the area as rendered. */
  const withAreaFrame = (exportOptions: SignaturePadExportOptions = {}): SignaturePadExportOptions => {
    const area = document.getElementById(statusId)?.parentElement
    if (exportOptions.crop !== false || !area) return exportOptions
    return {
      ...exportOptions,
      width: exportOptions.width ?? area.clientWidth,
      height: exportOptions.height ?? area.clientHeight
    }
  }

  return {
    strokes: parts.strokes,
    isEmpty: parts.isEmpty,
    isDrawing: parts.isDrawing,
    canUndo: parts.canUndo,
    canRedo: parts.canRedo,
    disabled: parts.disabled,
    readOnly: parts.readOnly,
    undoDepth: parts.undoDepth,
    redoDepth: parts.redoDepth,
    h,
    toSVG: (exportOptions) => signaturePadToSVG(parts.strokes, withAreaFrame(exportOptions)),
    toDataURL: (exportOptions) => signaturePadToDataURL(parts.strokes, withAreaFrame(exportOptions)),
    serialize: (format, exportOptions) => serializeSignaturePad(parts.strokes, format, withAreaFrame(exportOptions)),
    root: (rootOptions = {}) =>
      h.div
        .attr("data-slot", "signature-pad")
        .attr("data-empty", parts.isEmpty ? "true" : undefined)
        .attr("data-drawing", parts.isDrawing ? "true" : undefined)
        .attr("data-disabled", parts.disabled ? "true" : undefined)
        .attr("data-readonly", parts.readOnly ? "true" : undefined)
        .attr("class", cn("flex w-full flex-col gap-2", rootOptions.className)) as any,
    area: (areaOptions = {}) => {
      const variant = areaOptions.variant ?? "default"
      const labelled = areaOptions.label ?? areaOptions.labelledBy
      const describedBy = areaOptions.describedBy
      const inputBuilder = hasField
        ? (h.input as any)
          .attr("type", "text")
          .attr("name", options.name)
          .attr("form", options.form)
          .attr("required", options.required === true ? "" : undefined)
          .attr("disabled", parts.disabled ? "" : undefined)
          .attr("tabindex", "-1")
          .attr("aria-hidden", "true")
          .attr("class", "pointer-events-none absolute bottom-0 left-1/2 size-px opacity-0")
        : ""
      return parts.area(
        h.div
          .attr("role", "application")
          .attr("aria-roledescription", "signature pad")
          .attr("aria-label", labelled ? areaOptions.label : "Signature pad")
          .attr("aria-labelledby", areaOptions.labelledBy)
          .attr("aria-disabled", parts.disabled ? "true" : undefined)
          .attr("aria-describedby", describedBy ? `${describedBy} ${statusId}` : statusId)
          .attr("tabindex", parts.disabled || parts.readOnly ? "-1" : "0")
          .attr("data-slot", "signature-pad-area")
          .attr("data-variant", variant)
          .attr("data-empty", parts.isEmpty ? "true" : undefined)
          .attr("data-drawing", parts.isDrawing ? "true" : undefined)
          .attr("data-disabled", parts.disabled ? "true" : undefined)
          .attr("data-readonly", parts.readOnly ? "true" : undefined)
          .attr("class", cn(AREA_BASE_CLASS, AREA_STATE_CLASS, AREA_VARIANT_CLASS[variant], areaOptions.className))
          .children(
            ...((areaOptions.children ?? []) as ReadonlyArray<any>).flat(),
            /* The ink is invisible to assistive tech, so its state is spoken here. */
            h.span.attr("id", statusId).attr("class", "sr-only").children(statusText),
            (h.svg as any)
              .attr("data-slot", "signature-pad-canvas")
              .attr("aria-hidden", "true")
              .attr("class", "pointer-events-none absolute inset-0 size-full overflow-visible")
              .children(
                parts.strokes.map((stroke, index) =>
                  (h.path as any)
                    .key(`stroke-${index}`)
                    .attr("data-slot", "signature-pad-stroke")
                    .attr("d", getSignaturePadStrokePath(stroke))
                    .attr("fill", stroke.color ?? "currentColor")
                ),
                (h.path as any).key("live").attr("fill", color ?? "currentColor")
              ),
            inputBuilder
          )
      ) as any
    },
    guide: (guideOptions = {}) =>
      h.div
        .key("guide")
        .attr("data-slot", "signature-pad-guide")
        .attr("aria-hidden", "true")
        .attr(
          "class",
          cn(
            "text-muted-foreground border-muted-foreground/40 pointer-events-none absolute inset-x-6 bottom-8 flex items-end gap-2 border-b border-dashed pb-1.5 text-xs",
            guideOptions.className
          )
        )
        .children(
          ...(guideOptions.children ?? [
            (h.svg as any)
              .attrs({
                viewBox: "0 0 12 12",
                fill: "none",
                stroke: "currentColor",
                "stroke-width": "1.5",
                "stroke-linecap": "round",
                class: "size-3"
              })
              .children(h.path.attr("d", "M2 2l8 8M10 2l-8 8"))
          ])
        ) as any,
    placeholder: (placeholderOptions = {}) => {
      if (!parts.isEmpty || parts.isDrawing) return null
      const children = placeholderOptions.children ?? "Sign here"
      return h.div
        .key("placeholder")
        .attr("data-slot", "signature-pad-placeholder")
        .attr("aria-hidden", "true")
        .attr(
          "class",
          cn(
            "text-muted-foreground pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center text-sm",
            placeholderOptions.className
          )
        )
        .children(...((typeof children === "string" ? [children] : children) as ReadonlyArray<any>)) as any
    },
    controls: (controlsOptions = {}) => {
      const position = controlsOptions.position ?? "top-end"
      return h.div
        .key("controls")
        .attr("data-slot", "signature-pad-controls")
        .attr("data-position", position)
        .attr(
          "class",
          cn("absolute z-10 flex items-center gap-1", CONTROLS_POSITION_CLASS[position], controlsOptions.className)
        ) as any
    },
    press: {
      clear: (button, focus) => parts.clear(button as any, focus) as any,
      undo: (button, focus) => parts.undo(button as any, focus) as any,
      redo: (button, focus) => parts.redo(button as any, focus) as any
    }
  }
}

export { getSignaturePadStrokePath } from "./ix-signature-pad-ink.ts"
export {
  getSignaturePadBounds,
  serializeSignaturePad,
  signaturePadToBlob,
  signaturePadToDataURL,
  signaturePadToSVG
} from "./ix-signature-pad-ink.ts"
export type {
  SignaturePadExportOptions,
  SignaturePadFormat,
  SignaturePadPoint,
  SignaturePadPointerType,
  SignaturePadSizing,
  SignaturePadStroke
} from "./ix-signature-pad-ink.ts"
