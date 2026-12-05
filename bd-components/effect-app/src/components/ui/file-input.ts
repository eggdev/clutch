import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { FileText, Icon, Upload, X } from "@/lib/icons"
import { cn } from "@/lib/utils"

// File Input: drag-and-drop file upload. Clicking the zone opens the browser's
// file chooser; dropped or chosen files join the list (`multiple`) or replace
// it, and files over `maxSize` are left out.

const FileMessage = UiSchema.TaggedEnum({
  DraggedOver: {},
  DragLeft: {},
  Added: { files: Schema.Array(Schema.File) },
  Removed: { index: Schema.Number }
})

const FileEvents = UiSchema.TaggedEnum({
  Changed: { files: Schema.Array(Schema.File) }
})

/**
 * The zone's click, `dragover`, `dragleave` and `drop`, and the hidden input's
 * `change`: `onClick={() => !disabled && inputRef.current?.click()}`,
 * `onDragOver` (cancel, then `isDragging` unless disabled), `onDragLeave`,
 * `onDrop` (cancel, then add the files unless disabled).
 */
const FileZone = Mount.makeStream(
  "FileInputZone",
  { args: { disabled: Schema.Boolean } },
  (node: unknown, first, changes) =>
    Stream.callback<typeof FileMessage.Type>((queue) =>
      Effect.gen(function*() {
        if (!(node instanceof HTMLElement)) return
        const zone: HTMLElement = node
        let disabled = first.disabled
        const send = (message: typeof FileMessage.Type) => Queue.offerUnsafe(queue, message)
        const input = () => zone.querySelector<HTMLInputElement>("input[type=file]")
        const onClick = () => {
          if (!disabled) input()?.click()
        }
        const onDragOver = (event: DragEvent) => {
          event.preventDefault()
          if (!disabled) send(FileMessage.DraggedOver())
        }
        const onDragLeave = () => send(FileMessage.DragLeft())
        const onDrop = (event: DragEvent) => {
          event.preventDefault()
          send(FileMessage.DragLeft())
          if (!disabled) send(FileMessage.Added({ files: Array.from(event.dataTransfer?.files ?? []) }))
        }
        const onChange = (event: Event) => {
          if (event.target === input()) send(FileMessage.Added({ files: Array.from(input()?.files ?? []) }))
        }
        const listeners: ReadonlyArray<readonly [string, EventListener]> = [
          ["click", onClick],
          ["dragover", onDragOver as EventListener],
          ["dragleave", onDragLeave],
          ["drop", onDrop as EventListener],
          ["change", onChange]
        ]
        yield* Effect.acquireRelease(
          Effect.sync(() => {
            for (const [name, listener] of listeners) zone.addEventListener(name, listener)
          }),
          () =>
            Effect.sync(() => {
              for (const [name, listener] of listeners) zone.removeEventListener(name, listener)
            })
        )
        yield* Effect.forkScoped(
          Stream.runForEach(changes, (next) =>
            Effect.sync(() => {
              disabled = next.disabled
            })
          )
        )
      })
    )
)

const FileInputState = Html.component({
  name: "FileInput",
  props: Schema.Struct({
    accept: Schema.optional(Schema.String),
    multiple: Schema.Boolean,
    disabled: Schema.Boolean,
    /** In bytes. */
    maxSize: Schema.optional(Schema.Number),
    className: Schema.optional(Schema.String),
    attrs: Schema.Record(Schema.String, Schema.String)
  }),
  model: Schema.Struct({ isDragging: Schema.Boolean, files: Schema.Array(Schema.File) }),
  message: FileMessage,
  events: FileEvents
}).make({
  init: () => ({ isDragging: false, files: [] }),
  update: {
    DraggedOver: ($) => ($.model.isDragging ? $.model : $.evolve({ isDragging: true })),
    DragLeft: ($) => ($.model.isDragging ? $.evolve({ isDragging: false }) : $.model),
    Added: ($, { files }) => {
      const { maxSize, multiple } = $.props
      const filtered = maxSize ? files.filter((f) => f.size <= maxSize) : files
      const updated = multiple ? [...$.model.files, ...filtered] : filtered
      return $.evolve({ files: updated }).emit(FileEvents.Changed({ files: updated }))
    },
    Removed: ($, { index }) => {
      const updated = $.model.files.filter((_, i) => i !== index)
      return $.evolve({ files: updated }).emit(FileEvents.Changed({ files: updated }))
    }
  },
  view: (h, model) => {
    const { accept, multiple, disabled, maxSize, className, attrs } = h.props
    const root = Object.entries(attrs).reduce(
      (builder, [name, value]) => builder.attr(name, value),
      h.div.attr("class", cn("flex flex-col gap-3", className))
    )
    return root.children(
      h.div
        .attr(
          "class",
          cn(
            "flex flex-col items-center justify-center gap-3 rounded-[0.75rem] border border-dashed border-border p-8",
            "transition duration-base cursor-pointer",
            model.isDragging && "border-primary bg-primary/5",
            !model.isDragging && "hover:border-foreground/30 hover:bg-secondary/30",
            disabled && "opacity-50 cursor-not-allowed"
          )
        )
        .onMount(FileZone({ disabled }))
        .children(
          h.div
            .attr("class", "flex h-10 w-10 items-center justify-center rounded-[0.625rem] bg-secondary")
            .children(Icon(h, Upload, { className: "h-5 w-5 text-muted-foreground" })),
          h.div.attr("class", "text-center").children(
            h.p.attr("class", "text-sm font-medium text-foreground").children("Click to upload or drag and drop"),
            accept ? h.p.attr("class", "mt-0.5 text-xs text-muted-foreground").children(accept) : null,
            maxSize
              ? h.p.attr("class", "mt-0.5 text-xs text-muted-foreground").children(`Max ${Math.round(maxSize / 1024 / 1024)}MB`)
              : null
          ),
          h.input
            .attr("type", "file")
            .attr("accept", accept)
            .attr("multiple", multiple ? "" : undefined)
            .attr("disabled", disabled ? "" : undefined)
            .attr("class", "hidden")
        ),
      model.files.length > 0
        ? h.div.attr("class", "flex flex-col gap-2").children(
          ...model.files.map((file, i) =>
            h.div
              .key(String(i))
              .attr("class", "flex items-center gap-3 rounded-[0.625rem] border border-border bg-background px-3 py-2")
              .children(
                Icon(h, FileText, { className: "h-4 w-4 shrink-0 text-muted-foreground" }),
                h.div.attr("class", "flex-1 min-w-0").children(
                  h.p.attr("class", "truncate text-sm text-foreground").children(file.name),
                  h.p.attr("class", "text-xs text-muted-foreground").children(`${(file.size / 1024).toFixed(1)} KB`)
                ),
                h.button
                  .attr("type", "button")
                  .attr("class", "text-muted-foreground hover:text-foreground")
                  .on("click", FileMessage.Removed({ index: i }))
                  .children(Icon(h, X, { className: "h-4 w-4" }))
              )
          )
        )
        : null
    )
  }
})

export interface FileInputOptions<M> {
  /** Tells two inputs in one view apart. */
  readonly key?: string | undefined
  readonly accept?: string | undefined
  readonly multiple?: boolean | undefined
  /** The whole list after every change. */
  readonly onFileChange?: ((files: Array<File>) => M | undefined) | undefined
  readonly disabled?: boolean | undefined
  /** In bytes. */
  readonly maxSize?: number | undefined
  readonly className?: string | undefined
  /** Other attributes for the root `<div>`. */
  readonly attrs?: Readonly<Record<string, string>> | undefined
}

/**
 * ```ts
 * FileInput(h, { key: "docs", multiple: true, accept: ".pdf", maxSize: 5 * 1024 * 1024 })
 * ```
 */
const FileInput = <M>(h: Html.H<M>, options: FileInputOptions<M> = {}) =>
  FileInputState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      ...(options.accept === undefined ? {} : { accept: options.accept }),
      multiple: options.multiple === true,
      disabled: options.disabled === true,
      ...(options.maxSize === undefined ? {} : { maxSize: options.maxSize }),
      ...(options.className === undefined ? {} : { className: options.className }),
      attrs: options.attrs ?? {}
    },
    onEmit: { Changed: ({ files }) => options.onFileChange?.([...files]) }
  })

export { FileInput }
