"use client"
import * as React from "react"
import { Drawer as DrawerPrimitive } from "vaul"
import { Button } from "@/components/ui/button"
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer"

const rows = Array.from({ length: 12 }).map((_, i) => `Activity ${i + 1}`)

export default function Demo() {
  const [snap, setSnap] = React.useState<number | string | null>("200px")
  return (
    <div data-vaul-drawer-wrapper="" className="flex min-h-[600px] flex-wrap content-start gap-4 bg-background p-6">
      <Drawer>
        <DrawerTrigger asChild>
          <Button variant="outline">Open Drawer</Button>
        </DrawerTrigger>
        <DrawerContent>
          <div className="mx-auto w-full max-w-sm">
            <DrawerHeader>
              <DrawerTitle>Move Goal</DrawerTitle>
              <DrawerDescription>Set your daily activity goal.</DrawerDescription>
            </DrawerHeader>
            <div className="p-4 pb-0">
              <div className="flex items-center justify-center space-x-2">
                <div className="text-center">
                  <div className="text-7xl font-bold tracking-tighter">350</div>
                  <div className="text-[0.70rem] uppercase text-muted-foreground">Calories/day</div>
                </div>
              </div>
            </div>
            <DrawerFooter>
              <Button>Submit</Button>
              <DrawerClose asChild>
                <Button variant="outline">Cancel</Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>
      <Drawer direction="right">
        <DrawerTrigger asChild>
          <Button variant="outline">Open right</Button>
        </DrawerTrigger>
        <DrawerContent className="inset-y-0 right-0 left-auto bottom-auto mt-0 h-full w-80 rounded-none rounded-l-[1.25rem] border-l border-t-0">
          <DrawerHeader>
            <DrawerTitle>Activity</DrawerTitle>
            <DrawerDescription>Everything from this week.</DrawerDescription>
          </DrawerHeader>
          <div className="flex-1 overflow-y-auto px-6 text-sm">
            {rows.map((row) => (
              <div key={row} className="border-b py-3">{row}</div>
            ))}
          </div>
          <DrawerFooter>
            <DrawerClose asChild>
              <Button variant="outline">Close</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
      {/* Snap points, with the active one controlled, and vaul's handle (a click cycles the points). */}
      <Drawer snapPoints={["200px", 0.6, 1]} activeSnapPoint={snap} setActiveSnapPoint={setSnap}>
        <DrawerTrigger asChild>
          <Button variant="outline">Open snap points</Button>
        </DrawerTrigger>
        <DrawerContent className="mt-0 h-full max-h-[97%]">
          <DrawerPrimitive.Handle className="mt-3 mb-2" />
          <DrawerHeader>
            <DrawerTitle>Snap points</DrawerTitle>
            <DrawerDescription>{`Snap: ${String(snap)}`}</DrawerDescription>
          </DrawerHeader>
          <div className="flex gap-2 px-6">
            <Button variant="outline" size="sm" onClick={() => setSnap(0.6)}>Half</Button>
            <Button variant="outline" size="sm" onClick={() => setSnap(1)}>Full</Button>
            <DrawerClose asChild>
              <Button variant="outline" size="sm">Close</Button>
            </DrawerClose>
          </div>
          <div className="flex-1 px-6 pt-4 text-sm">
            {rows.map((row) => (
              <div key={row} className="border-b py-3">{row}</div>
            ))}
          </div>
        </DrawerContent>
      </Drawer>
      {/* A drawer inside a drawer: the parent steps back while the nested one is open. */}
      <Drawer>
        <DrawerTrigger asChild>
          <Button variant="outline">Open parent</Button>
        </DrawerTrigger>
        <DrawerContent>
          <div className="mx-auto w-full max-w-sm">
            <DrawerHeader>
              <DrawerTitle>Parent drawer</DrawerTitle>
              <DrawerDescription>Open the nested drawer from here.</DrawerDescription>
            </DrawerHeader>
            <DrawerFooter>
              <DrawerPrimitive.NestedRoot>
                <DrawerTrigger asChild>
                  <Button>Open nested</Button>
                </DrawerTrigger>
                <DrawerContent className="mt-24 h-[40%]">
                  <div className="mx-auto w-full max-w-sm">
                    <DrawerHeader>
                      <DrawerTitle>Nested drawer</DrawerTitle>
                      <DrawerDescription>Drag it away or close it.</DrawerDescription>
                    </DrawerHeader>
                    <DrawerFooter>
                      <DrawerClose asChild>
                        <Button variant="outline">Done</Button>
                      </DrawerClose>
                    </DrawerFooter>
                  </div>
                </DrawerContent>
              </DrawerPrimitive.NestedRoot>
              <DrawerClose asChild>
                <Button variant="outline">Close parent</Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>
      {/* `handleOnly`: only the handle drags. */}
      <Drawer handleOnly>
        <DrawerTrigger asChild>
          <Button variant="outline">Open handle only</Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerPrimitive.Handle className="mt-3 mb-2" />
          <div className="mx-auto w-full max-w-sm">
            <DrawerHeader>
              <DrawerTitle>Handle only</DrawerTitle>
              <DrawerDescription>Only the handle drags this drawer.</DrawerDescription>
            </DrawerHeader>
            <DrawerFooter>
              <DrawerClose asChild>
                <Button variant="outline">Close</Button>
              </DrawerClose>
            </DrawerFooter>
          </div>
        </DrawerContent>
      </Drawer>
    </div>
  )
}
