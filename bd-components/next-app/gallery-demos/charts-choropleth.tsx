"use client"
import { useState } from "react"

import {
  ChoroplethChart,
  ChoroplethFeatureComponent,
  ChoroplethGraticule,
  ChoroplethTooltip,
  defaultChoroplethColors,
} from "@/components/ui/charts/choropleth"
import { type RegionProperties, worldRegions } from "./choropleth-data"

// Two data sets over the same local map: `value` and `next` of each region.
const datasets = [0, 1].map((i) => ({
  ...worldRegions,
  features: worldRegions.features.map((feature) => ({
    ...feature,
    properties: {
      ...feature.properties,
      value: i === 0 ? feature.properties.value : feature.properties.next,
    },
  })),
}))

const bucketColor = (value: number) =>
  defaultChoroplethColors[
    Math.min(defaultChoroplethColors.length - 1, Math.floor(value / 90))
  ] as string

export default function Demo() {
  const [set, setSet] = useState(0)
  const [replays, setReplays] = useState(0)
  return (
    <div className="flex flex-col gap-3" style={{ width: "880px" }}>
      <div className="flex gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setSet(1 - set)}
          type="button"
        >
          Next data
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setReplays(replays + 1)}
          type="button"
        >
          Replay
        </button>
      </div>
      <ChoroplethChart
        data={datasets[set] as never}
        revealSignature={String(replays)}
        zoomEnabled
      >
        <ChoroplethGraticule />
        <ChoroplethFeatureComponent
          getFeatureColor={(feature) =>
            bucketColor((feature.properties as RegionProperties).value)
          }
        />
        <ChoroplethTooltip
          getFeatureValue={(feature) =>
            (feature.properties as RegionProperties).value
          }
          valueLabel="Value"
        />
      </ChoroplethChart>
    </div>
  )
}
