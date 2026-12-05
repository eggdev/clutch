"use client"
import { Cursor } from "@/components/ui/cursor"

// The typing delay has a random part, so the demo keeps the text short and the
// speed high to finish well inside the screenshot's settle time. The caret
// blinks forever; the screenshot stops that animation in both apps.
export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <Cursor text="Ship it today!" label="Agent" speed={10} delay={0} />
      <Cursor text="Looks good to me" label="Designer" color="oklch(0.6724 0.1308 38.7559)" speed={10} delay={0} />
    </div>
  )
}
