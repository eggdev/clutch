import { ShowMore } from "@/components/ui/ix-show-more"
import { stateless } from "../demo.ts"

const paragraph = (n: number) =>
  `${`Section ${n}: the amenity deck is open from sunrise until ten at night, with shaded seating, a grilling area, and clear signage for quiet hours. `}${`Residents can reserve the lounge for gatherings through the front desk, and the fitness room is available around the clock with a key fob. `}${`Packages are held at the leasing office and can be collected during business hours.`}`

export default stateless("IxShowMoreDemo", (h) =>
  h.div.class("flex w-[420px] flex-col gap-8").children(
    ShowMore(h, { key: "guide", label: "Community guide", children: h.p.children(paragraph(1)) }),
    ShowMore(h, { key: "short", label: "Short note", children: h.p.children("Quiet hours begin at ten.") }),
    ShowMore(h, {
      key: "handbook",
      label: "Full handbook",
      lines: 2,
      maxHeight: 120,
      children: [
        h.p.key("a").children(paragraph(1)),
        h.p.key("b").class("mt-2").children(paragraph(2)),
        h.p.key("c").class("mt-2").children(paragraph(3))
      ]
    })
  )
)
