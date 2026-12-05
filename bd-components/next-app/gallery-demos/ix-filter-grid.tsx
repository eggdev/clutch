"use client"
import { FilterGrid } from "@/components/ui/ix-filter-grid"

type Project = { id: string; name: string; status: "active" | "paused" | "done" }

const projects: readonly Project[] = [
  { id: "p1", name: "Riverside lofts", status: "active" },
  { id: "p2", name: "Elm Street flats", status: "paused" },
  { id: "p3", name: "Harbor lane", status: "done" },
  { id: "p4", name: "Oak court", status: "active" },
  { id: "p5", name: "Maple terrace", status: "done" },
  { id: "p6", name: "Cedar yard", status: "active" },
  { id: "p7", name: "Birch commons", status: "paused" },
  { id: "p8", name: "Willow park", status: "done" },
  { id: "p9", name: "Aspen row", status: "active" },
]

const filters = [
  { id: "all", label: "All", match: () => true },
  { id: "active", label: "Active", match: (p: Project) => p.status === "active" },
  { id: "paused", label: "Paused", match: (p: Project) => p.status === "paused" },
  { id: "done", label: "Done", match: (p: Project) => p.status === "done" },
  { id: "drafts", label: "Drafts", match: () => false },
]

export default function Demo() {
  return (
    <div className="w-[480px]">
      <FilterGrid
        label="Filter projects"
        items={projects}
        filters={filters}
        getKey={(p) => p.id}
        maxRows={3}
        renderItem={(p) => (
          <>
            <p className="truncate text-sm font-medium">{p.name}</p>
            <p className="text-xs capitalize text-muted-foreground">{p.status}</p>
          </>
        )}
      />
    </div>
  )
}
