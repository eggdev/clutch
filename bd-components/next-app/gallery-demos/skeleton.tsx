"use client"
import { Skeleton } from "@/components/ui/skeleton"

export default function Demo() {
  return (
    <div className="flex w-[320px] items-center gap-4">
      <Skeleton className="h-12 w-12 rounded-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-4 w-[250px]" />
        <Skeleton className="h-4 w-[200px]" />
      </div>
    </div>
  )
}
