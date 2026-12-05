"use client"
import * as React from "react"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"

const tags = Array.from({ length: 50 }).map((_, i, a) => `v1.2.0-beta.${a.length - i}`)
const artists = ["Ornella Binni", "Tom Byrom", "Vladimir Malyavko", "Aaron Burden", "Kari Shea", "Sebastian Pichler"]

export default function Demo() {
  return (
    <div className="flex flex-wrap items-start gap-12">
      <ScrollArea className="h-72 w-48 rounded-md border">
        <div className="p-4">
          <h4 className="mb-4 text-sm leading-none font-medium">Tags</h4>
          {tags.map((tag) => (
            <React.Fragment key={tag}>
              <div className="text-sm">{tag}</div>
              <Separator className="my-2" />
            </React.Fragment>
          ))}
        </div>
      </ScrollArea>
      <ScrollArea orientation="horizontal" className="w-96 rounded-md border whitespace-nowrap">
        <div className="flex w-max space-x-4 p-4">
          {artists.map((artist) => (
            <figure key={artist} className="shrink-0">
              <div className="h-24 w-36 overflow-hidden rounded-md bg-muted" />
              <figcaption className="pt-2 text-xs text-muted-foreground">
                Photo by <span className="font-semibold text-foreground">{artist}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </ScrollArea>
      <ScrollArea orientation="both" className="h-48 w-72 rounded-md border">
        <div className="grid w-[640px] grid-cols-4 gap-2 p-4 text-sm">
          {Array.from({ length: 40 }).map((_, i) => (
            <div key={i} className="rounded-md bg-muted px-2 py-3">
              Cell {i + 1}
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  )
}
