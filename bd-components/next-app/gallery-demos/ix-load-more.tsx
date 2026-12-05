"use client"
import { useRef, useState } from "react"
import { LoadMore } from "@/components/ui/ix-load-more"

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function Rows({ count }: { count: number }) {
  return (
    <ul>
      {Array.from({ length: count }, (_, i) => (
        <li key={i} className="flex h-9 items-center border-b border-border px-3 text-sm last:border-b-0">
          {`Item ${i + 1}`}
        </li>
      ))}
    </ul>
  )
}

export default function Demo() {
  const [manual, setManual] = useState(6)
  const attempts = useRef(0)
  const [feed, setFeed] = useState(10)
  const pages = useRef(0)
  const feedRoot = useRef<HTMLDivElement>(null)

  return (
    <div className="flex items-start gap-8">
      <section className="w-[420px]">
        <h2 className="mb-2 text-sm font-medium">Manual</h2>
        <div className="rounded-md border border-border">
          <Rows count={manual} />
        </div>
        <LoadMore
          auto={false}
          className="mt-2"
          onLoad={async () => {
            attempts.current += 1
            await wait(700)
            if (attempts.current === 1) throw new Error("offline")
            setManual((n) => n + 3)
            if (attempts.current >= 3) return false
          }}
        />
      </section>
      <section className="w-[420px]">
        <h2 className="mb-2 text-sm font-medium">Auto</h2>
        <div
          ref={feedRoot}
          id="feed"
          tabIndex={0}
          className="h-40 overflow-y-auto rounded-md border border-border"
        >
          <Rows count={feed} />
          <LoadMore
            rootRef={feedRoot}
            rootMargin="0px"
            onLoad={async () => {
              pages.current += 1
              await wait(700)
              setFeed((n) => n + 4)
              if (pages.current >= 3) return false
            }}
          />
        </div>
      </section>
    </div>
  )
}
