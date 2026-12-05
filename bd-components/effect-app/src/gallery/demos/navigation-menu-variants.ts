import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Html as HtmlRuntime } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuSub,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle
} from "@/components/ui/navigation-menu"

// A controlled menu, a sub menu inside a panel, a right-to-left menu and a
// vertical one: the parts of Radix's navigation menu the shadcn demo does not use.

const Message = UiSchema.TaggedEnum({
  SetValue: { value: Schema.String }
})

const linkClass =
  "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"

const ListItem = <M>(h: Html.H<M>, title: string, href: string, description: string) =>
  h.li.key(title).children(
    NavigationMenuLink(h, { href, className: linkClass }).children(
      h.div.class("text-sm font-medium leading-none").children(title),
      h.p.class("line-clamp-2 text-sm leading-snug text-muted-foreground").children(description)
    )
  )

const panel = <M>(h: Html.H<M>, items: ReadonlyArray<readonly [string, string, string]>) =>
  h.ul.class("grid w-[240px] gap-2 p-3").children(...items.map(([title, href, text]) => ListItem(h, title, href, text)))

const guides = [
  ["Quick start", "#quick-start", "Install and render your first page."],
  ["Concepts", "#concepts", "The ideas behind the library."]
] as const
const reference = [
  ["Components", "#components", "Every part and its options."],
  ["Hooks", "#hooks", "State and effects, as functions."]
] as const

export default HtmlRuntime.component({
  name: "NavigationMenuVariantsDemo",
  model: Schema.Struct({ value: Schema.String }),
  message: Message
}).make({
  init: () => ({ value: "" }),
  update: { SetValue: ($, { value }) => $.evolve({ value }) },
  view: (h, model) =>
    h.div.class("grid grid-cols-2 gap-x-8 gap-y-6").children(
      h.div.key("controlled").class("flex h-[300px] flex-col gap-3").children(
        h.div.class("flex items-center gap-2").children(
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: "guides" })).children("Open guides"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: "reference" })).children("Open reference"),
          Button(h, { variant: "outline", size: "sm" }).on("click", Message.SetValue({ value: "" })).children("Close")
        ),
        h.p.class("text-sm text-muted-foreground").children(`value: ${model.value === "" ? "none" : model.value}`),
        NavigationMenu(h, {
          key: "ctl",
          value: model.value,
          onValueChange: (value) => Message.SetValue({ value }),
          items: [
            NavigationMenuItem({ value: "guides" }, NavigationMenuTrigger({}, "Guides"), NavigationMenuContent({}, panel(h, guides))),
            NavigationMenuItem({ value: "reference" }, NavigationMenuTrigger({}, "Reference"), NavigationMenuContent({}, panel(h, reference))),
            NavigationMenuItem({ value: "blog" }, NavigationMenuLink(h, { href: "#blog", className: navigationMenuTriggerStyle() }).children("Blog"))
          ]
        })
      ),
      h.div.key("sub").class("h-[300px]").children(
        NavigationMenu(h, {
          key: "sub-root",
          items: [
            NavigationMenuItem(
              { value: "products" },
              NavigationMenuTrigger({}, "Products"),
              NavigationMenuContent(
                {},
                h.div.class("relative h-[140px] w-[380px] p-3").children(
                  NavigationMenuSub(h, {
                    key: "products-sub",
                    defaultValue: "hardware",
                    orientation: "vertical",
                    listClassName: "w-28 flex-col items-stretch space-x-0 space-y-1",
                    items: [
                      NavigationMenuItem(
                        { value: "hardware" },
                        NavigationMenuTrigger({}, "Hardware"),
                        NavigationMenuContent(
                          { className: "left-32" },
                          h.ul.class("grid w-[200px] gap-1").children(
                            ListItem(h, "Sensors", "#sensors", "Small and cheap."),
                            ListItem(h, "Gateways", "#gateways", "Bridge to the cloud.")
                          )
                        )
                      ),
                      NavigationMenuItem(
                        { value: "software" },
                        NavigationMenuTrigger({}, "Software"),
                        NavigationMenuContent(
                          { className: "left-32" },
                          h.ul.class("grid w-[200px] gap-1").children(
                            ListItem(h, "Dashboard", "#dashboard", "See every device."),
                            ListItem(h, "Alerts", "#alerts", "Know before they do.")
                          )
                        )
                      )
                    ]
                  })
                )
              )
            ),
            NavigationMenuItem({ value: "pricing" }, NavigationMenuLink(h, { href: "#pricing", className: navigationMenuTriggerStyle() }).children("Pricing"))
          ]
        })
      ),
      h.div.key("rtl").class("h-[300px]").children(
        NavigationMenu(h, {
          key: "rtl-root",
          dir: "rtl",
          items: [
            NavigationMenuItem({ value: "overview" }, NavigationMenuTrigger({}, "Overview"), NavigationMenuContent({}, panel(h, guides))),
            NavigationMenuItem({ value: "guides" }, NavigationMenuTrigger({}, "Guides"), NavigationMenuContent({}, panel(h, reference))),
            NavigationMenuItem({ value: "pricing" }, NavigationMenuLink(h, { href: "#pricing", className: navigationMenuTriggerStyle() }).children("Pricing"))
          ]
        })
      ),
      h.div.key("vertical").class("h-[300px]").children(
        NavigationMenu(h, {
          key: "vertical-root",
          orientation: "vertical",
          listClassName: "flex-col items-start space-x-0 space-y-1",
          indicator: {},
          items: [
            NavigationMenuItem({ value: "overview" }, NavigationMenuTrigger({}, "Overview"), NavigationMenuContent({}, panel(h, guides))),
            NavigationMenuItem({ value: "guides" }, NavigationMenuTrigger({}, "Guides"), NavigationMenuContent({}, panel(h, reference))),
            NavigationMenuItem({ value: "pricing" }, NavigationMenuLink(h, { href: "#pricing", className: navigationMenuTriggerStyle() }).children("Pricing"))
          ]
        })
      )
    )
})
