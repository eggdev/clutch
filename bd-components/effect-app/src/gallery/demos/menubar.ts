import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"

import {
  Menubar,
  MenubarCheckboxItem,
  MenubarItem,
  MenubarMenu,
  MenubarRadioGroup,
  MenubarRadioItem,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub
} from "@/components/ui/menubar"

const Message = UiSchema.TaggedEnum({
  SetBookmarks: { value: Schema.Boolean },
  SetUrls: { value: Schema.Boolean },
  SetProfile: { value: Schema.String }
})

export default Html.component({
  name: "MenubarDemo",
  model: Schema.Struct({ bookmarks: Schema.Boolean, urls: Schema.Boolean, profile: Schema.String }),
  message: Message
}).make({
  init: () => ({ bookmarks: false, urls: true, profile: "benoit" }),
  update: {
    SetBookmarks: ($, { value }) => $.evolve({ bookmarks: value }),
    SetUrls: ($, { value }) => $.evolve({ urls: value }),
    SetProfile: ($, { value }) => $.evolve({ profile: value })
  },
  view: (h, model) =>
    h.div.class("h-[360px]").children(
      Menubar(h, {
        key: "bar",
        menus: [
          MenubarMenu(
            { value: "file", trigger: "File" },
            MenubarItem({ value: "new-tab" }, "New Tab", MenubarShortcut(h).children("⌘T")),
            MenubarItem({ value: "new-window" }, "New Window", MenubarShortcut(h).children("⌘N")),
            MenubarItem({ value: "incognito", disabled: true }, "New Incognito Window"),
            MenubarSeparator(),
            MenubarSub(
              { value: "share", trigger: "Share" },
              MenubarItem({ value: "email" }, "Email link"),
              MenubarItem({ value: "messages" }, "Messages"),
              MenubarItem({ value: "notes" }, "Notes")
            ),
            MenubarSeparator(),
            MenubarItem({ value: "print" }, "Print...", MenubarShortcut(h).children("⌘P"))
          ),
          MenubarMenu(
            { value: "edit", trigger: "Edit" },
            MenubarItem({ value: "undo" }, "Undo", MenubarShortcut(h).children("⌘Z")),
            MenubarItem({ value: "redo" }, "Redo", MenubarShortcut(h).children("⇧⌘Z")),
            MenubarSeparator(),
            MenubarSub(
              { value: "find", trigger: "Find" },
              MenubarItem({ value: "search-web" }, "Search the web"),
              MenubarSeparator(),
              MenubarItem({ value: "find-item" }, "Find..."),
              MenubarItem({ value: "find-next" }, "Find Next"),
              MenubarItem({ value: "find-previous" }, "Find Previous")
            ),
            MenubarSeparator(),
            MenubarItem({ value: "cut" }, "Cut"),
            MenubarItem({ value: "copy" }, "Copy"),
            MenubarItem({ value: "paste" }, "Paste")
          ),
          MenubarMenu(
            { value: "view", trigger: "View" },
            MenubarCheckboxItem(
              { value: "bookmarks", checked: model.bookmarks, onCheckedChange: (value) => Message.SetBookmarks({ value }) },
              "Always Show Bookmarks Bar"
            ),
            MenubarCheckboxItem(
              { value: "urls", checked: model.urls, onCheckedChange: (value) => Message.SetUrls({ value }) },
              "Always Show Full URLs"
            ),
            MenubarSeparator(),
            MenubarItem({ value: "reload", inset: true }, "Reload", MenubarShortcut(h).children("⌘R")),
            MenubarItem({ value: "force-reload", inset: true, disabled: true }, "Force Reload", MenubarShortcut(h).children("⇧⌘R")),
            MenubarSeparator(),
            MenubarItem({ value: "fullscreen", inset: true }, "Toggle Fullscreen"),
            MenubarSeparator(),
            MenubarItem({ value: "sidebar", inset: true }, "Hide Sidebar")
          ),
          MenubarMenu(
            { value: "profiles", trigger: "Profiles" },
            MenubarRadioGroup(
              { value: model.profile, onValueChange: (value) => Message.SetProfile({ value }) },
              MenubarRadioItem({ value: "andy" }, "Andy"),
              MenubarRadioItem({ value: "benoit" }, "Benoit"),
              MenubarRadioItem({ value: "luis" }, "Luis")
            ),
            MenubarSeparator(),
            MenubarItem({ value: "edit-profile", inset: true }, "Edit..."),
            MenubarSeparator(),
            MenubarItem({ value: "add-profile", inset: true }, "Add Profile...")
          )
        ]
      })
    )
})
