import { ReadingProgress } from "@/components/ui/ix-reading-progress"
import { stateless } from "../demo.ts"

const paragraphs = Array.from(
  { length: 14 },
  (_, i) =>
    `Paragraph ${i + 1}. The quick brown fox jumps over the lazy dog while the reader scrolls on, one line at a time, through a long passage of text.`
)

export default stateless("ReadingProgressDemo", (h) =>
  h.div.class("flex w-[420px] flex-col gap-4").children(
    ReadingProgress(h, { key: "article", scroller: "#reader", words: 440 }),
    ReadingProgress(h, { key: "bare", scroller: "#reader" }),
    h.div
      .attr("id", "reader")
      .attr("tabindex", "0")
      .attr("role", "region")
      .attr("aria-label", "Article")
      .class("h-48 overflow-y-auto rounded-md border border-border p-3 text-sm")
      .children(paragraphs.map((text, i) => h.p.key(String(i)).class("mb-3").children(text)))
  )
)
