import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  ContextMenu,
  ContextMenuCheckboxItem,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub
} from "@/components/ui/context-menu"

const Message = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetPerson: { value: Schema.String }
})

export default Html.component({
  name: "ContextMenuDemo",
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
    h.div.class("flex h-[420px] items-start gap-8").children(
      ContextMenu(h, {
        key: "page",
        trigger: h.div
          .class("flex h-[150px] w-[300px] items-center justify-center rounded-md border border-dashed text-sm")
          .children("Right click here"),
        className: "w-64",
        nodes: [
          ContextMenuItem({ value: "back", inset: true }, "Back", ContextMenuShortcut(h).children("⌘[")),
          ContextMenuItem({ value: "forward", inset: true, disabled: true }, "Forward", ContextMenuShortcut(h).children("⌘]")),
          ContextMenuItem({ value: "reload", inset: true }, "Reload", ContextMenuShortcut(h).children("⌘R")),
          ContextMenuSub(
            { value: "more", inset: true, trigger: "More Tools", contentClassName: "w-48" },
            ContextMenuItem({ value: "save" }, "Save Page As...", ContextMenuShortcut(h).children("⇧⌘S")),
            ContextMenuItem({ value: "shortcut" }, "Create Shortcut..."),
            ContextMenuItem({ value: "window" }, "Name Window..."),
            ContextMenuSeparator(),
            ContextMenuItem({ value: "devtools" }, "Developer Tools")
          ),
          ContextMenuSeparator(),
          ContextMenuCheckboxItem(
            { value: "bookmarks", checked: model.bookmarks, onCheckedChange: (value) => Message.SetBookmarks({ value }) },
            "Show Bookmarks Bar",
            ContextMenuShortcut(h).children("⌘⇧B")
          ),
          ContextMenuCheckboxItem(
            { value: "urls", checked: model.urls, onCheckedChange: (value) => Message.SetUrls({ value }) },
            "Show Full URLs"
          ),
          ContextMenuSeparator(),
          ContextMenuLabel({ inset: true }, "People"),
          ContextMenuRadioGroup(
            { value: model.person, onValueChange: (value) => Message.SetPerson({ value }) },
            ContextMenuRadioItem({ value: "pedro" }, "Pedro Duarte"),
            ContextMenuRadioItem({ value: "colm" }, "Colm Tuite")
          )
        ]
      })
    )
})
