"use client"
import { PollResults } from "@/components/ui/ix-poll-results"

const options = [
  { id: "lobby", label: "Lobby", votes: 42 },
  { id: "gym", label: "Fitness center", votes: 87 },
  { id: "roof", label: "Rooftop deck", votes: 131 },
  { id: "study", label: "Study lounge", votes: 64 },
]

export default function Demo() {
  return (
    <div className="w-[360px]">
      <PollResults label="Which space should be refreshed first?" options={options} />
    </div>
  )
}
