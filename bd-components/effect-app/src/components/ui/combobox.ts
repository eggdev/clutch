import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Check, ChevronsUpDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"
import { Button } from "./button"
import { Command } from "./command"
import { Popover } from "./popover"

// Combobox: the shadcn recipe, a popover with a command inside. Its Command has
// no list (as in the original), so cmdk neither sorts nor selects an item by
// itself: the page shows what matches and nothing more.

export const frameworks = [
  { value: "next.js", label: "Next.js" },
  { value: "sveltekit", label: "SvelteKit" },
  { value: "nuxt.js", label: "Nuxt.js" },
  { value: "remix", label: "Remix" },
  { value: "astro", label: "Astro" }
] as const

const ComboboxMessage = UiSchema.TaggedEnum({
  SetOpen: { open: Schema.Boolean },
  Chose: { value: Schema.String }
})

const ComboboxState = Html.component({
  name: "Combobox",
  props: Schema.Struct({
    options: Schema.Array(Schema.Struct({ value: Schema.String, label: Schema.String })),
    placeholder: Schema.String,
    searchPlaceholder: Schema.String,
    emptyText: Schema.String,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ open: Schema.Boolean, value: Schema.String }),
  message: ComboboxMessage
}).make({
  init: () => ({ open: false, value: "" }),
  update: {
    SetOpen: ($, { open }) => $.evolve({ open }),
    Chose: ($, { value }) => $.evolve({ value: value === $.model.value ? "" : value, open: false })
  },
  view: (h, model) => {
    const { options, placeholder, searchPlaceholder, emptyText, className } = h.props
    return Popover(h, {
      key: "popover",
      open: model.open,
      onOpenChange: (open) => ComboboxMessage.SetOpen({ open }),
      view: (p) =>
        h.div
          .style({ display: "contents" })
          .children(
            p
              .trigger(Button(h, { variant: "outline", className: cn("w-[12.5rem] justify-between", className) }))
              .attr("role", "combobox")
              .attr("aria-expanded", model.open ? "true" : "false")
              .children(
                model.value ? options.find((option) => option.value === model.value)?.label : placeholder,
                Icon(h, ChevronsUpDown, { className: "ml-2 h-4 w-4 shrink-0 opacity-50" })
              ),
            p.content({ className: "w-[12.5rem] p-0" })?.children(
              Command(h, {
                key: "command",
                view: (c) => [
                  c.input({ placeholder: searchPlaceholder }),
                  c.empty({}, emptyText),
                  c.group(
                    {},
                    ...options.map((option) =>
                      c.item(
                        { value: option.value, onSelect: (value) => ComboboxMessage.Chose({ value }) },
                        Icon(h, Check, {
                          className: cn("mr-2 h-4 w-4", model.value === option.value ? "opacity-100" : "opacity-0")
                        }),
                        option.label
                      )
                    )
                  )
                ]
              })
            )
          )
    })
  }
})

export interface ComboboxOptions {
  /** Tells two comboboxes in one view apart. */
  readonly key?: string | undefined
  readonly options: ReadonlyArray<{ readonly value: string; readonly label: string }>
  /** Default `"Select framework..."`. */
  readonly placeholder?: string | undefined
  /** Default `"Search framework..."`. */
  readonly searchPlaceholder?: string | undefined
  /** Default `"No framework found."`. */
  readonly emptyText?: string | undefined
  readonly className?: string | undefined
}

/** A combobox over `options`. */
const Combobox = <M>(h: Html.H<M>, options: ComboboxOptions) =>
  ComboboxState(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      options: options.options,
      placeholder: options.placeholder ?? "Select framework...",
      searchPlaceholder: options.searchPlaceholder ?? "Search framework...",
      emptyText: options.emptyText ?? "No framework found.",
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

/** `ComboboxDemo` of `combobox.tsx`: the framework picker. */
const ComboboxDemo = <M>(h: Html.H<M>, options: { readonly key?: string | undefined } = {}) =>
  Combobox(h, { ...options, options: frameworks })

export { Combobox, ComboboxDemo }
