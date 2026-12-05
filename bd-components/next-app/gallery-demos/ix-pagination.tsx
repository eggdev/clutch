"use client"
import { Pagination } from "@/components/ui/ix-pagination"

export default function Demo() {
  return (
    <div className="flex flex-col gap-6">
      <Pagination count={20} defaultPage={1} />
      <Pagination count={5} defaultPage={3} />
      <Pagination count={120} defaultPage={60} siblings={2} />
    </div>
  )
}
