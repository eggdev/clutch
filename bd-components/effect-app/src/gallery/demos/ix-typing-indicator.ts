import { Button } from "@/components/ui/button"
import { TypingIndicator, TypingPresence } from "@/components/ui/ix-typing-indicator"
import { gated } from "../ai-start-gate.ts"

export default gated("IxTypingIndicatorDemo", (h) =>
  TypingPresence(h, {
    key: "presence",
    view: (api) =>
      h.div.class("flex w-[420px] flex-col gap-6").children(
        h.div
          .key("slot")
          .class("flex h-12 items-center")
          .children(TypingIndicator(h, { key: "typing", typists: api.typists, sending: api.sending })),
        h.div.key("controls").class("flex flex-wrap gap-2").children(
          ...[
            ["Ada types", api.ping("Ada")],
            ["Ben types", api.ping("Ben")],
            ["Cleo types", api.ping("Cleo")],
            ["Ada sends", api.send("Ada")],
            ["Ben stops", api.clear("Ben")],
            ["Reset", api.reset()]
          ].map(([label, part]: any) =>
            part(Button(h, { variant: "outline", size: "sm" }).key(label)).children(label)
          )
        )
      )
  })
)
