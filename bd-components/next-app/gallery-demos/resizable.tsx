"use client"
import * as React from "react"
import type { ImperativePanelHandle } from "react-resizable-panels"
import { Button } from "@/components/ui/button"
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable"

export default function Demo() {
  const side = React.useRef<ImperativePanelHandle>(null)
  const [show, setShow] = React.useState(true)
  const [middle, setMiddle] = React.useState(false)
  const [layout, setLayout] = React.useState<ReadonlyArray<number>>([])
  const [state, setState] = React.useState("-")
  const [lastResize, setLastResize] = React.useState("-")
  const [size, setSize] = React.useState("-")
  const [dragging, setDragging] = React.useState("no")
  return (
    <div className="flex flex-col gap-8">
      <ResizablePanelGroup direction="horizontal" className="min-h-[200px] max-w-md rounded-lg border">
        <ResizablePanel defaultSize={50}>
          <div className="flex h-full items-center justify-center p-6">
            <span className="font-semibold">One</span>
          </div>
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel defaultSize={50}>
          <ResizablePanelGroup direction="vertical">
            <ResizablePanel defaultSize={25}>
              <div className="flex h-full items-center justify-center p-6">
                <span className="font-semibold">Two</span>
              </div>
            </ResizablePanel>
            <ResizableHandle />
            <ResizablePanel defaultSize={75}>
              <div className="flex h-full items-center justify-center p-6">
                <span className="font-semibold">Three</span>
              </div>
            </ResizablePanel>
          </ResizablePanelGroup>
        </ResizablePanel>
      </ResizablePanelGroup>
      <ResizablePanelGroup direction="horizontal" className="h-24 rounded-lg border">
        <ResizablePanel defaultSize={30} minSize={20}>
          <div className="flex h-full items-center justify-center text-sm">Sidebar</div>
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel defaultSize={70}>
          <div className="flex h-full items-center justify-center text-sm">Content</div>
        </ResizablePanel>
      </ResizablePanelGroup>
      {/* autoSaveId, the callbacks and the imperative handle. */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => side.current?.collapse()}>Collapse sidebar</Button>
          <Button variant="outline" size="sm" onClick={() => side.current?.expand()}>Expand sidebar</Button>
          <Button variant="outline" size="sm" onClick={() => side.current?.resize(40)}>Resize to 40</Button>
          <Button variant="outline" size="sm" onClick={() => setSize(String(side.current?.getSize().toFixed(1)))}>
            Read size
          </Button>
          <Button variant="outline" size="sm" onClick={() => setShow((value) => !value)}>
            {show ? "Hide group" : "Show group"}
          </Button>
        </div>
        {show
          ? (
            <ResizablePanelGroup
              direction="horizontal"
              autoSaveId="demo-persist"
              onLayout={(next) => setLayout(next)}
              className="h-24 rounded-lg border"
            >
              <ResizablePanel
                ref={side}
                id="side"
                order={1}
                defaultSize={30}
                minSize={15}
                collapsible
                collapsedSize={4}
                onCollapse={() => setState("collapsed")}
                onExpand={() => setState("expanded")}
                onResize={(next) => setLastResize(next.toFixed(1))}
              >
                <div className="flex h-full items-center justify-center text-sm">Sidebar</div>
              </ResizablePanel>
              <ResizableHandle
                id="side-handle"
                withHandle
                onDragging={(isDragging) => setDragging(isDragging ? "yes" : "no")}
              />
              <ResizablePanel id="main" order={2} defaultSize={70}>
                <div className="flex h-full items-center justify-center text-sm">Content</div>
              </ResizablePanel>
            </ResizablePanelGroup>
          )
          : <div className="flex h-24 items-center justify-center rounded-lg border text-sm text-muted-foreground">Group hidden</div>}
        <p className="text-sm text-muted-foreground">{`Layout: ${layout.map((value) => value.toFixed(1)).join(", ") || "-"}`}</p>
        <p className="text-sm text-muted-foreground">{`Sidebar: ${state}, last resize ${lastResize}, dragging ${dragging}`}</p>
        <p className="text-sm text-muted-foreground">{`Size: ${size}`}</p>
      </div>
      {/* `order`: a panel that comes and goes, with a layout saved for each set of panels, and `tagName`. */}
      <div className="flex flex-col gap-2">
        <Button variant="outline" size="sm" className="w-fit" onClick={() => setMiddle((value) => !value)}>
          {middle ? "Hide middle" : "Show middle"}
        </Button>
        <ResizablePanelGroup direction="horizontal" autoSaveId="demo-dynamic" tagName="section" className="h-24 rounded-lg border">
          <ResizablePanel id="d-left" order={1} defaultSize={40} tagName="section">
            <div className="flex h-full items-center justify-center text-sm">Left</div>
          </ResizablePanel>
          {middle && (
            <>
              <ResizableHandle id="d-h1" />
              <ResizablePanel id="d-mid" order={2} defaultSize={20} minSize={10}>
                <div className="flex h-full items-center justify-center text-sm">Middle</div>
              </ResizablePanel>
            </>
          )}
          <ResizableHandle id="d-h2" />
          <ResizablePanel id="d-right" order={3}>
            <div className="flex h-full items-center justify-center text-sm">Right</div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
