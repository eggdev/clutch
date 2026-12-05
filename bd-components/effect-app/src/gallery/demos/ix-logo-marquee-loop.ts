import { LogoMarquee, type LogoMarqueeItemOption } from "@/components/ui/ix-logo-marquee"
import { gated } from "../ai-start-gate.ts"

const customers: ReadonlyArray<LogoMarqueeItemOption> = [
  { id: "northwind", label: "Northwind" },
  { id: "acme", label: "Acme" },
  { id: "globex", label: "Globex" },
  { id: "initech", label: "Initech" },
  { id: "umbrella", label: "Umbrella" },
  { id: "hooli", label: "Hooli" },
  { id: "stark", label: "Stark" },
  { id: "wayne", label: "Wayne" },
  { id: "wonka", label: "Wonka" }
]

const press: ReadonlyArray<LogoMarqueeItemOption> = [
  { id: "daily", label: "The Daily", href: "#daily" },
  { id: "weekly", label: "Weekly Review", href: "#weekly" },
  { id: "monthly", label: "Monthly", href: "#monthly" },
  { id: "tribune", label: "Tribune", href: "#tribune" }
]

// The moving loop: the offset runs from mount, so the marquees mount on a
// click and both pages are compared at the same moments after it. The speed
// is a quarter of the default: React starts its loop a frame after the port
// does (state, render, passive effect), and at 44 px/s that frame is 0.7 px of
// text edge on every snap; at 11 px/s it is 0.18 px.
export default gated("IxLogoMarqueeLoopDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    LogoMarquee(h, { key: "customers", items: customers, speed: 11, label: "Customers" }),
    LogoMarquee(h, { key: "press", items: press, direction: "right", gap: 24, speed: 11, label: "Press" })
  )
)
