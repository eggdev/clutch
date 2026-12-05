"use client"
import { useRef, useState } from "react"
import { Button } from "@/components/ui/button"
import { LikeBurst, type LikeBurstHandle } from "@/components/ui/ix-like-burst"

const save = () => new Promise<void>((resolve) => setTimeout(resolve, 300))

export default function Demo() {
  const saved = useRef<LikeBurstHandle>(null)
  const [toggles, setToggles] = useState(0)
  return (
    <div className="flex items-center gap-6">
      <LikeBurst initialCount={128} />
      <LikeBurst
        ref={saved}
        initialLiked
        initialCount={1204}
        onCommit={save}
        onToggle={() => setToggles((n) => n + 1)}
        label="Like post"
        activeLabel="Liked"
      />
      <LikeBurst initialCount={9} disabled />
      <Button size="sm" variant="secondary" onClick={() => saved.current?.toggle()}>
        Toggle saved
      </Button>
      <span className="text-sm text-muted-foreground">{`presses ${toggles}`}</span>
    </div>
  )
}
