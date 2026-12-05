"use client"
import { AvatarStatus, StatusIndicator } from "@/components/ui/status-indicator"

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-4">
        <StatusIndicator status="online" showLabel />
        <StatusIndicator status="offline" showLabel />
        <StatusIndicator status="busy" showLabel />
        <StatusIndicator status="away" showLabel />
        <StatusIndicator status="idle" showLabel />
      </div>
      <div className="flex items-center gap-6">
        <StatusIndicator status="online" size="sm" />
        <StatusIndicator status="online" size="md" pulse />
        <StatusIndicator status="online" size="lg" pulse showLabel />
      </div>
      <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-sm font-medium">
        AL
        <AvatarStatus status="online" />
      </span>
    </div>
  )
}
