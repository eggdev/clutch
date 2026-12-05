"use client"
import * as React from "react"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

export default function Demo() {
  const [size, setSize] = React.useState("md")
  return (
    <div className="flex h-[420px] flex-col gap-8">
      <div className="flex items-start gap-8">
        <Select>
          <SelectTrigger className="w-[180px]" aria-label="Fruit">
            <SelectValue placeholder="Select a fruit" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectLabel>Fruits</SelectLabel>
              <SelectItem value="apple">Apple</SelectItem>
              <SelectItem value="banana">Banana</SelectItem>
              <SelectItem value="blueberry">Blueberry</SelectItem>
              <SelectItem value="grapes" disabled>Grapes</SelectItem>
              <SelectItem value="pineapple">Pineapple</SelectItem>
            </SelectGroup>
            <SelectSeparator />
            <SelectGroup>
              <SelectLabel>Vegetables</SelectLabel>
              <SelectItem value="carrot">Carrot</SelectItem>
              <SelectItem value="cabbage">Cabbage</SelectItem>
              <SelectItem value="celery">Celery</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select defaultValue="medium">
          <SelectTrigger size="sm" className="w-[140px]" aria-label="Priority">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="low">Low</SelectItem>
            <SelectItem value="medium">Medium</SelectItem>
            <SelectItem value="high">High</SelectItem>
          </SelectContent>
        </Select>
        <Select disabled>
          <SelectTrigger className="w-[160px]" aria-label="Locked">
            <SelectValue placeholder="Disabled" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="never">Never</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-4">
        <Select value={size} onValueChange={setSize}>
          <SelectTrigger className="w-[180px]" aria-label="Size">
            <SelectValue placeholder="Size" />
          </SelectTrigger>
          <SelectContent className="rounded-xl">
            <SelectItem value="sm" className="rounded-lg">Small</SelectItem>
            <SelectItem value="md" className="rounded-lg">Medium</SelectItem>
            <SelectItem value="lg" className="rounded-lg">Large</SelectItem>
            <SelectItem value="xl" className="rounded-lg">Extra large</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-sm text-muted-foreground">{`Size: ${size}`}</p>
      </div>
    </div>
  )
}
