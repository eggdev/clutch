import { animate } from "motion"
import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { cn } from "@/lib/utils"
import { firstStyle, motion } from "@/lib/motion"
import { behavior } from "./_ai-shared.ts"

// Cursor: a card where an agent's text types itself out, with a blinking
// caret and an optional name label.
//
// Timing is the original's: the typing effect starts a `delay` timeout when
// the component mounts (and again when `text`, `speed`, `delay` or `loop`
// change), starts typing 100 ms later, and types one character each
// `speed + Math.random() * 40` ms. With `loop` it clears the text 2 s after
// the end and starts again after `delay`.

const CursorMessage = UiSchema.TaggedEnum({
  Started: {},
  Typed: { text: Schema.String },
  Finished: {},
  Cleared: {}
})

const Typer = behavior(
  "CursorTyper",
  { text: Schema.String, speed: Schema.Number, delay: Schema.Number, loop: Schema.Boolean },
  ({ args, send }) => {
    const { text, speed, delay, loop } = args
    let timeout: ReturnType<typeof setTimeout>
    let charIndex = 0

    const startTyping = () => {
      send(CursorMessage.Started() as never)
      charIndex = 0

      const typeChar = () => {
        if (charIndex < text.length) {
          send(CursorMessage.Typed({ text: text.slice(0, charIndex + 1) }) as never)
          charIndex++
          timeout = setTimeout(typeChar, speed + Math.random() * 40)
        } else {
          send(CursorMessage.Finished() as never)
          if (loop) {
            timeout = setTimeout(() => {
              send(CursorMessage.Cleared() as never)
              timeout = setTimeout(startTyping, delay)
            }, 2000)
          }
        }
      }

      timeout = setTimeout(typeChar, 100)
    }

    timeout = setTimeout(startTyping, delay)
    return () => clearTimeout(timeout)
  }
)

/**
 * The caret: `animate={{ opacity: [1, 0] }}` with `repeat: Infinity` and
 * `repeatType: "reverse"`. `motion()` in `@/lib/motion` takes its options as
 * JSON, which turns `Infinity` into `null`, so this mount calls motion's
 * `animate` itself.
 */
const Blink = behavior("CursorCaretBlink", {}, ({ node }) => {
  const controls = animate(node, { opacity: [1, 0] }, { duration: 0.6, repeat: Infinity, repeatType: "reverse" })
  return () => controls.stop()
})

const CARD_ENTER = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 }
} as const

const LABEL_ENTER = {
  initial: { opacity: 0, y: 4 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: 0.1 }
} as const

export const CursorComponent = Html.component({
  name: "Cursor",
  props: Schema.Struct({
    text: Schema.String,
    label: Schema.optional(Schema.String),
    color: Schema.String,
    speed: Schema.Number,
    delay: Schema.Number,
    loop: Schema.Boolean,
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({ displayedText: Schema.String, isTyping: Schema.Boolean }),
  message: CursorMessage
}).make({
  init: () => ({ displayedText: "", isTyping: false }),
  update: {
    Started: ($) => $.evolve({ isTyping: true, displayedText: "" }),
    Typed: ($, { text }) => $.evolve({ displayedText: text }),
    Finished: ($) => $.evolve({ isTyping: false }),
    Cleared: ($) => $.evolve({ displayedText: "" })
  },
  view: (h, model) => {
    const { text, label, color, speed, delay, loop, className } = h.props
    const showCard = model.isTyping || model.displayedText !== ""
    return h.div
      .attr("class", cn("relative inline-flex flex-col gap-2", className))
      .onMount(Typer({ text, speed, delay, loop }))
      .children(
        showCard
          ? h.div
            .key("card")
            .attr("class", "rounded-md border border-border/50 bg-card px-3 py-2 text-sm text-foreground shadow-sm ring-1 ring-border/20")
            .style({ ...firstStyle(CARD_ENTER), minHeight: "36px" })
            .onMount(motion(CARD_ENTER))
            .children(
              h.span.children(model.displayedText),
              h.span
                .attr("class", "inline-block w-[0.125rem] h-[0.875rem] ml-[0.0625rem] align-middle")
                .style({ backgroundColor: color, opacity: "1" })
                .onMount(Blink({}))
            )
          : null,
        label === undefined || label === ""
          ? null
          : h.div
            .key("label")
            .attr("class", "flex items-center gap-1.5")
            .style(firstStyle(LABEL_ENTER))
            .onMount(motion(LABEL_ENTER))
            .children(
              h.div.attr("class", "h-2.5 w-2.5 rounded-full shadow-sm").style({ backgroundColor: color }),
              h.span.attr("class", "text-xs font-medium text-muted-foreground").children(label)
            )
      )
  }
})

export interface CursorOptions {
  readonly key?: string | undefined
  readonly text: string
  readonly label?: string | undefined
  readonly color?: string | undefined
  readonly speed?: number | undefined
  readonly delay?: number | undefined
  readonly loop?: boolean | undefined
  readonly className?: string | undefined
}

const Cursor = <M>(h: Html.H<M>, options: CursorOptions) =>
  CursorComponent(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: {
      text: options.text,
      color: options.color ?? "var(--primary)",
      speed: options.speed ?? 60,
      delay: options.delay ?? 500,
      loop: options.loop ?? false,
      ...(options.label === undefined ? {} : { label: options.label }),
      ...(options.className === undefined ? {} : { className: options.className })
    }
  })

export { Cursor }
