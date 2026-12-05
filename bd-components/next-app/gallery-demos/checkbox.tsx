"use client"
import * as React from "react"
import { Checkbox } from "@/components/ui/checkbox"

export default function Demo() {
  const [checked, setChecked] = React.useState(false)
  const [children, setChildren] = React.useState([false, false])
  const all = children.every(Boolean)
  const some = children.some(Boolean)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Checkbox id="terms" />
        <label htmlFor="terms" className="text-sm">Accept terms</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="news" defaultChecked />
        <label htmlFor="news" className="text-sm">Newsletter</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="off" disabled />
        <label htmlFor="off" className="text-sm">Disabled</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="off-on" disabled defaultChecked />
        <label htmlFor="off-on" className="text-sm">Disabled checked</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="controlled" checked={checked} onCheckedChange={(value) => setChecked(value === true)} />
        <label htmlFor="controlled" className="text-sm">{`Controlled: ${checked ? "on" : "off"}`}</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="mixed" defaultChecked="indeterminate" />
        <label htmlFor="mixed" className="text-sm">Indeterminate</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox id="mixed-off" defaultChecked="indeterminate" disabled />
        <label htmlFor="mixed-off" className="text-sm">Indeterminate disabled</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="parent"
          checked={all ? true : some ? "indeterminate" : false}
          onCheckedChange={(value) => setChildren([value === true, value === true])}
        />
        <label htmlFor="parent" className="text-sm">Select all</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="child-a"
          checked={children[0]}
          onCheckedChange={(value) => setChildren((c) => [value === true, c[1]])}
        />
        <label htmlFor="child-a" className="text-sm">Child A</label>
      </div>
      <div className="flex items-center gap-2">
        <Checkbox
          id="child-b"
          checked={children[1]}
          onCheckedChange={(value) => setChildren((c) => [c[0], value === true])}
        />
        <label htmlFor="child-b" className="text-sm">Child B</label>
      </div>
    </div>
  )
}
