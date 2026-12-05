"use client"
import { useRef } from "react"

import { ReadingProgress } from "@/components/ui/ix-reading-progress"

const paragraphs = Array.from(
  { length: 14 },
  (_, i) =>
    `Paragraph ${i + 1}. The quick brown fox jumps over the lazy dog while the reader scrolls on, one line at a time, through a long passage of text.`
)

export default function Demo() {
  const scroller = useRef<HTMLDivElement>(null)
  return (
    <div className="flex w-[420px] flex-col gap-4">
      <ReadingProgress scroller={scroller} words={440} />
      <ReadingProgress scroller={scroller} />
      <div
        ref={scroller}
        id="reader"
        tabIndex={0}
        role="region"
        aria-label="Article"
        className="h-48 overflow-y-auto rounded-md border border-border p-3 text-sm"
      >
        {paragraphs.map((text, i) => (
          <p key={i} className="mb-3">{text}</p>
        ))}
      </div>
    </div>
  )
}
