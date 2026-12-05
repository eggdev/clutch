"use client"
import { ShowMore } from "@/components/ui/ix-show-more"

const paragraph = (n: number) =>
  `${`Section ${n}: the amenity deck is open from sunrise until ten at night, with shaded seating, a grilling area, and clear signage for quiet hours. `}${`Residents can reserve the lounge for gatherings through the front desk, and the fitness room is available around the clock with a key fob. `}${`Packages are held at the leasing office and can be collected during business hours.`}`

export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-8">
      <ShowMore label="Community guide">
        <p>{paragraph(1)}</p>
      </ShowMore>
      <ShowMore label="Short note">
        <p>{"Quiet hours begin at ten."}</p>
      </ShowMore>
      <ShowMore label="Full handbook" lines={2} maxHeight={120}>
        <p>{paragraph(1)}</p>
        <p className="mt-2">{paragraph(2)}</p>
        <p className="mt-2">{paragraph(3)}</p>
      </ShowMore>
    </div>
  )
}
