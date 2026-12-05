"use client"
import { useState } from "react"
import { Rating } from "@/components/ui/rating"

export default function Demo() {
  const [rating, setRating] = useState(3)
  return (
    <div className="flex flex-col gap-6">
      <Rating value={rating} onChange={setRating} />
      <Rating value={4} size="lg" readonly />
      <Rating value={2} size="sm" />
    </div>
  )
}
