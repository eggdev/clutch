import { Menubar, MenubarItem, MenubarMenu } from "@/components/ui/menubar"
import { stateless } from "../demo.ts"

// Disabled items at both ends of a menu: Radix skips them, and when no
// enabled item lies beyond, an arrow key stays where it is. (A menubar, not
// the dropdown: the original dropdown never takes focus into its content.)
export default stateless("MenuKeysDemo", (h) =>
  h.div.class("h-[320px]").children(
    Menubar(h, {
      key: "bar",
      menus: [
        MenubarMenu(
          { value: "edit", trigger: "Edit" },
          MenubarItem({ value: "cut", disabled: true }, "Cut"),
          MenubarItem({ value: "copy" }, "Copy"),
          MenubarItem({ value: "paste" }, "Paste"),
          MenubarItem({ value: "delete", disabled: true }, "Delete"),
          MenubarItem({ value: "select-all", disabled: true }, "Select all")
        )
      ]
    })
  ))
