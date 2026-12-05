import { PollResults } from "@/components/ui/ix-poll-results"
import { stateless } from "../demo.ts"

const options = [
  { id: "lobby", label: "Lobby", votes: 42 },
  { id: "gym", label: "Fitness center", votes: 87 },
  { id: "roof", label: "Rooftop deck", votes: 131 },
  { id: "study", label: "Study lounge", votes: 64 }
]

export default stateless("IxPollResultsDemo", (h) =>
  h.div.class("w-[360px]").children(PollResults(h, { key: "poll", label: "Which space should be refreshed first?", options }))
)
