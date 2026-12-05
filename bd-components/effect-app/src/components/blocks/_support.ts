// Shared pieces of the help and support blocks (activity-feed, inbox-triage,
// support-conversation, support-widget, help-center, feature-voting): the
// icons they need, tinted initials avatars, relative times, chat bubbles, the
// help article data and its search, and a few small mounts (a timer, a focus
// mover, a "stick to the bottom" scroller and an Enter-to-send textarea).
import { Schema } from "effect"
import type { Html } from "effect/ui/html"

import { behavior } from "@/components/ui/_ai-shared"
import { define } from "@/lib/icons"
import { cn } from "@/lib/utils"
import ArchiveNode from "lucide/dist/esm/icons/archive.js"
import ArrowLeftNode from "lucide/dist/esm/icons/arrow-left.js"
import ArrowRightNode from "lucide/dist/esm/icons/arrow-right.js"
import ArrowUpNode from "lucide/dist/esm/icons/arrow-up.js"
import BellNode from "lucide/dist/esm/icons/bell.js"
import CalendarClockNode from "lucide/dist/esm/icons/calendar-clock.js"
import CheckCheckNode from "lucide/dist/esm/icons/check-check.js"
import ChevronLeftNode from "lucide/dist/esm/icons/chevron-left.js"
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import ClockNode from "lucide/dist/esm/icons/clock.js"
import CreditCardNode from "lucide/dist/esm/icons/credit-card.js"
import DoorOpenNode from "lucide/dist/esm/icons/door-open.js"
import FolderOpenNode from "lucide/dist/esm/icons/folder-open.js"
import InboxNode from "lucide/dist/esm/icons/inbox.js"
import LifeBuoyNode from "lucide/dist/esm/icons/life-buoy.js"
import MessageCircleNode from "lucide/dist/esm/icons/message-circle.js"
import MessageSquareNode from "lucide/dist/esm/icons/message-square.js"
import RocketNode from "lucide/dist/esm/icons/rocket.js"
import SendNode from "lucide/dist/esm/icons/send.js"
import ShieldCheckNode from "lucide/dist/esm/icons/shield-check.js"
import ThumbsDownNode from "lucide/dist/esm/icons/thumbs-down.js"
import ThumbsUpNode from "lucide/dist/esm/icons/thumbs-up.js"
import UsersNode from "lucide/dist/esm/icons/users.js"
import ZapNode from "lucide/dist/esm/icons/zap.js"

export const ArchiveIcon = define("archive", ArchiveNode)
export const ArrowLeftIcon = define("arrow-left", ArrowLeftNode)
export const ArrowRightIcon = define("arrow-right", ArrowRightNode)
export const ArrowUpIcon = define("arrow-up", ArrowUpNode)
export const BellIcon = define("bell", BellNode)
export const CalendarClockIcon = define("calendar-clock", CalendarClockNode)
export const CheckCheckIcon = define("check-check", CheckCheckNode)
export const ChevronLeftIcon = define("chevron-left", ChevronLeftNode)
export const CircleCheckIcon = define("circle-check", CircleCheckNode)
export const ClockIcon = define("clock", ClockNode)
export const CreditCardIcon = define("credit-card", CreditCardNode)
export const DoorOpenIcon = define("door-open", DoorOpenNode)
export const FolderOpenIcon = define("folder-open", FolderOpenNode)
export const InboxIcon = define("inbox", InboxNode)
export const LifeBuoyIcon = define("life-buoy", LifeBuoyNode)
export const MessageCircleIcon = define("message-circle", MessageCircleNode)
export const MessageSquareIcon = define("message-square", MessageSquareNode)
export const RocketIcon = define("rocket", RocketNode)
export const SendIcon = define("send", SendNode)
export const ShieldCheckIcon = define("shield-check", ShieldCheckNode)
export const ThumbsDownIcon = define("thumbs-down", ThumbsDownNode)
export const ThumbsUpIcon = define("thumbs-up", ThumbsUpNode)
export const UsersIcon = define("users", UsersNode)
export const ZapIcon = define("zap", ZapNode)

// -----------------------------------------------------------------------------
// Avatars
// -----------------------------------------------------------------------------

/**
 * Tint, text and ring colors for initials avatars. The showcase tints each
 * person with one of its marketing hues; this app's chart tokens are one hue,
 * so these are palette classes, spelled out for Tailwind.
 */
export type Hue = "amber" | "sky" | "emerald" | "violet" | "rose" | "orange" | "indigo" | "pink"

const HUES: Readonly<Record<Hue, string>> = {
  amber: "bg-amber-500/20 text-amber-300",
  sky: "bg-sky-500/20 text-sky-300",
  emerald: "bg-emerald-500/20 text-emerald-300",
  violet: "bg-violet-500/20 text-violet-300",
  rose: "bg-rose-500/20 text-rose-300",
  orange: "bg-orange-500/20 text-orange-300",
  indigo: "bg-indigo-500/20 text-indigo-300",
  pink: "bg-pink-500/20 text-pink-300"
}

const HUE_ORDER: ReadonlyArray<Hue> = ["sky", "emerald", "violet", "rose", "orange", "indigo", "pink", "amber"]

/** A stable hue for a name, so the same person always gets the same color. */
export const hueFor = (name: string): Hue => {
  let sum = 0
  for (const ch of name) sum = (sum * 31 + ch.charCodeAt(0)) >>> 0
  return HUE_ORDER[sum % HUE_ORDER.length]!
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter((w) => w !== "" && !/^(dr|the)$/i.test(w))
    .map((w) => w.charAt(0))
    .join("")
    .slice(0, 2)
    .toUpperCase()

export interface AvatarOptions {
  readonly name: string
  readonly hue?: Hue | undefined
  /** Tailwind size classes; `size-8 text-xs` by default. */
  readonly className?: string | undefined
  /** Text shown instead of the name's initials. */
  readonly text?: string | undefined
}

/** A round initials badge. Decorative: the caller names the person in text. */
export const Avatar = <M>(h: Html.H<M>, options: AvatarOptions) =>
  h.span
    .attr("aria-hidden", "true")
    .attr(
      "class",
      cn(
        "inline-flex size-8 shrink-0 select-none items-center justify-center rounded-full text-xs font-semibold",
        HUES[options.hue ?? hueFor(options.name)],
        options.className
      )
    )
    .children(options.text ?? initialsOf(options.name))

/** The support agent in the conversation and the widget. */
export const AGENT = { name: "Priya Nair", first: "Priya", hue: "amber" as Hue }

// -----------------------------------------------------------------------------
// Times
// -----------------------------------------------------------------------------

const pad = (n: number) => String(n).padStart(2, "0")

/** Minutes after midnight as `09:12`. */
export const hhmm = (minutes: number) => `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`

/** The showcase's "today": days back from it are named `Yesterday` or `Oct 29`. */
const TODAY = { month: "Oct", day: 31 }

/** `Oct 31` for `0` days back, `Oct 30` for `1`, and so on (October only). */
export const dateOf = (daysBack: number) => `${TODAY.month} ${TODAY.day - daysBack}`

/** What a message list shows beside a message: the time today, else `Yesterday` or the date. */
export const stampOf = (daysBack: number, minutes: number) =>
  daysBack === 0 ? hhmm(minutes) : daysBack === 1 ? "Yesterday" : dateOf(daysBack)

/** `Today Oct 31` / `Yesterday Oct 30` group headings: [name, date]. */
export const dayHeading = (daysBack: number): readonly [string, string] => [
  daysBack === 0 ? "Today" : daysBack === 1 ? "Yesterday" : "Earlier",
  dateOf(daysBack)
]

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

// -----------------------------------------------------------------------------
// Bubbles
// -----------------------------------------------------------------------------

export interface BubbleOptions {
  /** A message from the person using the app: filled with the primary color. */
  readonly mine: boolean
  readonly className?: string | undefined
}

/** A chat message bubble: filled for the user, outlined for the team. */
export const Bubble = <M>(h: Html.H<M>, options: BubbleOptions) =>
  h.div.attr(
    "class",
    cn(
      "rounded-2xl px-3.5 py-2 text-sm",
      options.mine
        ? "rounded-tr-md bg-primary text-primary-foreground"
        : "rounded-tl-md border border-border bg-background text-foreground",
      options.className
    )
  )

// -----------------------------------------------------------------------------
// Help articles
// -----------------------------------------------------------------------------

export interface ArticleSection {
  readonly id: string
  readonly title: string
  readonly body: ReadonlyArray<string>
}

export interface Article {
  readonly id: string
  readonly title: string
  readonly blurb: string
  readonly topic: string
  readonly minutes: number
  readonly sections: ReadonlyArray<ArticleSection>
}

export interface Topic {
  readonly id: string
  readonly title: string
  readonly blurb: string
}

export const TOPICS: ReadonlyArray<Topic> = [
  { id: "start", title: "Getting started", blurb: "Set up your clinic, rooms and first practitioners." },
  { id: "bookings", title: "Bookings and calendar", blurb: "Opening hours, booking rules and the waitlist." },
  { id: "patients", title: "Patients and reminders", blurb: "Patient records, reminder texts and the patient app." },
  { id: "billing", title: "Billing and plans", blurb: "Invoices, payment cards and changing your plan." },
  { id: "rooms", title: "Rooms and staff", blurb: "Rooms, equipment and who can do what." },
  { id: "privacy", title: "Privacy and security", blurb: "Two-step sign-in, data exports and the audit log." }
]

const section = (title: string, ...body: ReadonlyArray<string>): ArticleSection => ({
  id: title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
  title,
  body
})

export const HELP_ARTICLES: ReadonlyArray<Article> = [
  {
    id: "first-clinic",
    title: "Set up your first clinic",
    blurb: "Add the address, opening hours, rooms and the people who see patients.",
    topic: "start",
    minutes: 4,
    sections: [
      section("Add the address", "Open Settings, then Clinics, and choose Add clinic. The address you enter is the one patients see in reminders and on the booking page."),
      section("Set opening hours", "Pick the days and hours the clinic is open. Bookings can only be made inside these hours, and you can add a closure for a holiday later."),
      section("Add rooms", "Add each treatment room by name. A room can hold one visit at a time, so a practitioner needs a free room to be booked."),
      section("Invite practitioners", "Enter an email address for each person who sees patients. They get a link to set a password and choose the visit types they offer.")
    ]
  },
  {
    id: "invite-team",
    title: "Invite your front desk team",
    blurb: "Give reception staff access to the calendar without the billing pages.",
    topic: "start",
    minutes: 2,
    sections: [
      section("Choose a role", "Front desk staff can book, move and cancel visits and read patient notes. They cannot see invoices or change the plan."),
      section("Send the invitation", "Enter their email address and choose Front desk. The link works for seven days, and you can send it again from the same page.")
    ]
  },
  {
    id: "waitlist",
    title: "Fill gaps with the waitlist",
    blurb: "Offer a freed slot to the next patient in line, without a phone call.",
    topic: "bookings",
    minutes: 3,
    sections: [
      section("Turn the waitlist on", "Open Settings, then Bookings, and switch on Waitlist. Patients now see a Join the waitlist button when a day is full."),
      section("How offers work", "When a visit is cancelled, the first patient in line gets a text with the freed time. They have 15 minutes to accept before the offer moves on."),
      section("Keep the list fair", "A patient can wait for one day at a time. Staff can add or remove people from the list at any point from the calendar.")
    ]
  },
  {
    id: "booking-rules",
    title: "Set booking rules",
    blurb: "Choose how far ahead patients can book and how late they can cancel.",
    topic: "bookings",
    minutes: 3,
    sections: [
      section("Booking window", "Set the earliest and latest a patient can book, such as no sooner than two hours ahead and no later than three months."),
      section("Cancellation notice", "Choose how many hours before a visit a patient may cancel on their own. After that they are asked to call the clinic."),
      section("Buffer between visits", "Add a few minutes between visits for notes and cleaning. The calendar keeps the gap free automatically.")
    ]
  },
  {
    id: "reminders",
    title: "Change when reminders are sent",
    blurb: "Pick the timing, the wording and a second reminder for visits that matter most.",
    topic: "patients",
    minutes: 4,
    sections: [
      section(
        "Pick the timing",
        "The first reminder goes 48 hours before the visit unless you change it. Clinics with many morning visits often move it to 24 hours.",
        "Reminders never go out between 21:00 and 08:00 in the patient's own time zone."
      ),
      section(
        "Change the wording",
        "Edit the text in Settings, then Reminders. The fields in brackets, such as the practitioner and the address, fill themselves in.",
        "Keep it under 160 characters, so it arrives as one text on every phone."
      ),
      section(
        "Add a second reminder",
        "A second reminder on the day halves no-shows for long visits. Turn it on per visit type, so short check-ups stay at one text."
      ),
      section(
        "Read patient replies",
        "A patient can reply C to cancel or M to move. Other replies land in the clinic inbox, where front desk staff answer them."
      )
    ]
  },
  {
    id: "book-online",
    title: "Let patients book online",
    blurb: "Share a booking page and choose what patients can pick.",
    topic: "patients",
    minutes: 2,
    sections: [
      section("Share the page", "Each clinic has its own booking page. Copy the link from Settings, then Booking page, and add it to your website or message signature."),
      section("Choose what patients can pick", "Decide which visit types and practitioners appear. Hidden ones can still be booked by staff from the calendar.")
    ]
  },
  {
    id: "change-plan",
    title: "Change your plan or payment card",
    blurb: "Move between plans and update the card on file.",
    topic: "billing",
    minutes: 2,
    sections: [
      section("Switch plans", "Open Billing and choose Change plan. A move to a larger plan starts straight away, and you pay only the difference for the rest of the month."),
      section("Update the card", "Choose Update card and enter the new details. The next invoice is charged to it, and the old card is removed once the new one is saved.")
    ]
  },
  {
    id: "rooms-equipment",
    title: "Add rooms and equipment",
    blurb: "Keep track of which room has which machine, and stop double bookings.",
    topic: "rooms",
    minutes: 3,
    sections: [
      section("Name each room", "Rooms appear as columns in the day view. Use names staff already say out loud, such as Room 3 or Physio room."),
      section("Attach equipment", "Mark a room as having a table, a machine or a scanner. A visit type that needs it can then only be booked in a room that has it.")
    ]
  },
  {
    id: "two-step",
    title: "Turn on two-step sign-in",
    blurb: "Ask for a code from a phone as well as a password.",
    topic: "privacy",
    minutes: 2,
    sections: [
      section("Set it up", "Open your profile, then Security, and choose Turn on two-step sign-in. Scan the code with an authenticator app and enter the six digits it shows."),
      section("Save your backup codes", "Keep the backup codes somewhere safe. Each one works once if you lose your phone, and you can make a new set at any time.")
    ]
  }
]

export const POPULAR: ReadonlyArray<string> = ["first-clinic", "waitlist", "reminders", "change-plan", "two-step"]

/** Articles for the help launcher, which sits on a page about scheduled exports. */
export const EXPORT_ARTICLES: ReadonlyArray<Article> = [
  {
    id: "export-failed",
    title: "Why did my export fail?",
    blurb: "The three usual causes and how to fix each one.",
    topic: "exports",
    minutes: 2,
    sections: [
      section(
        "The usual causes",
        "Most failed exports are an expired connection, a destination that is full, or a column that was removed from the receiving file.",
        "Open the export and choose Run now. The message under the failed run names the cause."
      )
    ]
  },
  {
    id: "export-schedule",
    title: "Schedule an export to your accounting tool",
    blurb: "Send bookings and payments on a fixed day and time.",
    topic: "exports",
    minutes: 2,
    sections: [
      section(
        "Pick a day and time",
        "Choose Exports, then New export. Pick the data, the destination and when it runs. The first run happens at the next scheduled time."
      )
    ]
  },
  {
    id: "export-columns",
    title: "Choose the columns an export includes",
    blurb: "Leave out what the receiver does not need.",
    topic: "exports",
    minutes: 2,
    sections: [
      section("Columns", "Open the export and choose Columns. Untick the ones the receiver does not need. Names and contact details are off by default.")
    ]
  },
  {
    id: "export-pause",
    title: "Pause or resume a scheduled export",
    blurb: "Stop it for a holiday without losing the setup.",
    topic: "exports",
    minutes: 1,
    sections: [
      section(
        "Pause",
        "Open the export and choose Pause. Nothing runs until you resume it, and every setting stays as it was.",
        "When you resume, Fernhill does not catch up on the runs it missed. Run it once by hand if you need them."
      )
    ]
  },
  {
    id: "export-privacy",
    title: "Who can see exported patient data",
    blurb: "Roles, audit log and where the files go.",
    topic: "exports",
    minutes: 3,
    sections: [
      section("Access", "Only owners and billing leads can create an export that includes patient details. Every run is recorded in the audit log.")
    ]
  }
]

/** Articles whose title or blurb contain every word typed; title matches first. */
export const searchArticles = (list: ReadonlyArray<Article>, query: string): ReadonlyArray<Article> => {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w !== "")
  if (words.length === 0) return []
  const hits = list.filter((a) => {
    const text = `${a.title} ${a.blurb}`.toLowerCase()
    return words.every((w) => text.includes(w))
  })
  const inTitle = (a: Article) => words.every((w) => a.title.toLowerCase().includes(w))
  return [...hits].sort((a, b) => Number(inTitle(b)) - Number(inTitle(a)) || list.indexOf(a) - list.indexOf(b))
}

// -----------------------------------------------------------------------------
// Mounts
// -----------------------------------------------------------------------------

/**
 * A timer that sends `message` once, `ms` after it starts, while `on` is true.
 * It starts again when `on`, `ms` or `token` changes, so a caller restarts it
 * by bumping `token`. Used for the simulated replies and arrivals.
 */
export const makeTimer = (name: string, message: unknown) =>
  behavior(name, { on: Schema.Boolean, ms: Schema.Number, token: Schema.Number }, ({ args, send }) => {
    if (!args.on) return undefined
    const id = setTimeout(() => send(message as never), args.ms)
    return () => clearTimeout(id)
  })

/**
 * Moves focus to the element marked `data-focus="<target>"` inside the node
 * each time `seq` changes (never on the first render).
 */
export const FocusMover = behavior("SupportFocusMover", { seq: Schema.Number, target: Schema.String }, ({ node, args }) => {
  const seen = Number(node.dataset.focusSeq ?? "0")
  if (args.seq === seen) return undefined
  node.dataset.focusSeq = String(args.seq)
  if (args.target === "") return undefined
  const frame = requestAnimationFrame(() => {
    for (const item of node.querySelectorAll<HTMLElement>("[data-focus]")) {
      if (item.dataset.focus === args.target) {
        item.focus()
        return
      }
    }
  })
  return () => cancelAnimationFrame(frame)
})

/** Keeps a scroll container at its end whenever `count` grows. */
export const StickToBottom = behavior("SupportStickToBottom", { count: Schema.Number }, ({ node, args }) => {
  const last = Number(node.dataset.stickCount ?? "-1")
  node.dataset.stickCount = String(args.count)
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const frame = requestAnimationFrame(() => {
    node.scrollTo({ top: node.scrollHeight, behavior: last < 0 || reduce ? "auto" : "smooth" })
  })
  return () => cancelAnimationFrame(frame)
})

/** Scrolls the node back to the top each time `view` changes. */
export const ScrollTopOnChange = behavior("SupportScrollTop", { view: Schema.String }, ({ node, args }) => {
  if (node.dataset.scrollView !== args.view) {
    node.dataset.scrollView = args.view
    node.scrollTop = 0
  }
  return undefined
})

/**
 * Enter sends and Shift+Enter breaks the line, for a textarea. It sends the
 * component's own message, and does nothing while an IME composition is open.
 */
export const makeEnterToSend = (name: string, message: unknown) =>
  behavior(name, { enabled: Schema.Boolean }, ({ node, args, send }) => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.shiftKey || event.isComposing || event.metaKey || event.ctrlKey) return
      event.preventDefault()
      if (args.enabled) send(message as never)
    }
    node.addEventListener("keydown", onKey)
    return () => node.removeEventListener("keydown", onKey)
  })
