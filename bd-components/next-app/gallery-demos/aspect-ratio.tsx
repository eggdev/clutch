"use client"
import { AspectRatio } from "@/components/ui/aspect-ratio"

export default function Demo() {
  return (
    <div className="flex w-[480px] items-start gap-6">
      <div className="w-[280px]">
        <AspectRatio ratio={16 / 9} className="flex items-center justify-center rounded-md bg-secondary text-sm text-muted-foreground">
          16:9
        </AspectRatio>
      </div>
      <div className="w-[140px]">
        <AspectRatio ratio={1} className="flex items-center justify-center rounded-md bg-secondary text-sm text-muted-foreground">
          1:1
        </AspectRatio>
      </div>
    </div>
  )
}
