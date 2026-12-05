import "../insight-cards-clock"
import { InsightCards } from "@/components/ui/insight-cards"
import { stateless } from "../demo.ts"

export default stateless("InsightCardsDemo", (h) => InsightCards(h, { key: "insights" }))
