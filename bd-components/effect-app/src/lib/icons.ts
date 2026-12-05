/**
 * Lucide icons drawn with Effect UI builders.
 *
 * `Icon(h, ChevronDown, { className: "size-4" })` renders the same markup as
 * lucide-react 0.577: `<svg class="lucide lucide-chevron-down …">` with the
 * default 24×24 viewBox, `stroke="currentColor"`, stroke width 2, round caps
 * and joins, and `aria-hidden="true"` unless an aria attribute is passed.
 *
 * To add an icon, import its node from `lucide/dist/esm/icons/<kebab>.js`
 * and wrap it with `define("<kebab>", node)` below.
 */
import type { Html } from "effect/ui/html"
import ActivityNode from "lucide/dist/esm/icons/activity.js"
import ArrowDownFromLineNode from "lucide/dist/esm/icons/arrow-down-from-line.js"
import ArrowUpNode from "lucide/dist/esm/icons/arrow-up.js"
import ArrowUpFromLineNode from "lucide/dist/esm/icons/arrow-up-from-line.js"
import BookOpenNode from "lucide/dist/esm/icons/book-open.js"
import CalendarNode from "lucide/dist/esm/icons/calendar.js"
import CheckNode from "lucide/dist/esm/icons/check.js"
import ChevronDownNode from "lucide/dist/esm/icons/chevron-down.js"
import ChevronLeftNode from "lucide/dist/esm/icons/chevron-left.js"
import ChevronRightNode from "lucide/dist/esm/icons/chevron-right.js"
import ChevronUpNode from "lucide/dist/esm/icons/chevron-up.js"
import ChevronsUpDownNode from "lucide/dist/esm/icons/chevrons-up-down.js"
import CircleNode from "lucide/dist/esm/icons/circle.js"
import CopyNode from "lucide/dist/esm/icons/copy.js"
import DotNode from "lucide/dist/esm/icons/dot.js"
import EyeNode from "lucide/dist/esm/icons/eye.js"
import EyeOffNode from "lucide/dist/esm/icons/eye-off.js"
import FileTextNode from "lucide/dist/esm/icons/file-text.js"
import FootprintsNode from "lucide/dist/esm/icons/footprints.js"
import GitCommitVerticalNode from "lucide/dist/esm/icons/git-commit-vertical.js"
import GripVerticalNode from "lucide/dist/esm/icons/grip-vertical.js"
import ImageNode from "lucide/dist/esm/icons/image.js"
import LoaderCircleNode from "lucide/dist/esm/icons/loader-circle.js"
import MinusNode from "lucide/dist/esm/icons/minus.js"
import EllipsisNode from "lucide/dist/esm/icons/ellipsis.js"
import PaperclipNode from "lucide/dist/esm/icons/paperclip.js"
import PencilNode from "lucide/dist/esm/icons/pencil.js"
import PlusNode from "lucide/dist/esm/icons/plus.js"
import SearchNode from "lucide/dist/esm/icons/search.js"
import StarNode from "lucide/dist/esm/icons/star.js"
import TrendingDownNode from "lucide/dist/esm/icons/trending-down.js"
import TrendingUpNode from "lucide/dist/esm/icons/trending-up.js"
import UploadNode from "lucide/dist/esm/icons/upload.js"
import WavesNode from "lucide/dist/esm/icons/waves.js"
import XNode from "lucide/dist/esm/icons/x.js"

export type IconNode = ReadonlyArray<readonly [string, Readonly<Record<string, string | number>>]>

export interface LucideIcon {
  /** The kebab-case lucide name, used for the `lucide-<name>` class. */
  readonly name: string
  readonly node: IconNode
}

export const define = (name: string, node: unknown): LucideIcon => ({ name, node: node as IconNode })

export const Activity = define("activity", ActivityNode)
export const ArrowDownFromLine = define("arrow-down-from-line", ArrowDownFromLineNode)
export const ArrowUp = define("arrow-up", ArrowUpNode)
export const ArrowUpFromLine = define("arrow-up-from-line", ArrowUpFromLineNode)
export const BookOpen = define("book-open", BookOpenNode)
export const Calendar = define("calendar", CalendarNode)
export const Check = define("check", CheckNode)
export const ChevronDown = define("chevron-down", ChevronDownNode)
export const ChevronLeft = define("chevron-left", ChevronLeftNode)
export const ChevronRight = define("chevron-right", ChevronRightNode)
export const ChevronUp = define("chevron-up", ChevronUpNode)
export const ChevronsUpDown = define("chevrons-up-down", ChevronsUpDownNode)
export const Circle = define("circle", CircleNode)
export const Copy = define("copy", CopyNode)
export const Dot = define("dot", DotNode)
export const Eye = define("eye", EyeNode)
export const EyeOff = define("eye-off", EyeOffNode)
export const FileText = define("file-text", FileTextNode)
export const Footprints = define("footprints", FootprintsNode)
export const GitCommitVertical = define("git-commit-vertical", GitCommitVerticalNode)
export const GripVertical = define("grip-vertical", GripVerticalNode)
export const Image = define("image", ImageNode)
export const LoaderCircle = define("loader-circle", LoaderCircleNode)
export const Minus = define("minus", MinusNode)
export const Ellipsis = define("ellipsis", EllipsisNode)
export const Paperclip = define("paperclip", PaperclipNode)
export const Pencil = define("pencil", PencilNode)
export const Plus = define("plus", PlusNode)
export const Search = define("search", SearchNode)
export const Star = define("star", StarNode)
export const TrendingDown = define("trending-down", TrendingDownNode)
export const TrendingUp = define("trending-up", TrendingUpNode)
export const Upload = define("upload", UploadNode)
export const Waves = define("waves", WavesNode)
export const X = define("x", XNode)

// lucide-react aliases used by the original components.
export const CalendarIcon = Calendar
export const Loader2 = LoaderCircle
export const MoreHorizontal = Ellipsis

export interface IconOptions {
  readonly className?: string | undefined
  readonly size?: number | string | undefined
  readonly strokeWidth?: number | string | undefined
  readonly absoluteStrokeWidth?: boolean | undefined
  readonly color?: string | undefined
  /** Extra attributes, such as `aria-label` or `data-slot`. */
  readonly attrs?: Readonly<Record<string, string | undefined>> | undefined
}

/**
 * Draws a lucide icon. Returns the `<svg>` builder, so callers can chain
 * more attributes. Pass classes through `className` (joined and de-duplicated,
 * as lucide-react does) rather than chaining `.class`.
 */
export const Icon = <M>(h: Html.H<M>, icon: LucideIcon, options: IconOptions = {}) => {
  const size = options.size ?? 24
  const strokeWidth = options.strokeWidth ?? 2
  const attrs = options.attrs ?? {}
  const hasA11y = Object.keys(attrs).some((name) => name.startsWith("aria-") || name === "role" || name === "title")
  const width = options.absoluteStrokeWidth ? (Number(strokeWidth) * 24) / Number(size) : strokeWidth
  const shapes = icon.node.map(([tag, shapeAttrs]) => {
    const record: Record<string, string> = {}
    for (const [name, value] of Object.entries(shapeAttrs)) record[name] = String(value)
    return (h as any)[tag].attrs(record)
  })
  return h.svg
    .attrs({
      xmlns: "http://www.w3.org/2000/svg",
      width: String(size),
      height: String(size),
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: options.color ?? "currentColor",
      "stroke-width": String(width),
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      class: mergeClasses("lucide", `lucide-${icon.name}`, options.className),
      ...(hasA11y ? {} : { "aria-hidden": "true" }),
      ...attrs
    } as any)
    .children(...shapes)
}

/** lucide-react's `mergeClasses`: trims, drops empties and duplicates, keeps order. */
const mergeClasses = (...classes: ReadonlyArray<string | undefined>): string =>
  classes
    .filter((name, index, all): name is string =>
      Boolean(name) && (name as string).trim() !== "" && all.indexOf(name) === index
    )
    .join(" ")
    .trim()
