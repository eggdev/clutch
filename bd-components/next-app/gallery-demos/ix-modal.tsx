"use client"
import { useRef, useState } from "react"
import { Modal } from "@/components/ui/ix-modal"

const long = Array.from({ length: 14 }, (_, i) => `Clause ${i + 1}: residents agree to the community guidelines for unit ${300 + i}.`).join(" ")

export default function Demo() {
  const [tour, setTour] = useState(false)
  const [terms, setTerms] = useState(false)
  const nameRef = useRef<HTMLInputElement>(null)
  return (
    <div className="flex w-[480px] flex-col gap-3 overflow-hidden [transform:translateZ(0)]">
      <div className="flex items-center gap-2">
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setTour(true)}
          type="button"
        >
          Book a tour
        </button>
        <button
          className="rounded-md border border-border px-3 py-1 text-sm"
          onClick={() => setTerms(true)}
          type="button"
        >
          Read terms
        </button>
        <span className="text-sm text-muted-foreground">{`tour ${tour ? "open" : "closed"}, terms ${terms ? "open" : "closed"}`}</span>
      </div>
      <p className="text-sm text-muted-foreground">
        A modal traps focus, locks scroll and mutes the page behind it. Escape or a click on the scrim closes it.
      </p>
      <Modal
        open={tour}
        onClose={() => setTour(false)}
        title="Book a tour"
        description="Pick a time and we will confirm by email."
        initialFocusRef={nameRef}
        footer={
          <>
            <button
              className="rounded-md border border-border px-3 py-1 text-sm"
              onClick={() => setTour(false)}
              type="button"
            >
              Cancel
            </button>
            <button
              className="rounded-md border border-border bg-primary px-3 py-1 text-sm text-primary-foreground"
              onClick={() => setTour(false)}
              type="button"
            >
              Confirm
            </button>
          </>
        }
      >
        <label className="flex flex-col gap-1">
          <span className="text-muted-foreground">Name</span>
          <input
            ref={nameRef}
            className="rounded-md border border-border bg-background px-2 py-1 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            placeholder="Your name"
          />
        </label>
      </Modal>
      <Modal
        open={terms}
        onClose={() => setTerms(false)}
        title="Community terms"
        showClose={false}
        closeOnBackdrop={false}
        maxWidth={380}
        maxHeight="320px"
        footer={
          <button
            className="rounded-md border border-border px-3 py-1 text-sm"
            onClick={() => setTerms(false)}
            type="button"
          >
            Got it
          </button>
        }
      >
        <p>{long}</p>
      </Modal>
    </div>
  )
}
