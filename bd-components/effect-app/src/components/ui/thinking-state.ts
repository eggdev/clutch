import type { Html } from "effect/ui/html"

import styles from "./thinking-state.module.css"

// Ported from https://www.aicss.dev/components/thinking-state

/** The shimmering "Thinking" label. Returns the `<span>` builder. */
const ThinkingState = <M>(h: Html.H<M>, _options: { readonly key?: string | undefined } = {}) =>
  h.span.attr("class", styles.shimmer).children("Thinking")

export { ThinkingState }
