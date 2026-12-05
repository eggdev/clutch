"use client"
import { CommandSearch } from "@/components/ui/command-search"

export default function Demo() {
  return (
    <div className="flex items-start gap-10">
      <CommandSearch />
      <CommandSearch suggestions={["Find suppliers", "Audit costs", "Review menu", "Plan launch"]} placeholder="Search tasks" />
    </div>
  )
}
