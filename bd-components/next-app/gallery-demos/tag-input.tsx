"use client"
import * as React from "react"
import { TagInput } from "@/components/ui/tag-input"

export default function Demo() {
  const [tags, setTags] = React.useState(["design", "ui"])
  const [limited, setLimited] = React.useState(["one", "two"])
  return (
    <div className="flex w-[420px] flex-col gap-4">
      <TagInput value={tags} onChange={setTags} aria-label="Tags" />
      <p className="text-sm text-muted-foreground">{`Tags: ${tags.join(", ") || "none"}`}</p>
      <TagInput value={limited} onChange={setLimited} maxTags={3} placeholder="Up to three" aria-label="Limited" />
      <TagInput value={["locked"]} disabled aria-label="Locked" />
    </div>
  )
}
