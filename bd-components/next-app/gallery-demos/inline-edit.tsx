"use client"
import * as React from "react"
import { InlineEdit } from "@/components/ui/inline-edit"

export default function Demo() {
  const [title, setTitle] = React.useState("Quarterly report")
  const [empty, setEmpty] = React.useState("")
  const [log, setLog] = React.useState("none")
  return (
    <div className="flex w-[360px] flex-col gap-4">
      <InlineEdit value={title} onConfirm={(v) => { setTitle(v); setLog(`confirmed ${v}`) }} onCancel={() => setLog("cancelled")} />
      <InlineEdit value={empty} onConfirm={setEmpty} placeholder="Add a subtitle" />
      <InlineEdit value="Locked title" onConfirm={() => {}} disabled />
      <p className="text-sm text-muted-foreground">{`Last: ${log}`}</p>
    </div>
  )
}
