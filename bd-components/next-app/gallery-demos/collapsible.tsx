"use client"
import { ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

const repo = "rounded-md border px-4 py-3 font-mono text-sm"
const panel =
  "space-y-2 overflow-hidden data-[state=open]:animate-collapsible-down data-[state=closed]:animate-collapsible-up"

export default function Demo() {
  return (
    <div className="flex flex-wrap items-start gap-12">
      <Collapsible className="w-[350px] space-y-2">
        <div className="flex items-center justify-between space-x-4 px-4">
          <h4 className="text-sm font-semibold">@peduarte starred 3 repositories</h4>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="w-9 p-0">
              <ChevronsUpDown className="h-4 w-4" />
              <span className="sr-only">Toggle</span>
            </Button>
          </CollapsibleTrigger>
        </div>
        <div className={repo}>@radix-ui/primitives</div>
        <CollapsibleContent className={panel}>
          <div className={repo}>@radix-ui/colors</div>
          <div className={repo}>@stitches/react</div>
        </CollapsibleContent>
      </Collapsible>
      <Collapsible defaultOpen className="w-[350px] space-y-2">
        <div className="flex items-center justify-between space-x-4 px-4">
          <h4 className="text-sm font-semibold">Open on first render</h4>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="w-9 p-0">
              <ChevronsUpDown className="h-4 w-4" />
              <span className="sr-only">Toggle open</span>
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className={panel}>
          <div className={repo}>@radix-ui/themes</div>
          <div className={repo}>@radix-ui/icons</div>
        </CollapsibleContent>
      </Collapsible>
      <Collapsible disabled className="w-[350px] space-y-2">
        <div className="flex items-center justify-between space-x-4 px-4">
          <h4 className="text-sm font-semibold">Disabled</h4>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="w-9 p-0">
              <ChevronsUpDown className="h-4 w-4" />
              <span className="sr-only">Toggle disabled</span>
            </Button>
          </CollapsibleTrigger>
        </div>
        <CollapsibleContent className={panel}>
          <div className={repo}>never shown</div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  )
}
