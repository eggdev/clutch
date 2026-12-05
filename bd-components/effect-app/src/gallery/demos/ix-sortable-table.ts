import { SortableTable, type SortableColumn } from "@/components/ui/ix-sortable-table"
import { stateless } from "../demo"

type Property = { id: string; name: string; city: string; units: number; rent: number | null; stage: string }

const rows: Array<Property> = [
  { id: "maple", name: "Maple Court", city: "Austin", units: 240, rent: 1840, stage: "Operating" },
  { id: "harbor", name: "Harbor Row", city: "Tampa", units: 188, rent: 2105, stage: "Lease-up" },
  { id: "ridge", name: "Ridge House", city: "College Station", units: 312, rent: 1290, stage: "Operating" },
  { id: "alder", name: "Alder Flats", city: "Denver", units: 96, rent: null, stage: "Pre-development" },
  { id: "campus", name: "Campus Edge", city: "Athens", units: 420, rent: 985, stage: "Operating" },
  { id: "juniper", name: "Juniper Lofts", city: "Nashville", units: 154, rent: 2360, stage: "Construction" }
]

const columns: Array<SortableColumn<Property>> = [
  { id: "name", header: "Property", width: "minmax(0, 1.4fr)", value: (r) => r.name },
  { id: "city", header: "City", value: (r) => r.city },
  { id: "units", header: "Units", width: "72px", align: "end", numeric: true, value: (r) => r.units },
  {
    id: "rent",
    header: "Avg rent",
    width: "88px",
    align: "end",
    numeric: true,
    value: (r) => r.rent,
    cell: (r) => (r.rent === null ? "—" : `$${r.rent.toLocaleString("en-US")}`)
  },
  { id: "stage", header: "Stage", sortable: false, value: (r) => r.stage }
]

export default stateless("IxSortableTableDemo", (h) =>
  h.div.class("flex w-[640px] flex-col gap-8").children(
    SortableTable(h, {
      key: "portfolio",
      label: "Portfolio",
      rows,
      columns,
      getRowId: (r) => r.id,
      markable: true
    }),
    SortableTable(h, {
      key: "largest",
      label: "Largest first",
      rows: rows.slice(0, 5),
      columns: columns.slice(0, 4),
      getRowId: (r) => r.id,
      defaultSort: { columnId: "units", direction: "desc" },
      rowHeight: 36,
      maxHeight: 108
    })
  ))
