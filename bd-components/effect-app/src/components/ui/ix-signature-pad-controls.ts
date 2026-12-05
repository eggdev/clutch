import type { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"

import { Button } from "./button.ts"
import type { SignaturePadParts } from "./ix-signature-pad.ts"
import type { SignaturePadExportOptions, SignaturePadFormat, SignaturePadStroke } from "./ix-signature-pad-ink.ts"
import { getSignaturePadStrokePath, resolveFrame } from "./ix-signature-pad-ink.ts"

// -----------------------------------------------------------------------------
// Controls
// -----------------------------------------------------------------------------

// The control glyphs are drawn here in currentColor, so the file installs on
// its own and each button's own colour inks them.
const ControlGlyph = <M>(h: Html.H<M>, d: string) =>
  (h.svg as any)
    .attrs({
      viewBox: "0 0 16 16",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.5",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      class: "size-4"
    })
    .children(h.path.attr("d", d))

const EraserGlyph = <M>(h: Html.H<M>) =>
  ControlGlyph(
    h,
    "M6.5 13.5h7M2.75 9.25l5.5-5.5a1.5 1.5 0 0 1 2.12 0l2.38 2.38a1.5 1.5 0 0 1 0 2.12L8.5 12.5h-2.5l-3.25-3.25ZM5.5 6.5l4.5 4.5"
  )
const UndoGlyph = <M>(h: Html.H<M>) => ControlGlyph(h, "M5.5 3 2.5 6l3 3M2.5 6H10a3.5 3.5 0 0 1 0 7H7")
const RedoGlyph = <M>(h: Html.H<M>) => ControlGlyph(h, "M10.5 3l3 3-3 3M13.5 6H6a3.5 3.5 0 0 0 0 7h3")
const SaveGlyph = <M>(h: Html.H<M>) =>
  ControlGlyph(h, "M3 3.5A1.5 1.5 0 0 1 4.5 2h6L13 4.5v8A1.5 1.5 0 0 1 11.5 14h-7A1.5 1.5 0 0 1 3 12.5v-9ZM5.5 2v3h4V2M5 14v-4h6v4")

type ButtonVariant = NonNullable<Parameters<typeof Button>[1]>["variant"]
type ButtonSize = NonNullable<Parameters<typeof Button>[1]>["size"]

export interface SignaturePadControlOptions {
  /** Text or other content in place of the glyph, which also drops the default `aria-label`. */
  readonly children?: ReadonlyArray<unknown> | string | undefined
  readonly variant?: ButtonVariant
  readonly size?: ButtonSize
  readonly className?: string | undefined
  readonly disabled?: boolean | undefined
}

const content = (children: SignaturePadControlOptions["children"]) =>
  typeof children === "string" ? [children] : ((children ?? []) as ReadonlyArray<unknown>)

const control = <M>(
  pad: SignaturePadParts<M>,
  slot: string,
  label: string,
  glyph: (h: Html.H<M>) => any,
  options: SignaturePadControlOptions,
  disabled: boolean
) => {
  const { h } = pad
  return Button(h, {
    variant: options.variant ?? "outline",
    size: options.size ?? "icon",
    ...(options.className === undefined ? {} : { className: options.className }),
    disabled: options.disabled === true || disabled
  })
    .attr("data-slot", slot)
    .attr("aria-label", options.children === undefined ? label : undefined)
    .children(...(options.children === undefined ? [glyph(h)] : content(options.children))) as any
}

/*
 * Each control defaults to an icon button and takes text as `children`. A
 * control that disables itself would strand keyboard focus on `<body>`, so
 * each one hands focus to the area when its own action empties it.
 */
export const SignaturePadClear = <M>(pad: SignaturePadParts<M>, options: SignaturePadControlOptions = {}) =>
  pad.press.clear(
    control(pad, "signature-pad-clear", "Clear signature", EraserGlyph, options, pad.isEmpty || pad.disabled || pad.readOnly),
    true
  )

export const SignaturePadUndo = <M>(pad: SignaturePadParts<M>, options: SignaturePadControlOptions = {}) =>
  pad.press.undo(
    control(pad, "signature-pad-undo", "Undo", UndoGlyph, options, !pad.canUndo || pad.disabled || pad.readOnly),
    pad.undoDepth === 1
  )

export const SignaturePadRedo = <M>(pad: SignaturePadParts<M>, options: SignaturePadControlOptions = {}) =>
  pad.press.redo(
    control(pad, "signature-pad-redo", "Redo", RedoGlyph, options, !pad.canRedo || pad.disabled || pad.readOnly),
    pad.redoDepth === 1
  )

/** Serializes the pad and hands the result to `onSave`. Disabled while the pad is empty. */
export const SignaturePadSave = <M>(
  pad: SignaturePadParts<M>,
  options: SignaturePadControlOptions & {
    readonly format?: SignaturePadFormat | undefined
    readonly exportOptions?: SignaturePadExportOptions | undefined
    readonly onSave?: ((value: string, strokes: ReadonlyArray<SignaturePadStroke>) => M | undefined) | undefined
  } = {}
) =>
  control(pad, "signature-pad-save", "Save signature", SaveGlyph, options, pad.isEmpty || pad.disabled).on(
    "click",
    () => options.onSave?.(pad.serialize(options.format ?? "png", options.exportOptions), pad.strokes)
  )

// -----------------------------------------------------------------------------
// Preview
// -----------------------------------------------------------------------------

/**
 * Saved strokes as an inline SVG cropped to the ink, for lists, receipts and
 * documents. Needs no `SignaturePad` around it and scales with CSS while the
 * ink keeps following `currentColor`.
 */
export const SignaturePadPreview = <M>(
  h: Html.H<M>,
  options: {
    readonly strokes: ReadonlyArray<SignaturePadStroke>
    readonly padding?: number | undefined
    readonly color?: string | undefined
    readonly className?: string | undefined
  }
) => {
  const { strokes, padding = 4, color, className } = options
  if (strokes.length === 0) return null
  const { x, y, width, height } = resolveFrame(strokes, { padding })
  return (h.svg as any)
    .attrs({
      "data-slot": "signature-pad-preview",
      role: "img",
      "aria-label": "Signature",
      viewBox: `${x} ${y} ${width} ${height}`,
      width: String(width),
      height: String(height),
      class: cn("text-foreground h-auto max-w-full", className)
    })
    .children(
      strokes.map((stroke, index) =>
        (h.path as any)
          .key(`preview-${index}`)
          .attrs({ d: getSignaturePadStrokePath(stroke), fill: stroke.color ?? color ?? "currentColor" })
      )
    )
}
