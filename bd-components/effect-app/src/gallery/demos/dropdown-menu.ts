import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub
} from "@/components/ui/dropdown-menu"

const Message = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetPerson: { value: Schema.String }
})

export default Html.component({
  name: "DropdownMenuDemo",
  model: Schema.Struct({ bookmarks: Schema.Boolean, urls: Schema.Boolean, person: Schema.String }),
  message: Message
}).make({
  init: () => ({ bookmarks: true, urls: false, person: "pedro" }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetPerson: ($, { value }) => $.evolve({ person: value })
  },
  view: (h, model) =>
    h.div.class("flex h-[560px] items-start gap-8").children(
      DropdownMenu(h, {
        key: "open",
        trigger: Button(h, { variant: "outline" }).children("Open"),
        className: "w-56",
        nodes: [
          DropdownMenuLabel({}, "My Account"),
          DropdownMenuSeparator(),
          DropdownMenuGroup(
            DropdownMenuItem({ value: "profile" }, "Profile", DropdownMenuShortcut(h).children("⇧⌘P")),
            DropdownMenuItem({ value: "billing" }, "Billing", DropdownMenuShortcut(h).children("⌘B")),
            DropdownMenuItem({ value: "settings" }, "Settings", DropdownMenuShortcut(h).children("⌘S")),
            DropdownMenuItem({ value: "shortcuts", disabled: true }, "Keyboard shortcuts")
          ),
          DropdownMenuSeparator(),
          DropdownMenuGroup(
            DropdownMenuItem({ value: "team" }, "Team"),
            DropdownMenuSub(
              { value: "invite", trigger: "Invite users" },
              DropdownMenuItem({ value: "email" }, "Email"),
              DropdownMenuItem({ value: "message" }, "Message"),
              DropdownMenuSeparator(),
              DropdownMenuItem({ value: "more" }, "More...")
            ),
            DropdownMenuItem({ value: "new-team" }, "New Team")
          ),
          DropdownMenuSeparator(),
          DropdownMenuItem({ value: "github" }, "GitHub"),
          DropdownMenuItem({ value: "support" }, "Support"),
          DropdownMenuSeparator(),
          DropdownMenuItem({ value: "logout" }, "Log out", DropdownMenuShortcut(h).children("⇧⌘Q"))
        ]
      }),
      DropdownMenu(h, {
        key: "view",
        trigger: Button(h, { variant: "outline" }).children("View"),
        className: "w-56",
        nodes: [
          DropdownMenuLabel({}, "Appearance"),
          DropdownMenuSeparator(),
          DropdownMenuCheckboxItem(
            { value: "bookmarks", checked: model.bookmarks, onCheckedChange: (value) => Message.SetBookmarks({ value }) },
            "Show bookmarks"
          ),
          DropdownMenuCheckboxItem(
            { value: "urls", checked: model.urls, onCheckedChange: (value) => Message.SetUrls({ value }) },
            "Show full URLs"
          ),
          DropdownMenuSeparator(),
          DropdownMenuLabel({ inset: true }, "People"),
          DropdownMenuRadioGroup(
            { value: model.person, onValueChange: (value) => Message.SetPerson({ value }) },
            ...[
              { value: "pedro", name: "Pedro Duarte" },
              { value: "colm", name: "Colm Tuite" }
            ].map((person) => DropdownMenuRadioItem({ value: person.value }, person.name)),
            DropdownMenuRadioItem({ value: "ana", disabled: true }, "Ana Silva")
          )
        ]
      }),
      Button(h, { variant: "secondary" }).children("Outside")
    )
})
