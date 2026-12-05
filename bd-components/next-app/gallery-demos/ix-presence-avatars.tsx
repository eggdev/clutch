"use client"
import { useState } from "react"
import { PresenceAvatars } from "@/components/ui/ix-presence-avatars"

const everyone = [
  { id: "ada", name: "Ada Lovelace" },
  { id: "grace", name: "Grace Hopper" },
  { id: "alan", name: "Alan Turing" },
  { id: "katherine", name: "Katherine Johnson" },
  { id: "margaret", name: "Margaret Hamilton" },
  { id: "linus", name: "Linus Torvalds" },
  { id: "barbara", name: "Barbara Liskov" },
]

const button = "rounded-md border border-border px-2 py-1 text-xs"

export default function Demo() {
  const [people, setPeople] = useState(everyone.slice(0, 3))
  const [picked, setPicked] = useState("none")
  const next = everyone.find((p) => !people.some((q) => q.id === p.id))
  return (
    <div className="flex w-[420px] flex-col gap-4">
      <PresenceAvatars
        people={people}
        max={4}
        label="Viewing this page"
        onOverflowSelect={(hidden) => setPicked(hidden.map((p) => p.name).join(", "))}
      />
      <div className="flex gap-2">
        <button type="button" className={button} onClick={() => next && setPeople([...people, next])}>
          Join
        </button>
        <button type="button" className={button} onClick={() => setPeople(people.slice(1))}>
          Leave
        </button>
      </div>
      <p className="text-xs text-muted-foreground">{`Hidden: ${picked}`}</p>
    </div>
  )
}
