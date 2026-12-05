import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import CalculatorNode from "lucide/dist/esm/icons/calculator.js"
import CreditCardNode from "lucide/dist/esm/icons/credit-card.js"
import SettingsNode from "lucide/dist/esm/icons/settings.js"
import SmileNode from "lucide/dist/esm/icons/smile.js"
import UserNode from "lucide/dist/esm/icons/user.js"

import { Button } from "@/components/ui/button"
import { Command, CommandDialog, CommandShortcut } from "@/components/ui/command"
import { Calendar, define, Icon } from "@/lib/icons"

const Calculator = define("calculator", CalculatorNode)
const CreditCard = define("credit-card", CreditCardNode)
const Settings = define("settings", SettingsNode)
const Smile = define("smile", SmileNode)
const User = define("user", UserNode)

const Message = UiSchema.TaggedEnum({
  Picked: { value: Schema.String },
  Chose: { value: Schema.String },
  SetOpen: { open: Schema.Boolean }
})

const icon = "mr-2 h-4 w-4"

export default Html.component({
  name: "CommandDemo",
  model: Schema.Struct({ open: Schema.Boolean, picked: Schema.String }),
  message: Message
}).make({
  init: () => ({ open: false, picked: "none" }),
  update: {
    Picked: ($, { value }) => $.evolve({ picked: value }),
    Chose: ($, { value }) => $.evolve({ picked: value, open: false }),
    SetOpen: ($, { open }) => $.evolve({ open })
  },
  view: (h, model) => {
    const pick = (value: string) => Message.Picked({ value })
    return h.div.class("flex w-[450px] flex-col gap-6").children(
      Command(h, {
        key: "inline",
        className: "rounded-lg border shadow-md",
        view: (c) => [
          c.input({ placeholder: "Type a command or search..." }),
          c.list(
            {},
            c.empty({}, "No results found."),
            c.group(
              { heading: "Suggestions" },
              c.item({ value: "Calendar", onSelect: pick }, Icon(h, Calendar, { className: icon }), h.span.children("Calendar")),
              c.item({ value: "Search Emoji", onSelect: pick }, Icon(h, Smile, { className: icon }), h.span.children("Search Emoji")),
              c.item({ value: "Calculator", disabled: true }, Icon(h, Calculator, { className: icon }), h.span.children("Calculator"))
            ),
            c.separator(),
            c.group(
              { heading: "Settings" },
              c.item(
                { value: "Profile⌘P", onSelect: pick },
                Icon(h, User, { className: icon }),
                h.span.children("Profile"),
                CommandShortcut(h).children("⌘P")
              ),
              c.item(
                { value: "Billing⌘B", onSelect: pick },
                Icon(h, CreditCard, { className: icon }),
                h.span.children("Billing"),
                CommandShortcut(h).children("⌘B")
              ),
              c.item(
                { value: "Settings⌘S", onSelect: pick },
                Icon(h, Settings, { className: icon }),
                h.span.children("Settings"),
                CommandShortcut(h).children("⌘S")
              )
            )
          )
        ]
      }),
      h.p.class("text-sm text-muted-foreground").children(`Picked: ${model.picked}`),
      Button(h, { variant: "outline", className: "w-fit" })
        .on("click", Message.SetOpen({ open: true }))
        .children("Open command palette"),
      CommandDialog(h, {
        key: "palette",
        open: model.open,
        onOpenChange: (open) => Message.SetOpen({ open }),
        view: (c) => [
          c.input({ placeholder: "Type a command or search..." }),
          c.list(
            {},
            c.empty({}, "No results found."),
            c.group(
              { heading: "Suggestions" },
              c.item(
                { value: "Calendar", onSelect: (value) => Message.Chose({ value }) },
                Icon(h, Calendar, { className: icon }),
                h.span.children("Calendar")
              ),
              c.item(
                { value: "Search Emoji", onSelect: (value) => Message.Chose({ value }) },
                Icon(h, Smile, { className: icon }),
                h.span.children("Search Emoji")
              )
            ),
            c.separator(),
            c.group(
              { heading: "Settings" },
              c.item(
                { value: "Profile⌘P", onSelect: (value) => Message.Chose({ value }) },
                Icon(h, User, { className: icon }),
                h.span.children("Profile"),
                CommandShortcut(h).children("⌘P")
              )
            )
          )
        ]
      })
    )
  }
})
