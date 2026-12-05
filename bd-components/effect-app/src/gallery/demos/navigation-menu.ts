import { stateless } from "../demo"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle
} from "@/components/ui/navigation-menu"
import type { Html } from "effect/ui/html"

const components = [
  { title: "Alert Dialog", href: "#alert-dialog", description: "A modal dialog that interrupts the user with important content and expects a response." },
  { title: "Hover Card", href: "#hover-card", description: "For sighted users to preview content available behind a link." },
  { title: "Progress", href: "#progress", description: "Displays an indicator showing the completion progress of a task, typically displayed as a progress bar." },
  { title: "Scroll-area", href: "#scroll-area", description: "Visually or semantically separates content." },
  { title: "Tabs", href: "#tabs", description: "A set of layered sections of content, known as tab panels, that are displayed one at a time." },
  { title: "Tooltip", href: "#tooltip", description: "A popup that displays information related to an element when the element receives keyboard focus or the mouse hovers over it." }
]

const ListItem = <M>(h: Html.H<M>, options: { readonly title: string; readonly href: string }, description: string) =>
  h.li.key(options.title).children(
    NavigationMenuLink(h, {
      href: options.href,
      className:
        "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground"
    }).children(
      h.div.class("text-sm font-medium leading-none").children(options.title),
      h.p.class("line-clamp-2 text-sm leading-snug text-muted-foreground").children(description)
    )
  )

export default stateless("NavigationMenuDemo", (h) =>
  h.div.class("h-[420px]").children(
    NavigationMenu(h, {
      key: "main",
      indicator: {},
      items: [
        NavigationMenuItem(
          { value: "getting-started" },
          NavigationMenuTrigger({}, "Getting started"),
          NavigationMenuContent(
            {},
            h.ul.class("grid gap-3 p-6 md:w-[400px] lg:w-[500px] lg:grid-cols-[.75fr_1fr]").children(
              h.li.key("featured").class("row-span-3").children(
                NavigationMenuLink(h, {
                  href: "#home",
                  className:
                    "flex h-full w-full select-none flex-col justify-end rounded-md bg-gradient-to-b from-muted/50 to-muted p-6 no-underline outline-none focus:shadow-md"
                }).children(
                  h.div.class("mb-2 mt-4 text-lg font-medium").children("shadcn/ui"),
                  h.p
                    .class("text-sm leading-tight text-muted-foreground")
                    .children("Beautifully designed components built with Radix UI and Tailwind CSS.")
                )
              ),
              ListItem(h, { href: "#docs", title: "Introduction" }, "Re-usable components built using Radix UI and Tailwind CSS."),
              ListItem(h, { href: "#docs/installation", title: "Installation" }, "How to install dependencies and structure your app."),
              ListItem(h, { href: "#docs/primitives/typography", title: "Typography" }, "Styles for headings, paragraphs, lists...etc")
            )
          )
        ),
        NavigationMenuItem(
          { value: "components" },
          NavigationMenuTrigger({}, "Components"),
          NavigationMenuContent(
            {},
            h.ul
              .class("grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px]")
              .children(...components.map((component) => ListItem(h, component, component.description)))
          )
        ),
        NavigationMenuItem(
          { value: "documentation" },
          NavigationMenuLink(h, { href: "#documentation", className: navigationMenuTriggerStyle() }).children("Documentation")
        )
      ]
    })
  ))
