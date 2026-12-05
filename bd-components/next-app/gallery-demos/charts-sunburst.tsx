"use client"
import { useEffect, useState } from "react"

import {
  buildArcs,
  SunburstBreadcrumb,
  SunburstCenter,
  SunburstChart,
  SunburstHint,
  SunburstLabels,
  SunburstSegment,
  type SunburstNode,
  useSunburstBreadcrumbItems,
} from "@/components/ui/charts"

const datasets: Record<string, SunburstNode> = {
  base: {
    name: "Revenue",
    children: [
      {
        name: "Products",
        children: [
          { name: "Hardware", children: [{ name: "Phones", value: 40 }, { name: "Laptops", value: 30 }] },
          { name: "Software", children: [{ name: "Apps", value: 25 }, { name: "Cloud", value: 35 }] },
        ],
      },
      { name: "Services", children: [{ name: "Support", value: 28 }, { name: "Training", value: 17 }] },
      { name: "Licensing", children: [{ name: "Patents", value: 18 }, { name: "Brand", value: 12 }] },
    ],
  },
  shuffle: {
    name: "Revenue",
    children: [
      {
        name: "Products",
        children: [
          { name: "Hardware", children: [{ name: "Phones", value: 20 }, { name: "Laptops", value: 45 }] },
          { name: "Software", children: [{ name: "Apps", value: 15 }, { name: "Cloud", value: 55 }] },
        ],
      },
      { name: "Services", children: [{ name: "Support", value: 10 }, { name: "Training", value: 32 }] },
      { name: "Licensing", children: [{ name: "Patents", value: 30 }, { name: "Brand", value: 8 }] },
    ],
  },
}

function Crumbs() {
  const { items, zoomTo } = useSunburstBreadcrumbItems()
  return (
    <ol className="flex items-center gap-1 text-sm">
      {items.map((item, i) => (
        <li className="flex items-center gap-1" key={item.id}>
          {i > 0 ? <span className="text-muted-foreground">/</span> : null}
          <button
            className={item.isCurrent ? "font-medium" : "text-muted-foreground underline"}
            disabled={item.isCurrent}
            onClick={() => zoomTo(item.id)}
            type="button"
          >
            {item.label}
          </button>
        </li>
      ))}
    </ol>
  )
}

export default function Demo() {
  // Render after mount so the server HTML (no motion styles) matches the client.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const [key, setKey] = useState("base")
  const [focusId, setFocusId] = useState("Revenue")
  const [hovered, setHovered] = useState<number | null>(null)
  const data = datasets[key] as SunburstNode
  const { arcs } = buildArcs(data)
  if (!mounted) return null
  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        {(["base", "shuffle"] as const).map((id) => (
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            key={id}
            onClick={() => setKey(id)}
            type="button"
          >
            {id === "base" ? "Base" : "Shuffle"}
          </button>
        ))}
      </div>
      <div className="flex items-start gap-10">
        <SunburstChart
          data={data}
          focusId={focusId}
          hoveredIndex={hovered}
          onFocusChange={setFocusId}
          onHoverChange={setHovered}
          size={420}
        >
          <SunburstBreadcrumb>
            <Crumbs />
          </SunburstBreadcrumb>
          {arcs.map((arc) => (
            <SunburstSegment index={arc.arcIndex} key={arc.id} />
          ))}
          <SunburstLabels />
          <SunburstCenter />
          <SunburstHint />
        </SunburstChart>
        <SunburstChart data={data} size={240}>
          {arcs.map((arc) => (
            <SunburstSegment index={arc.arcIndex} key={arc.id} />
          ))}
          <SunburstCenter />
          <SunburstHint>{({ hoveredArc }) => (hoveredArc ? hoveredArc.name : "Hover a segment")}</SunburstHint>
        </SunburstChart>
      </div>
    </div>
  )
}
