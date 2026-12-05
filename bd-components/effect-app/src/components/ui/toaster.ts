import { Effect, Queue, Schema, Stream } from "effect"
import { Mount, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Toast, ToastProvider, ToastViewport } from "@/components/ui/toast"
import { getState, subscribe, type ToastContent, type ToasterToast } from "@/components/ui/use-toast"

// Toaster: shadcn's `<Toaster />`. It follows the toast store, draws every toast
// in it inside Radix's viewport, and drops a closed toast once its exit
// animation ends (Radix's `Presence`).

const ToasterMsg = UiSchema.TaggedEnum({
  Synced: { toasts: Schema.Any },
  Exited: { id: Schema.String }
})

type ToasterMessage = typeof ToasterMsg.Type

/** `useToast`'s `useEffect`: follow the store while the Toaster is drawn. */
const FollowStore = Mount.makeStream("ToasterFollowStore", { args: {} }, () =>
  Stream.callback<ToasterMessage>((queue) =>
    Effect.gen(function*() {
      const sync = (state: { readonly toasts: ReadonlyArray<ToasterToast> }) =>
        Queue.offerUnsafe(queue, ToasterMsg.Synced({ toasts: state.toasts }))
      const unsubscribe = subscribe(sync)
      // The store may have moved between the first render and this mount.
      sync(getState())
      yield* Effect.addFinalizer(() => Effect.sync(unsubscribe))
    })
  )
)

const provider = ToastProvider()

const contentOf = (h: Html.H<any>, content: ToastContent) => typeof content === "function" ? content(h) : content

const ToasterState = Html.component({
  name: "Toaster",
  model: Schema.Struct({
    toasts: Schema.Any,
    /** Toasts that closed and finished their exit animation. */
    exited: Schema.Array(Schema.String)
  }),
  message: ToasterMsg
}).make({
  init: () => ({ toasts: getState().toasts, exited: [] as ReadonlyArray<string> }),
  update: {
    Synced: ($, { toasts }) => {
      const list = toasts as ReadonlyArray<ToasterToast>
      // A toast the store forgot, or opened again, can leave the list.
      const exited = $.model.exited.filter((id) => list.some((t) => t.id === id && t.open === false))
      return $.evolve({ toasts: list, exited })
    },
    Exited: ($, { id }) => $.model.exited.includes(id) ? $.model : $.evolve({ exited: [...$.model.exited, id] })
  },
  view: (h, model) => {
    const toasts = (model.toasts as ReadonlyArray<ToasterToast>).filter((t) => !model.exited.includes(t.id))
    return ToastViewport(h, {
      listMount: FollowStore({}),
      children: toasts.map(({ id, title, description, action, variant, className, duration, open, onOpenChange, type }) =>
        Toast(h, provider, {
          key: h.id("toast", id),
          ...(variant === undefined ? {} : { variant }),
          ...(className === undefined ? {} : { className }),
          ...(duration === undefined ? {} : { duration }),
          ...(type === undefined ? {} : { type }),
          ...(open === undefined ? {} : { open }),
          onOpenChange: (next) => {
            onOpenChange?.(next)
            return undefined
          },
          onExited: () => ToasterMsg.Exited({ id }),
          view: (t) => [
            h.div.attr("class", "grid gap-1").children(
              title && t.title().children(contentOf(h, title) as any),
              description && t.description().children(contentOf(h, description) as any)
            ),
            typeof action === "function"
              ? action(h, t) as any
              : action && t.action({ altText: action.altText, ...(action.className === undefined ? {} : { className: action.className }) })
                .on("click", () => {
                  action.onClick?.()
                  return undefined
                })
                .children(action.label),
            t.close()
          ]
        })
      )
    })
  }
})

const Toaster = <M>(h: Html.H<M>, options: { readonly key?: string | undefined } = {}) =>
  ToasterState(h, options.key === undefined ? {} : { key: options.key })

export { Toaster }
