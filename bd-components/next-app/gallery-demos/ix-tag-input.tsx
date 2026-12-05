"use client"
import { useState } from "react"
import { TagInput } from "@/components/ui/ix-tag-input"

export default function Demo() {
  const [tags, setTags] = useState(["Design", "Motion", "Layout", "Typography"])
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <TagInput label="Topics" value={tags} onChange={setTags} />
      <p className="text-sm text-muted-foreground">{`Topics: ${tags.join(", ") || "none"}`}</p>
      <TagInput
        label="Limited"
        defaultValue={["one", "two"]}
        max={4}
        placeholder="Up to four"
        validate={(candidate) => !/^\d/.test(candidate)}
      />
    </div>
  )
}
