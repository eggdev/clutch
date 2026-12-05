import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import {
  ActivityHook,
  activityHookInit,
  LiveActivity,
  liveActivity,
  makeLingerCommand
} from "@/components/ui/ix-live-activity"

const Message = UiSchema.TaggedEnum({
  ClickedStart: {},
  ClickedProgress: {},
  ClickedSucceed: {},
  ClickedFail: {},
  Dismissed: {},
  Lingered: { timer: Schema.Number }
})

// `useLiveActivity({ linger: 6000 })`: the timer that clears a finished activity.
const LINGER = 6000
const Linger = makeLingerCommand("IxLiveActivityDemoLinger", (timer) => Message.Lingered({ timer }))

const Demo = Html.component({
  name: "IxLiveActivityDemo",
  model: Schema.Struct({ hook: ActivityHook }),
  message: Message
}).make({
  init: () => ({ hook: activityHookInit() }),
  update: {
    ClickedStart: ($) => {
      const [hook] = liveActivity.start($.model.hook, {
        title: "Uploading report",
        detail: "quarterly-report.pdf · 4.2 MB",
        progress: 0.35
      })
      return $.evolve({ hook: () => hook })
    },
    ClickedProgress: ($) =>
      $.evolve({
        hook: (hook) => liveActivity.update(hook, { progress: Math.min(1, (hook.activity?.progress ?? 0) + 0.3) })
      }),
    ClickedSucceed: ($) => {
      const [hook, linger] = liveActivity.succeed($.model.hook, undefined, LINGER)
      return $.evolve({ hook: () => hook }).run(Linger.make(linger))
    },
    ClickedFail: ($) =>
      $.evolve({
        hook: (hook) =>
          liveActivity.fail(hook, { title: "Upload failed", detail: "The connection dropped" }, { label: "Retry" })
      }),
    Dismissed: ($) => $.evolve({ hook: (hook) => liveActivity.dismiss(hook) }),
    Lingered: ($, { timer }) => $.evolve({ hook: (hook) => liveActivity.lingered(hook, timer) })
  },
  view: (h, model) =>
    h.div.class("flex flex-col gap-6").children(
      h.div.class("flex gap-2").children(
        Button(h, { size: "sm" }).on("click", Message.ClickedStart()).children("Start"),
        Button(h, { size: "sm", variant: "secondary" }).on("click", Message.ClickedProgress()).children("Progress"),
        Button(h, { size: "sm", variant: "secondary" }).on("click", Message.ClickedSucceed()).children("Succeed"),
        Button(h, { size: "sm", variant: "secondary" }).on("click", Message.ClickedFail()).children("Fail")
      ),
      LiveActivity(h, {
        key: "activity",
        activity: model.hook.activity,
        onDismiss: () => Message.Dismissed(),
        onAction: () => Message.ClickedStart(),
        className: "h-16"
      })
    )
})

export default Demo
