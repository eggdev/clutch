"use client"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "@/components/ui/hover-card"

const link = "text-sm font-medium underline underline-offset-4"

export default function Demo() {
  return (
    <div className="ml-64 flex flex-col gap-32 pt-32">
      <div className="flex gap-16">
        <HoverCard>
          <HoverCardTrigger asChild>
            <a href="#nextjs" className={link}>@nextjs</a>
          </HoverCardTrigger>
          <HoverCardContent className="w-80">
            <div className="space-y-1">
              <h4 className="text-sm font-semibold">@nextjs</h4>
              <p className="text-sm">The React Framework, created and maintained by @vercel.</p>
              <div className="text-xs text-muted-foreground">Joined December 2021</div>
            </div>
          </HoverCardContent>
        </HoverCard>
        <HoverCard>
          <HoverCardTrigger asChild>
            <a href="#right" className={link}>Right card</a>
          </HoverCardTrigger>
          <HoverCardContent side="right" align="start" className="w-56">
            <p className="text-sm">Placed to the right, aligned to the start.</p>
          </HoverCardContent>
        </HoverCard>
        <HoverCard openDelay={0} closeDelay={0}>
          <HoverCardTrigger asChild>
            <a href="#instant" className={link}>Instant card</a>
          </HoverCardTrigger>
          <HoverCardContent side="top" className="w-56">
            <p className="text-sm">No delays, above the link.</p>
          </HoverCardContent>
        </HoverCard>
      </div>
    </div>
  )
}
