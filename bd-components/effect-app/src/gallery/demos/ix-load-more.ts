import { Effect, Schema } from "effect"
import { Command, UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { LoadMore, LoadMoreHook, loadMore, loadMoreHookInit } from "@/components/ui/ix-load-more"

const Message = UiSchema.TaggedEnum({
  RequestedManual: { manual: Schema.Boolean },
  FinishedManual: { id: Schema.Number },
  LeftManual: {},
  RequestedFeed: { manual: Schema.Boolean },
  FinishedFeed: { id: Schema.Number },
  LeftFeed: {}
})

// What `onLoad` did in React: wait, then fail on the first manual attempt and
// report `false` on the third load of either list. `useLoadMore`'s state is
// `loadMore.*` over `hook`, and the load's id is the attempt number.
const Wait = Command.make(
  "LoadMoreDemoWait",
  { args: { ms: Schema.Number, kind: Schema.Literals(["manual", "feed"]), id: Schema.Number } },
  ({ ms, kind, id }) =>
    Effect.sleep(ms).pipe(
      Effect.as(kind === "manual" ? Message.FinishedManual({ id }) : Message.FinishedFeed({ id }))
    )
)

const Demo = Html.component({
  name: "IxLoadMoreDemo",
  model: Schema.Struct({
    manual: Schema.Number,
    manualHook: LoadMoreHook,
    feed: Schema.Number,
    feedHook: LoadMoreHook
  }),
  message: Message
}).make({
  init: () => ({ manual: 6, manualHook: loadMoreHookInit(), feed: 10, feedHook: loadMoreHookInit() }),
  update: {
    RequestedManual: ($, { manual }) => {
      const [hook, id] = loadMore.request($.model.manualHook, { manual })
      const next = $.evolve({ manualHook: () => hook })
      return id === null ? next : next.run(Wait.make({ ms: 700, kind: "manual", id }))
    },
    FinishedManual: ($, { id }) =>
      id === 1
        ? $.evolve({ manualHook: (hook) => loadMore.failed(hook, id) })
        : $.evolve({
          manual: (n) => n + 3,
          manualHook: (hook) => loadMore.loaded(hook, id, id >= 3 ? false : undefined)
        }),
    LeftManual: ($) => $.evolve({ manualHook: (hook) => loadMore.sentinelLeft(hook) }),
    RequestedFeed: ($, { manual }) => {
      const [hook, id] = loadMore.request($.model.feedHook, { manual })
      const next = $.evolve({ feedHook: () => hook })
      return id === null ? next : next.run(Wait.make({ ms: 700, kind: "feed", id }))
    },
    FinishedFeed: ($, { id }) =>
      $.evolve({ feed: (n) => n + 4, feedHook: (hook) => loadMore.loaded(hook, id, id >= 3 ? false : undefined) }),
    LeftFeed: ($) => $.evolve({ feedHook: (hook) => loadMore.sentinelLeft(hook) })
  },
  view: (h, model) => {
    const rows = (count: number) =>
      h.ul.children(
        Array.from({ length: count }, (_, i) =>
          h.li.key(String(i)).class("flex h-9 items-center border-b border-border px-3 text-sm last:border-b-0").children(`Item ${i + 1}`)
        )
      )
    return h.div.class("flex items-start gap-8").children(
      h.section.class("w-[420px]").children(
        h.h2.class("mb-2 text-sm font-medium").children("Manual"),
        h.div.class("rounded-md border border-border").children(rows(model.manual)),
        LoadMore(h, {
          key: "manual",
          status: loadMore.status(model.manualHook),
          auto: false,
          className: "mt-2",
          onLoad: (manual) => Message.RequestedManual({ manual }),
          onSentinelLeave: () => Message.LeftManual()
        })
      ),
      h.section.class("w-[420px]").children(
        h.h2.class("mb-2 text-sm font-medium").children("Auto"),
        h.div
          .attr("id", "feed")
          .attr("tabindex", "0")
          .class("h-40 overflow-y-auto rounded-md border border-border")
          .children(
            rows(model.feed),
            LoadMore(h, {
              key: "feed",
              status: loadMore.status(model.feedHook),
              rootId: "feed",
              rootMargin: "0px",
              onLoad: (manual) => Message.RequestedFeed({ manual }),
              onSentinelLeave: () => Message.LeftFeed()
            })
          )
      )
    )
  }
})

export default Demo
