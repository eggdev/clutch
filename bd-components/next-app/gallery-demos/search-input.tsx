"use client"
import { useState } from "react"
import { SearchInput } from "@/components/ui/search-input"

export default function Demo() {
  const [query, setQuery] = useState("")
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <SearchInput
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onClear={() => setQuery("")}
        placeholder="Search residents"
      />
      <SearchInput placeholder="Disabled search" disabled />
    </div>
  )
}
