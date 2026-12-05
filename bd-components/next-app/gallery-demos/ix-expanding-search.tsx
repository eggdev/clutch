"use client"
import { ExpandingSearch } from "@/components/ui/ix-expanding-search"

export default function Demo() {
  return (
    <div className="flex flex-col gap-8">
      <div className="w-[360px]">
        <ExpandingSearch label="Search projects" placeholder="Search projects" />
      </div>
      <div className="w-[360px]">
        <ExpandingSearch
          align="left"
          label="Search people"
          placeholder="Search people"
          defaultOpen
          defaultValue="design"
          resultCount={7}
        />
      </div>
    </div>
  )
}
