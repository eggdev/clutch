"use client"
import { Button } from "@/components/ui/button"
import { LiveActivity, useLiveActivity } from "@/components/ui/ix-live-activity"

export default function Demo() {
  const { activity, start, update, succeed, fail, dismiss } = useLiveActivity({ linger: 6000 })

  const begin = () =>
    start({
      title: "Uploading report",
      detail: "quarterly-report.pdf · 4.2 MB",
      progress: 0.35,
    })

  return (
    <div className="flex flex-col gap-6">
      <div className="flex gap-2">
        <Button size="sm" onClick={begin}>Start</Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => update({ progress: Math.min(1, (activity?.progress ?? 0) + 0.3) })}
        >
          Progress
        </Button>
        <Button size="sm" variant="secondary" onClick={() => succeed()}>
          Succeed
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() =>
            fail({ title: "Upload failed", detail: "The connection dropped" }, { label: "Retry", onClick: begin })
          }
        >
          Fail
        </Button>
      </div>
      <LiveActivity activity={activity} onDismiss={dismiss} className="h-16" />
    </div>
  )
}
