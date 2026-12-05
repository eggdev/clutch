"use client"
import { Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Empty } from "@/components/ui/empty"

export default function Demo() {
  return (
    <div className="w-[640px]">
      <Empty
        icon={<Search />}
        title="No results"
        description="Try adjusting your search or filters."
        action={<Button variant="outline" size="sm">Clear filters</Button>}
      />
    </div>
  )
}
