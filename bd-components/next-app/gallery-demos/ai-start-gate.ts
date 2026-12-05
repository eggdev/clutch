// Gallery helper (not a demo: the registry only lists .tsx files). Timed
// components run their schedule from mount, so a demo that starts the clock
// with a click can be compared at the same moments on both pages.
import { createElement, Fragment, useState, type ReactNode } from "react"

import { Button } from "@/components/ui/button"

export function StartGate({ children }: { children: ReactNode }) {
  const [started, setStarted] = useState(false)
  if (started) return createElement(Fragment, null, children)
  return createElement(Button, { variant: "outline", size: "sm", onClick: () => setStarted(true) }, "Start")
}
