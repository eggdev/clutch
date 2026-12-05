import { HoverCard } from "@/components/ui/hover-card"
import { stateless } from "../demo.ts"

const link = "text-sm font-medium underline underline-offset-4"

export default stateless("HoverCardDemo", (h) =>
  h.div.class("ml-64 flex flex-col gap-32 pt-32").children(
    h.div.class("flex gap-16").children(
      HoverCard(h, {
        key: "nextjs",
        view: (c) =>
          h.span.style({ display: "contents" }).children(
            c.trigger(h.a.attrs({ href: "#nextjs", class: link })).children("@nextjs"),
            c.content({ className: "w-80" })?.children(
              h.div.class("space-y-1").children(
                h.h4.class("text-sm font-semibold").children("@nextjs"),
                h.p.class("text-sm").children("The React Framework, created and maintained by @vercel."),
                h.div.class("text-xs text-muted-foreground").children("Joined December 2021")
              )
            )
          )
      }),
      HoverCard(h, {
        key: "right",
        side: "right",
        align: "start",
        view: (c) =>
          h.span.style({ display: "contents" }).children(
            c.trigger(h.a.attrs({ href: "#right", class: link })).children("Right card"),
            c.content({ className: "w-56" })?.children(
              h.p.class("text-sm").children("Placed to the right, aligned to the start.")
            )
          )
      }),
      HoverCard(h, {
        key: "instant",
        side: "top",
        openDelay: 0,
        closeDelay: 0,
        view: (c) =>
          h.span.style({ display: "contents" }).children(
            c.trigger(h.a.attrs({ href: "#instant", class: link })).children("Instant card"),
            c.content({ className: "w-56" })?.children(h.p.class("text-sm").children("No delays, above the link."))
          )
      })
    )
  )
)
