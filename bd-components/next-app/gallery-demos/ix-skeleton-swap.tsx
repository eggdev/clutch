"use client"
import { useEffect, useState } from "react"
import { StartGate } from "./ai-start-gate"
import { SkeletonSwap } from "@/components/ui/ix-skeleton-swap"

function Loader() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setReady(true), 2000)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="w-[360px]">
      <SkeletonSwap ready={ready} lines={3} label="Unit summary">
        <p className="text-sm leading-[21px]">
          {"Two bedrooms, two baths, and a balcony that faces the courtyard. Hardwood floors run throughout."}
        </p>
      </SkeletonSwap>
    </div>
  )
}

export default function Demo() {
  return (
    <StartGate>
      <Loader />
    </StartGate>
  )
}
