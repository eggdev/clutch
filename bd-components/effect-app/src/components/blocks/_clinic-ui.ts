// Small pieces shared by the sidebar, selection-toolbar, search-results,
// release-readiness and goal-tracker blocks: lucide icons the shared icon set
// lacks, status chips and the initials avatar.
//
// The showcase draws its data colors from a five-hue chart palette (blue,
// green, orange, violet, pink). This app's `chart-*` tokens are tints of the
// primary, so these hues use Tailwind palette classes instead, as the other
// blocks do for status dots.
import type { Html } from "effect/ui/html"

import { define } from "@/lib/icons"
import ArchiveNode from "lucide/dist/esm/icons/archive.js"
import ChartLineNode from "lucide/dist/esm/icons/chart-line.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import FlagNode from "lucide/dist/esm/icons/flag.js"
import FolderNode from "lucide/dist/esm/icons/folder.js"
import HouseNode from "lucide/dist/esm/icons/house.js"
import InboxNode from "lucide/dist/esm/icons/inbox.js"
import LockNode from "lucide/dist/esm/icons/lock.js"
import MailNode from "lucide/dist/esm/icons/mail.js"
import MenuNode from "lucide/dist/esm/icons/menu.js"
import PanelLeftNode from "lucide/dist/esm/icons/panel-left.js"
import RocketNode from "lucide/dist/esm/icons/rocket.js"
import SettingsNode from "lucide/dist/esm/icons/settings.js"
import FileStackNode from "lucide/dist/esm/icons/file-stack.js"
import UsersNode from "lucide/dist/esm/icons/users.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import { cn } from "@/lib/utils"

export const ArchiveIcon = define("archive", ArchiveNode)
export const ChartLineIcon = define("chart-line", ChartLineNode)
export const ClockIcon = define("clock", ClockNode)
export const FlagIcon = define("flag", FlagNode)
export const FolderIcon = define("folder", FolderNode)
export const HouseIcon = define("house", HouseNode)
export const InboxIcon = define("inbox", InboxNode)
export const LockIcon = define("lock", LockNode)
export const MailIcon = define("mail", MailNode)
export const MenuIcon = define("menu", MenuNode)
export const PanelLeftIcon = define("panel-left", PanelLeftNode)
export const RocketIcon = define("rocket", RocketNode)
export const SettingsIcon = define("settings", SettingsNode)
export const FileStackIcon = define("file-stack", FileStackNode)
export const UsersIcon = define("users", UsersNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)

export type Tone = "green" | "amber" | "orange"

const toneClass: Record<Tone, string> = {
  green: "bg-emerald-500/15 text-emerald-300",
  amber: "bg-amber-500/15 text-amber-300",
  orange: "bg-orange-500/15 text-orange-300"
}

/** A small status chip: "Checked in", "At risk", "Urgent". */
export const Chip = <M>(h: Html.H<M>, tone: Tone, className?: string) =>
  h.span.attr("class", cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-medium", toneClass[tone], className))

export type Hue = "blue" | "green" | "orange" | "violet" | "pink"

export const hueClass: Record<Hue, { readonly ring: string; readonly tint: string; readonly bar: string; readonly dot: string }> = {
  blue: { ring: "border-sky-400", tint: "bg-sky-400", bar: "[&>div]:bg-sky-400", dot: "bg-sky-400" },
  green: { ring: "border-emerald-400", tint: "bg-emerald-400", bar: "[&>div]:bg-emerald-400", dot: "bg-emerald-400" },
  orange: { ring: "border-orange-400", tint: "bg-orange-400", bar: "[&>div]:bg-orange-400", dot: "bg-orange-400" },
  violet: { ring: "border-violet-400", tint: "bg-violet-400", bar: "[&>div]:bg-violet-400", dot: "bg-violet-400" },
  pink: { ring: "border-pink-400", tint: "bg-pink-400", bar: "[&>div]:bg-pink-400", dot: "bg-pink-400" }
}

export interface InitialsOptions {
  readonly initials: string
  readonly hue: Hue
  /** Tailwind size classes; `size-7 text-xs` by default. */
  readonly className?: string | undefined
  readonly title?: string | undefined
}

/** A round initials badge with a hued ring. Decorative: the caller names the person elsewhere. */
export const Initials = <M>(h: Html.H<M>, options: InitialsOptions) => {
  const hue = hueClass[options.hue]
  return h.span
    .attr("aria-hidden", "true")
    .attr("title", options.title)
    .attr(
      "class",
      cn(
        "relative isolate inline-grid size-7 shrink-0 place-items-center overflow-hidden rounded-full border-2 bg-card text-xs font-semibold tracking-tight text-foreground",
        hue.ring,
        options.className
      )
    )
    .children(h.span.attr("aria-hidden", "true").attr("class", cn("absolute inset-0 -z-10 opacity-25", hue.tint)), options.initials)
}

/** Splits `text` around case-insensitive matches of `query`, wrapping each in a `<mark>`. */
export const highlight = <M>(h: Html.H<M>, text: string, query: string, keyPrefix: string) => {
  const q = query.trim()
  if (q === "") return [text]
  const lower = text.toLowerCase()
  const needle = q.toLowerCase()
  const out: Array<string | ReturnType<Html.H<M>["mark"]["attr"]>> = []
  let at = 0
  let n = 0
  for (;;) {
    const hit = lower.indexOf(needle, at)
    if (hit < 0) break
    if (hit > at) out.push(text.slice(at, hit))
    out.push(
      h.mark
        .key(`${keyPrefix}-${n++}`)
        .attr("class", "rounded-sm bg-amber-400/20 px-0.5 text-amber-300")
        .children(text.slice(hit, hit + needle.length))
    )
    at = hit + needle.length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}
