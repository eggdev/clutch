"use client"
import { AvatarGroup } from "@/components/ui/avatar-group"

const picture = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='40' height='40'%3E%3Crect width='40' height='40' fill='%235e6ad2'/%3E%3C/svg%3E"
const broken = "data:text/plain,not-an-image"

const items = [
  { src: picture, alt: "Ada Lovelace", fallback: "AL" },
  { fallback: "GH" },
  { src: broken, alt: "Grace Hopper", fallback: "GH" },
  { fallback: "BE" },
  { fallback: "JD" },
  { fallback: "KL" },
  { fallback: "MN" },
]

export default function Demo() {
  return (
    <div className="flex flex-col items-start gap-4">
      <AvatarGroup items={items} size="sm" />
      <AvatarGroup items={items} size="md" />
      <AvatarGroup items={items} size="lg" max={3} />
    </div>
  )
}
