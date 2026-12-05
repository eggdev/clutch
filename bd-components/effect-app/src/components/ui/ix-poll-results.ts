import { animate } from "motion"
import { Schema } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { firstStyle, motion, Presence, presence, reducedMotion } from "@/lib/motion"
import { cn } from "@/lib/utils"
import { behavior, freeze } from "./_motion-small.ts"
import { Timer } from "./_motion-small-b.ts"

const FILL = { type: "spring", stiffness: 210, damping: 34, mass: 0.9 } as const

const POP = { type: "spring", stiffness: 640, damping: 22, mass: 0.7 } as const
const EASE = [0.23, 1, 0.32, 1] as const
const ENTER = { duration: 0.2, ease: EASE } as const
const STILL = { duration: 0 } as const

export type PollOption = {
  id: string
  label: string
  votes: number
}

export type PollRow = PollOption & { share: number; winner: boolean; mine: boolean }

/**
 * `usePollResults`, the pure part: the rows with their share of the votes,
 * which of them lead, and which one is the chosen one. The choice itself
 * (`defaultValue`, `value`, `vote`) lives in the `PollResults` component.
 */
export function pollRows(options: ReadonlyArray<PollOption>, chosen: string | null) {
  const total = options.reduce((sum, o) => sum + Math.max(0, o.votes), 0)
  const top = options.reduce((best, o) => (o.votes > best ? o.votes : best), 0)
  const rows: Array<PollRow> = options.map((option) => ({
    ...option,
    share: total > 0 ? Math.max(0, option.votes) / total : 0,
    winner: total > 0 && option.votes === top,
    mine: option.id === chosen
  }))
  return { rows, total, chosen, revealed: chosen !== null }
}

// -----------------------------------------------------------------------------
// The fill: a spring from the last share to the new one, writing the clip and
// the percentage readout on every frame, reporting when it lands
// -----------------------------------------------------------------------------

const PollMessage = UiSchema.TaggedEnum({
  Pressed: { id: Schema.String },
  Landed: { id: Schema.String },
  Spoke: { token: Schema.String }
})

export const PollResultsEvents = UiSchema.TaggedEnum({
  Voted: { id: Schema.String }
})

const clip = (p: number) => `inset(0 ${((1 - p) * 100).toFixed(2)}% 0 0 round 5px)`

const progressOf = new WeakMap<HTMLElement, number>()

const Fill = behavior(
  "IxPollFill",
  { id: Schema.String, share: Schema.Number, revealed: Schema.Boolean, reduced: Schema.Boolean },
  ({ node, args, send }) => {
    const bar = node.children[0] as HTMLElement | undefined
    const readout = node.children[1]?.children[2]?.children[1] as HTMLElement | undefined
    const write = (p: number) => {
      progressOf.set(node, p)
      if (bar) bar.style.clipPath = clip(p)
      if (readout) {
        const next = `${Math.round(p * 100)}%`
        if (readout.textContent !== next) readout.textContent = next
      }
    }
    if (!args.revealed) return
    const landed = () => send(PollMessage.Landed({ id: args.id }) as never)
    if (args.reduced) {
      write(args.share)
      landed()
      return
    }
    const controls = animate(progressOf.get(node) ?? 0, args.share, { ...FILL, onUpdate: write } as never)
    void controls.finished.then(landed, () => undefined)
    return () => controls.stop()
  }
)

const Tick = (h: Html.H<any>) =>
  h.svg
    .attrs({ viewBox: "0 0 256 256", width: "11", height: "11", fill: "none", "aria-hidden": "true" })
    .children(
      h.polyline.attrs({
        points: "216 72 104 184 48 128",
        stroke: "currentColor",
        "stroke-width": "26",
        "stroke-linecap": "round",
        "stroke-linejoin": "round"
      })
    )

const PollState = Html.component({
  name: "IxPollResults",
  props: Schema.Struct({
    uid: Schema.String,
    label: Schema.String,
    options: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String, votes: Schema.Number })),
    value: Schema.optional(Schema.NullOr(Schema.String)),
    defaultValue: Schema.optional(Schema.NullOr(Schema.String)),
    className: Schema.optional(Schema.String)
  }),
  model: Schema.Struct({
    internal: Schema.NullOr(Schema.String),
    landed: Schema.Array(Schema.String),
    spoken: Schema.String
  }),
  message: PollMessage,
  events: PollResultsEvents
}).make({
  init: ($) => ({ internal: $.props.defaultValue ?? null, landed: [], spoken: "" }),
  update: {
    Pressed: ($, { id }) => {
      const controlled = $.props.value !== undefined
      const chosen = controlled ? $.props.value : $.model.internal
      if (chosen !== null) return $.model
      return (controlled ? $.evolve({}) : $.evolve({ internal: id })).emit(PollResultsEvents.Voted({ id }))
    },
    Landed: ($, { id }) => ($.model.landed.includes(id) ? $.model : $.evolve({ landed: [...$.model.landed, id] })),
    Spoke: ($, { token }) => ($.model.spoken === token ? $.model : $.evolve({ spoken: token }))
  },
  view: (h, model) => {
    const { uid, label, options, className } = h.props
    const reduced = reducedMotion()
    const chosen = h.props.value !== undefined ? h.props.value : model.internal
    const poll = pollRows(options, chosen)
    const winner = poll.rows.find((r) => r.winner)
    const announcement = poll.revealed
      ? winner
        ? `Results: ${winner.label} leads with ${Math.round(winner.share * 100)} percent of ${poll.total} votes`
        : `Results shown, ${poll.total} votes`
      : ""

    return h.div
      .attrs({ role: "group", "aria-label": label })
      .attr("class", cn("w-full", className))
      .children(
        h.p.attr("class", "mb-2.5 text-[0.8125rem] font-medium text-foreground").children(label),
        h.div.attr("class", "space-y-1.5").children(
          poll.rows.map((row) => {
            const revealed = poll.revealed
            const landed = model.landed.includes(row.id)
            const readout = { initial: false as const, animate: { opacity: revealed ? 1 : 0 }, transition: reduced ? STILL : ENTER }
            return h.button
              .key(`${uid}-row-${row.id}`)
              .attrs({ type: "button", "aria-disabled": String(revealed) as "true" | "false" })
              .attr("aria-pressed", revealed ? (String(row.mine) as "true" | "false") : undefined)
              .attr(
                "class",
                `group relative h-9 w-full overflow-hidden rounded-md border text-left outline-none transition-[border-color,background-color,box-shadow,transform] duration-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-0 ${
                  revealed
                    ? "cursor-default border-border bg-muted"
                    : "border-border bg-card shadow-sm hover:bg-muted active:translate-y-px active:shadow-none"
                }`
              )
              .on("click", PollMessage.Pressed({ id: row.id }))
              .onMount(Fill({ id: row.id, share: row.share, revealed, reduced }))
              .children(
                h.span
                  .key("bar")
                  .attr("aria-hidden", "true")
                  .attr("class", `absolute inset-[0.1875rem] rounded-sm ${row.mine ? "bg-[var(--ring)]/20" : "bg-foreground/10"}`)
                  .style({ clipPath: clip(0) }),
                h.span.key("body").attr("class", "relative flex h-full items-center gap-2 px-3").children(
                  h.span
                    .attr(
                      "class",
                      `min-w-0 flex-1 truncate text-[0.8125rem] transition-[color,font-weight] duration-base ${
                        revealed && row.winner
                          ? "font-medium text-foreground"
                          : "text-muted-foreground group-hover:text-foreground"
                      }`
                    )
                    .children(row.label),
                  h.span.attr("class", "grid size-4 shrink-0 place-items-center").children(
                    Presence(h as any, {
                      key: `${uid}-win-${row.id}`,
                      props: presence({
                        present: revealed && row.winner && landed,
                        initial: reduced ? { opacity: 0 } : { opacity: 0, scale: 0.4 },
                        animate: { opacity: 1, scale: 1 },
                        exit: { opacity: 0, transition: STILL },
                        transition: reduced ? STILL : POP,
                        initialOnMount: false
                      }),
                      view: (p: any) => p.element(h.span.attr("class", "text-foreground"))?.children(Tick(h))
                    } as any) as any
                  ),
                  h.span.attr("class", "relative grid shrink-0 text-right").children(
                    h.span
                      .key("ghost")
                      .attr("aria-hidden", "true")
                      .attr("class", "invisible col-start-1 row-start-1 font-mono text-[0.6875rem] tabular-nums")
                      .children("100%"),
                    h.span
                      .key("readout")
                      .attr("aria-hidden", "true")
                      .attr("class", "col-start-1 row-start-1 font-mono text-[0.6875rem] tabular-nums text-muted-foreground")
                      .style(freeze(`${uid}-${row.id}`, "readout", () => firstStyle(readout)))
                      .onMount(motion(readout))
                      .children("0%")
                  )
                )
              )
          })
        ),
        h.p.attr("class", "mt-2 h-4 font-mono text-[0.6563rem] tabular-nums text-muted-foreground/70").children(
          (() => {
            const o = {
              initial: false as const,
              animate: { opacity: poll.revealed ? 1 : 0 },
              transition: reduced ? STILL : { ...ENTER, delay: 0.4 }
            }
            return h.span
              .key("total")
              .attr("class", "inline-block")
              .style(freeze(uid, "total", () => firstStyle(o)))
              .onMount(motion(o))
              .children(`${poll.total.toLocaleString("en-US")} votes`)
          })()
        ),
        h.span
          .attr("role", "status")
          .attr("class", "sr-only")
          .onMount(Timer({ token: announcement, ms: announcement === "" ? -1 : 700 }).pipe(Mount.map((t) => PollMessage.Spoke({ token: t.token }))))
          .children(model.spoken)
      )
  }
})

export interface PollResultsOptions<M> {
  /** Tells two polls in one view apart. */
  readonly key: string
  readonly options: ReadonlyArray<PollOption>
  readonly label: string
  /** The chosen option id; with it the poll is controlled. */
  readonly value?: string | null | undefined
  readonly defaultValue?: string | null | undefined
  readonly onVote?: ((id: string) => M | undefined) | undefined
  readonly className?: string | undefined
}

/** A poll that reveals the results with a filling bar once an option is picked. */
export const PollResults = <M>(h: Html.H<M>, o: PollResultsOptions<M>) =>
  PollState(h, {
    key: o.key,
    props: {
      uid: h.id("poll-results", o.key),
      label: o.label,
      options: o.options.map((x) => ({ ...x })),
      ...(o.value === undefined ? {} : { value: o.value }),
      ...(o.defaultValue === undefined ? {} : { defaultValue: o.defaultValue }),
      ...(o.className === undefined ? {} : { className: o.className })
    },
    onEmit: { Voted: ({ id }: { id: string }) => o.onVote?.(id) }
  } as any)
