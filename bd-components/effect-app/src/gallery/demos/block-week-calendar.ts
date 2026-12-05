import { WeekCalendar } from "@/components/blocks/week-calendar"
import { stateless } from "../demo.ts"

export default stateless("BlockWeekCalendarDemo", (h) =>
  h.div.class("w-[1056px] bg-muted p-6 text-foreground").children(WeekCalendar(h, { key: "week-calendar-block" } as any))
)
