"use client"
import { Badge } from "@/components/ui/badge"
import { DataTable } from "@/components/ui/data-table"

type Row = { name: string; property: string; units: number; status: string }

const rows: readonly Row[] = [
  { name: "Riverside Lofts", property: "Austin", units: 120, status: "Active" },
  { name: "Elm Street Flats", property: "Denver", units: 9, status: "Paused" },
  { name: "Harbor Lane", property: "Seattle", units: 100, status: "Active" },
  { name: "Oak Court", property: "Austin", units: 20, status: "Done" },
  { name: "Maple Terrace", property: "Boulder", units: 64, status: "Active" },
]

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <DataTable<Row>
        data={[...rows]}
        columns={[
          { key: "name", header: "Name", sortable: true, className: "font-medium" },
          { key: "property", header: "City", sortable: true },
          { key: "units", header: "Units", sortable: true, className: "text-right" },
          {
            key: "status",
            header: "Status",
            render: (value) => <Badge variant={value === "Active" ? "success-light" : "default"}>{String(value)}</Badge>,
          },
        ]}
      />
      <DataTable<Row>
        data={[]}
        columns={[
          { key: "name", header: "Name", sortable: true },
          { key: "units", header: "Units" },
        ]}
      />
    </div>
  )
}
