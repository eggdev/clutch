"use client"
import { Separator } from "@/components/ui/separator"

export default function Demo() {
  return (
    <div className="w-[400px]">
      <div className="flex flex-col gap-1">
        <div className="text-sm font-medium">Effect UI</div>
        <div className="text-sm text-muted-foreground">Components for the web, without React.</div>
      </div>
      <Separator className="my-4" />
      <div className="flex h-5 items-center gap-4 text-sm">
        <span>Blog</span>
        <Separator orientation="vertical" />
        <span>Docs</span>
        <Separator orientation="vertical" />
        <span>Source</span>
      </div>
      <Separator decorative={false} className="my-4" />
    </div>
  )
}
