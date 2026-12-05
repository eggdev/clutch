// Shared by team-members, invite-people and roles-permissions: the roles, the
// sample team and a role picker built on the dropdown menu.
import type { Html } from "effect/ui/html"

import { DropdownMenu, DropdownMenuRadioGroup, DropdownMenuRadioItem } from "@/components/ui/dropdown-menu"
import { ChevronDown, Icon } from "@/lib/icons"
import { cn } from "@/lib/utils"

export const ASSIGNABLE_ROLES = ["Admin", "Practitioner", "Front desk", "Read only"] as const

export interface Member {
  readonly id: string
  readonly name: string
  readonly role: string
  readonly seen: string
}

export const emailFor = (name: string): string => `${name.toLowerCase().replace(/\s+/g, ".")}@harbourstreet.clinic`

export const TEAM: ReadonlyArray<Member> = [
  { id: "ao", name: "Amara Okafor", role: "Owner", seen: "Active now" },
  { id: "tl", name: "Tomas Lindqvist", role: "Practitioner", seen: "Active now" },
  { id: "pr", name: "Priya Raman", role: "Practitioner", seen: "Active 20 minutes ago" },
  { id: "jw", name: "Jonah Whitfield", role: "Front desk", seen: "Active now" },
  { id: "mt", name: "Mei Tanaka", role: "Practitioner", seen: "Active yesterday" },
  { id: "rd", name: "Rafael Duarte", role: "Admin", seen: "Active now" },
  { id: "sb", name: "Sofia Brandt", role: "Front desk", seen: "Active 1 hour ago" }
]

export interface RoleMenuOptions<M> {
  readonly key: string
  readonly value: string
  readonly roles?: ReadonlyArray<string> | undefined
  readonly onChange: (role: string) => M | undefined
  /** The trigger's accessible name. */
  readonly label: string
  readonly className?: string | undefined
}

/** A text button that opens a menu of roles, the current one marked. */
export const RoleMenu = <M>(h: Html.H<M>, options: RoleMenuOptions<M>) =>
  DropdownMenu(h, {
    key: options.key,
    align: "end",
    className: "w-40",
    trigger: h.button
      .attr("type", "button")
      .attr("aria-label", options.label)
      .attr(
        "class",
        cn(
          "inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-semibold outline-none transition-colors hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring",
          options.className
        )
      )
      .children(options.value, Icon(h, ChevronDown, { className: "size-3.5 text-muted-foreground" })),
    nodes: [
      DropdownMenuRadioGroup(
        { value: options.value, onValueChange: options.onChange },
        ...(options.roles ?? ASSIGNABLE_ROLES).map((role) => DropdownMenuRadioItem({ value: role }, role))
      )
    ]
  })
