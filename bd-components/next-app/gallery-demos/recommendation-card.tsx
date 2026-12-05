"use client"
import { RecommendationCard, type RecommendationOption } from "@/components/ui/recommendation-card"

const releaseOptions: RecommendationOption[] = [
  {
    key: "ship",
    body: (
      <>
        Ship build <code className="font-mono text-primary">2.4.1</code> to everyone today.
      </>
    ),
    short: "Ship 2.4.1 to everyone",
    signal: 3,
    label: "High confidence",
    cta: "Ship it",
  },
  {
    key: "stage",
    body: "Roll out to ten percent first and watch the error rate.",
    short: "Staged rollout to 10%",
    signal: 1,
    label: "Cautious",
    cta: "Stage it",
  },
]

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <RecommendationCard />
      <RecommendationCard question="Ship this release today?" options={releaseOptions} />
    </div>
  )
}
