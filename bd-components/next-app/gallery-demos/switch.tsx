"use client"
import * as React from "react"
import { Switch } from "@/components/ui/switch"

export default function Demo() {
  const [on, setOn] = React.useState(false)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Switch id="airplane" />
        <label htmlFor="airplane" className="text-sm">Airplane mode</label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="notify" defaultChecked />
        <label htmlFor="notify" className="text-sm">Notifications</label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="off" disabled />
        <label htmlFor="off" className="text-sm">Disabled</label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="off-on" disabled defaultChecked />
        <label htmlFor="off-on" className="text-sm">Disabled on</label>
      </div>
      <div className="flex items-center gap-2">
        <Switch id="controlled" checked={on} onCheckedChange={setOn} />
        <label htmlFor="controlled" className="text-sm">{`Controlled: ${on ? "on" : "off"}`}</label>
      </div>
    </div>
  )
}
