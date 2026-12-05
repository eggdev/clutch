import { Component } from "effect/ui"

// Every module in src/gallery/demos is a page of its own chunk. Its default
// export is a component with no props.
const modules = import.meta.glob<{ readonly default: any }>("../gallery/demos/*.ts")

const nameOf = (path: string) => path.slice("../gallery/demos/".length, -".ts".length)

export const demoNames: ReadonlyArray<string> = Object.keys(modules).map(nameOf).sort()

const lazies = new Map<string, any>()

/** The lazy component for a demo, or `undefined` when there is none. */
export const demoComponent = (name: string): any => {
  const load = modules[`../gallery/demos/${name}.ts`]
  if (load === undefined) return undefined
  let lazy = lazies.get(name)
  if (lazy === undefined) {
    lazy = Component.lazy(`Demo-${name}`, () => load().then((m) => m.default))
    lazies.set(name, lazy)
  }
  return lazy
}
