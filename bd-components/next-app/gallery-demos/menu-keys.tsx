"use client"
import { Menubar, MenubarContent, MenubarItem, MenubarMenu, MenubarTrigger } from "@/components/ui/menubar"

// Disabled items at both ends of a menu: Radix skips them, and when no
// enabled item lies beyond, an arrow key stays where it is. (A menubar, not
// the dropdown: the original dropdown never takes focus into its content.)
export default function Demo() {
  return (
    <div className="h-[320px]">
      <Menubar>
        <MenubarMenu>
          <MenubarTrigger>Edit</MenubarTrigger>
          <MenubarContent>
            <MenubarItem disabled>Cut</MenubarItem>
            <MenubarItem>Copy</MenubarItem>
            <MenubarItem>Paste</MenubarItem>
            <MenubarItem disabled>Delete</MenubarItem>
            <MenubarItem disabled>Select all</MenubarItem>
          </MenubarContent>
        </MenubarMenu>
      </Menubar>
    </div>
  )
}
