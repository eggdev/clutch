"use client"
import { useRef, useState } from "react"
import { Lightbox } from "@/components/ui/ix-lightbox"

export default function Demo() {
  const [open, setOpen] = useState(false)
  const origin = useRef<HTMLButtonElement>(null)
  return (
    <div className="flex w-[520px] flex-col gap-4 overflow-hidden [transform:translateZ(0)]">
      <button
        ref={origin}
        id="lightbox-origin"
        type="button"
        aria-label="Open image"
        onClick={() => setOpen(true)}
        className="w-[200px] overflow-hidden rounded-lg border border-border"
      >
        <img src="/ix-blur-a.svg" alt="Gradient poster" width={200} height={125} className="block h-auto w-full" />
      </button>
      <p className="text-sm text-muted-foreground">{open ? "viewer open" : "viewer closed"}</p>
      <Lightbox
        open={open}
        onClose={() => setOpen(false)}
        src="/ix-blur-a.svg"
        alt="Gradient poster"
        caption="Gradient poster, 800 by 500"
        originRef={origin}
        width={800}
        height={500}
      />
    </div>
  )
}
