import { Button } from "@/components/ui/button"
import { Collapsible } from "@/components/ui/collapsible"
import { ChevronsUpDown, Icon } from "@/lib/icons"
import { stateless } from "../demo.ts"

const repo = "rounded-md border px-4 py-3 font-mono text-sm"
const panel =
  "space-y-2 overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up"

export default stateless("CollapsibleDemo", (h) => {
  const section = (
    key: string,
    title: string,
    toggle: string,
    items: ReadonlyArray<string>,
    options: { readonly defaultOpen?: boolean; readonly disabled?: boolean; readonly always?: string }
  ) =>
    Collapsible(h, {
      key,
      ...(options.defaultOpen === undefined ? {} : { defaultOpen: options.defaultOpen }),
      ...(options.disabled === undefined ? {} : { disabled: options.disabled }),
      view: (c) =>
        c.root().class("w-[350px] space-y-2").children(
          h.div.class("flex items-center justify-between space-x-4 px-4").children(
            h.h4.class("text-sm font-semibold").children(title),
            c.trigger(Button(h, { variant: "ghost", size: "sm", className: "w-9 p-0" })).children(
              Icon(h, ChevronsUpDown, { className: "h-4 w-4" }),
              h.span.class("sr-only").children(toggle)
            )
          ),
          options.always === undefined ? undefined : h.div.class(repo).children(options.always),
          c.content().class(panel).children(items.map((item) => h.div.class(repo).children(item)))
        )
    })
  return h.div.class("flex flex-wrap items-start gap-12").children(
    section("repos", "@peduarte starred 3 repositories", "Toggle", ["@radix-ui/colors", "@stitches/react"], {
      always: "@radix-ui/primitives"
    }),
    section("open", "Open on first render", "Toggle open", ["@radix-ui/themes", "@radix-ui/icons"], { defaultOpen: true }),
    section("disabled", "Disabled", "Toggle disabled", ["never shown"], { disabled: true })
  )
})
