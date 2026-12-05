"use client"
import { useRef, useState } from "react"
import { ScrollSpy } from "@/components/ui/ix-scroll-spy"

const sections = [
  { id: "spy-overview", label: "Overview" },
  { id: "spy-features", label: "Features" },
  { id: "spy-pricing", label: "Pricing" },
  { id: "spy-reviews", label: "Reviews" },
  { id: "spy-faq", label: "FAQ" },
]

const copy =
  "Each section is tall enough that the strip above has to follow the scroll position. The line that picks the active section moves down the container as it scrolls, so the last section can become active even when it is shorter than the container."

export default function Demo() {
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState("none")
  return (
    <div className="flex w-[560px] flex-col gap-4">
      <ScrollSpy sections={sections} root={root} offset={24} onChange={setActive} />
      <div
        ref={root}
        id="spy-root"
        tabIndex={0}
        className="h-[300px] overflow-y-auto rounded-lg border border-border p-4"
      >
        {sections.map((section) => (
          <section key={section.id} id={section.id} className="mb-6 h-[200px] outline-none">
            <h2 className="mb-2 text-base font-medium">{section.label}</h2>
            <p className="text-sm text-muted-foreground">{copy}</p>
          </section>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{`Active: ${active}`}</p>
    </div>
  )
}
