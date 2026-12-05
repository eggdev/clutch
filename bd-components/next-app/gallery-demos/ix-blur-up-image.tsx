"use client"
import { useEffect, useState } from "react"
import { BlurUpImage } from "@/components/ui/ix-blur-up-image"

const PLACEHOLDER =
  "data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='10'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0' stop-color='%234f46e5'/%3E%3Cstop offset='1' stop-color='%23ec4899'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='16' height='10' fill='url(%23g)'/%3E%3C/svg%3E"

const BROKEN = "data:image/png;base64,AAAA"

export default function Demo() {
  const [version, setVersion] = useState(1)
  const [generation, setGeneration] = useState(0)
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  if (!mounted) return null
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">With placeholder</p>
          <BlurUpImage
            key={`placeholder-${generation}`}
            src={`/ix-blur-a.svg?v=${version}`}
            alt="Mountains at dusk"
            width={400}
            height={250}
            placeholder={PLACEHOLDER}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Color only</p>
          <BlurUpImage
            key={`color-${generation}`}
            src="/ix-blur-b.svg"
            alt="Teal shapes"
            width={400}
            height={250}
            color="#334155"
            radius={14}
          />
        </div>
        <div className="flex flex-col gap-2">
          <p className="text-sm text-muted-foreground">Failed to load</p>
          <BlurUpImage key={`error-${generation}`} src={BROKEN} alt="Broken" width={400} height={250} radius={6} />
        </div>
      </div>
      <div>
        <button
          type="button"
          className="rounded-md border border-border px-3 py-1.5 text-sm"
          onClick={() => setVersion((n) => n + 1)}
        >
          Reload first image
        </button>
        <button
          type="button"
          className="ml-2 rounded-md border border-border px-3 py-1.5 text-sm"
          onClick={() => setGeneration((n) => n + 1)}
        >
          Remount all
        </button>
      </div>
    </div>
  )
}
