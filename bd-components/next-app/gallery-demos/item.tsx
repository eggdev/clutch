"use client"
import { Item, ItemList } from "@/components/ui/item"
import { ChevronRight, Image, Pencil, Search, Upload } from "lucide-react"

export default function Demo() {
  return (
    <div className="flex w-[420px] flex-col gap-6">
      <ItemList divided>
        <Item
          title="Profile"
          subtitle="Name, photo and contact details"
          leading={<Pencil />}
          trailing={<ChevronRight />}
        />
        <Item title="Files" subtitle="Uploads and exports" leading={<Upload />} trailing={<ChevronRight />} />
        <Item title="Search history" leading={<Search />} />
        <Item title="Gallery" subtitle="Recent images" leading={<Image />} trailing={<ChevronRight />} disabled />
      </ItemList>
      <ItemList>
        <Item
          title="Docs"
          subtitle="Read the guide"
          as="a"
          href="#docs"
          trailing={<ChevronRight />}
        >
          <span className="text-xs text-muted-foreground">Opened in this tab</span>
        </Item>
        <Item title="Not interactive" interactive={false} subtitle="No hover state" />
      </ItemList>
    </div>
  )
}
