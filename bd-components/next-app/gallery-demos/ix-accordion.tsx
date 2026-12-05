"use client"
import { Accordion } from "@/components/ui/ix-accordion"

const faq = [
  { id: "deposit", title: "How is the security deposit handled?", content: "Deposits are held in a separate account and returned within 30 days of move-out, less documented damages." },
  { id: "pets", title: "Are pets allowed?", meta: "2 max", content: "Cats and dogs under 50 lbs are welcome with a one-time pet fee and monthly pet rent." },
  { id: "parking", title: "Where can residents park?", meta: "Level 2", content: "Covered parking is available on levels 1 through 3, with guest spaces near the main entrance." },
  { id: "tour", title: "Can I schedule a tour?", content: "Tours run daily from 10am to 5pm. Self-guided tours are available with a short registration." }
]

const long = Array.from({ length: 12 }, (_, i) => `Line ${i + 1}: inspection note for unit ${200 + i}.`).join(" ")

const specs = [
  { id: "a", title: "Amenities", content: "Pool, fitness center, study lounges, and a rooftop terrace." },
  { id: "b", title: "Fees", meta: "Updated", content: long },
  { id: "c", title: "Utilities", content: "Water, trash, and high-speed internet are included in rent." }
]

export default function Demo() {
  return (
    <div className="flex w-[480px] flex-col gap-6">
      <Accordion items={faq} defaultOpen={["deposit"]} />
      <Accordion items={specs} type="multiple" defaultOpen={["a", "b"]} maxPanelHeight={120} headingLevel={4} />
    </div>
  )
}
