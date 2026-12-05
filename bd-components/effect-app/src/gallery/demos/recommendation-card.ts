import { RecommendationCard, type RecommendationOption } from "@/components/ui/recommendation-card"
import { stateless } from "../demo.ts"

const releaseOptions: ReadonlyArray<RecommendationOption> = [
  {
    key: "ship",
    body: (h) => ["Ship build ", h.code.class("font-mono text-primary").children("2.4.1"), " to everyone today."],
    short: "Ship 2.4.1 to everyone",
    signal: 3,
    label: "High confidence",
    cta: "Ship it"
  },
  {
    key: "stage",
    body: () => "Roll out to ten percent first and watch the error rate.",
    short: "Staged rollout to 10%",
    signal: 1,
    label: "Cautious",
    cta: "Stage it"
  }
]

export default stateless("RecommendationCardDemo", (h) =>
  h.div.class("flex flex-col gap-6").children(
    RecommendationCard(h, { key: "restock" }),
    RecommendationCard(h, { key: "release", question: "Ship this release today?", options: releaseOptions })
  )
)
