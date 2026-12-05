// Shared by the Account and team blocks (settings-page, settings-command,
// security-settings, team-members, invite-people, team-directory,
// roles-permissions, profile-page): lucide icons the shared icon set lacks,
// the five-hue avatar palette and the sample people.
import type { Html } from "effect/ui/html"

import { define } from "@/lib/icons"
import BellNode from "lucide/dist/esm/icons/bell.js"
import CalendarDaysNode from "lucide/dist/esm/icons/calendar-days.js"
import CreditCardNode from "lucide/dist/esm/icons/credit-card.js"
import GlobeNode from "lucide/dist/esm/icons/globe.js"
import LaptopNode from "lucide/dist/esm/icons/laptop.js"
import LockNode from "lucide/dist/esm/icons/lock.js"
import MapPinNode from "lucide/dist/esm/icons/map-pin.js"
import PencilNode from "lucide/dist/esm/icons/pencil.js"
import Share2Node from "lucide/dist/esm/icons/share-2.js"
import ShieldCheckNode from "lucide/dist/esm/icons/shield-check.js"
import SmartphoneNode from "lucide/dist/esm/icons/smartphone.js"
import TabletNode from "lucide/dist/esm/icons/tablet.js"
import Trash2Node from "lucide/dist/esm/icons/trash-2.js"
import TriangleAlertNode from "lucide/dist/esm/icons/triangle-alert.js"
import UserNode from "lucide/dist/esm/icons/user.js"
import UserPlusNode from "lucide/dist/esm/icons/user-plus.js"
import XNode from "lucide/dist/esm/icons/x.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import MailNode from "lucide/dist/esm/icons/mail.js"
import MinusNode from "lucide/dist/esm/icons/minus.js"
import SlidersNode from "lucide/dist/esm/icons/sliders-horizontal.js"
import { cn } from "@/lib/utils"

export const BellIcon = define("bell", BellNode)
export const CalendarDaysIcon = define("calendar-days", CalendarDaysNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const CreditCardIcon = define("credit-card", CreditCardNode)
export const GlobeIcon = define("globe", GlobeNode)
export const LaptopIcon = define("laptop", LaptopNode)
export const LockIcon = define("lock", LockNode)
export const MailIcon = define("mail", MailNode)
export const MapPinIcon = define("map-pin", MapPinNode)
export const MinusIcon = define("minus", MinusNode)
export const PencilIcon = define("pencil", PencilNode)
export const Share2Icon = define("share-2", Share2Node)
export const ShieldCheckIcon = define("shield-check", ShieldCheckNode)
export const SlidersIcon = define("sliders-horizontal", SlidersNode)
export const SmartphoneIcon = define("smartphone", SmartphoneNode)
export const TabletIcon = define("tablet", TabletNode)
export const Trash2Icon = define("trash-2", Trash2Node)
export const TriangleAlertIcon = define("triangle-alert", TriangleAlertNode)
export const UserIcon = define("user", UserNode)
export const UserPlusIcon = define("user-plus", UserPlusNode)
export const XIcon = define("x", XNode)

/** The showcase's five avatar hues (blue, green, orange, violet, pink). */
export const HUES = ["bg-blue-400", "bg-green-400", "bg-orange-400", "bg-violet-400", "bg-pink-400"] as const

export const hueAt = (i: number): string => HUES[((i % HUES.length) + HUES.length) % HUES.length]!

export interface PersonAvatarOptions {
  readonly initials: string
  /** A `bg-*` class from `HUES`. */
  readonly hue: string
  /** Size and type classes; `size-9 text-xs` by default. */
  readonly className?: string | undefined
}

/** A solid round initials badge. Decorative: the person is named next to it. */
export const PersonAvatar = <M>(h: Html.H<M>, options: PersonAvatarOptions) =>
  h.span
    .attr("aria-hidden", "true")
    .attr(
      "class",
      cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white",
        options.hue,
        options.className
      )
    )
    .children(options.initials)

export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter((w) => w !== "")
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("")

export const emailOk = (value: string): boolean => /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(value)
