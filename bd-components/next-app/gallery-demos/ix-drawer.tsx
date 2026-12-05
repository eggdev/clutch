"use client"
import { useState } from "react"
import { Drawer } from "@/components/ui/ix-drawer"

export default function Demo() {
  const [filters, setFilters] = useState(false)
  const [menu, setMenu] = useState(false)
  return (
    <div className="flex w-[480px] flex-col gap-3 overflow-hidden [transform:translateZ(0)]">
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setFilters(true)}
          type="button"
        >
          Open filters
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setMenu(true)}
          type="button"
        >
          Open menu
        </button>
        <span className="text-sm text-muted-foreground">{`filters ${filters ? "open" : "closed"}, menu ${menu ? "open" : "closed"}`}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        The page behind a drawer goes inert while it is open. Press Escape or drag the header toward the edge to close it.
      </p>
      <Drawer
        open={filters}
        onOpenChange={setFilters}
        title="Filters"
        description="Narrow the listings"
        footer={
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            onClick={() => setFilters(false)}
            type="button"
          >
            Apply
          </button>
        }
      >
        <div className="flex flex-col gap-2">
          <button className="rounded-md border border-border px-3 py-1.5 text-left text-sm" type="button">
            Studio
          </button>
          <button className="rounded-md border border-border px-3 py-1.5 text-left text-sm" type="button">
            One bedroom
          </button>
          <button className="rounded-md border border-border px-3 py-1.5 text-left text-sm" type="button">
            Two bedroom
          </button>
          <p className="text-sm text-muted-foreground">Pet friendly, covered parking and in-unit laundry are on by default.</p>
        </div>
      </Drawer>
      <Drawer open={menu} onOpenChange={setMenu} side="left" width={280} title="Menu" closeLabel="Close menu">
        <p className="text-sm text-muted-foreground">Tours, applications, payments and maintenance requests.</p>
      </Drawer>
    </div>
  )
}
