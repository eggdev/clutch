import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { behavior } from "./_ai-shared.ts"
import styles from "./aicss-streaming-text.module.css"

// Ported from https://www.aicss.dev/components/streaming-text
//
// The original's effect starts a 9 ms interval when it mounts (and again when
// `text` changes) that reveals two more characters per tick and stops once
// the text is complete. A mount on the paragraph does the same: it starts
// with the element, restarts when `text` changes, keeps what was shown until
// the first new tick, and clears the interval on cleanup.

const StreamingMessage = UiSchema.TaggedEnum({
  Revealed: { shown: Schema.String }
})

const Streamer = behavior(
  "AiCssStreamingTextTicker",
  { text: Schema.String },
  ({ args, send }) => {
    const { text } = args
    let i = 0
    const id = setInterval(() => {
      i += 2
      send(StreamingMessage.Revealed({ shown: text.slice(0, i) }) as never)
      if (i >= text.length) clearInterval(id)
    }, 9)
    return () => clearInterval(id)
  }
)

export const AiCssStreamingTextComponent = Html.component({
  name: "AiCssStreamingText",
  props: Schema.Struct({ text: Schema.String }),
  model: Schema.Struct({ shown: Schema.String }),
  message: StreamingMessage
}).make({
  init: () => ({ shown: "" }),
  update: {
    Revealed: ($, { shown }) => $.evolve({ shown })
  },
  view: (h, model) => {
    const { text } = h.props
    const streaming = model.shown.length < text.length
    return h.p
      .attr("class", styles.prose)
      .onMount(Streamer({ text }))
      .children(
        model.shown,
        h.span.attr("class", streaming ? `${styles.caret} ${styles.caretSteady}` : styles.caret)
      )
  }
})

export interface AiCssStreamingTextOptions {
  readonly text: string
  readonly key?: string | undefined
}

const StreamingText = <M>(h: Html.H<M>, options: AiCssStreamingTextOptions) =>
  AiCssStreamingTextComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: { text: options.text }
  })

export { StreamingText, StreamingText as AiCssStreamingText }
