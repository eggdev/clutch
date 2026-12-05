// Private to the Plans and payments blocks: money formatting and the few
// lucide icons they draw. Icons are defined here, not in `@/lib/icons`.
import CircleCheckNode from "lucide/dist/esm/icons/circle-check.js"
import CreditCardNode from "lucide/dist/esm/icons/credit-card.js"
import DownloadNode from "lucide/dist/esm/icons/download.js"
import LockNode from "lucide/dist/esm/icons/lock.js"
import MailNode from "lucide/dist/esm/icons/mail.js"
import ShieldCheckNode from "lucide/dist/esm/icons/shield-check.js"
import TriangleAlertNode from "lucide/dist/esm/icons/triangle-alert.js"

import { define } from "@/lib/icons"

export const CircleCheck = define("circle-check", CircleCheckNode)
export const CreditCard = define("credit-card", CreditCardNode)
export const Download = define("download", DownloadNode)
export const Lock = define("lock", LockNode)
export const Mail = define("mail", MailNode)
export const ShieldCheck = define("shield-check", ShieldCheckNode)
export const TriangleAlert = define("triangle-alert", TriangleAlertNode)

const usdFormat = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
const usdWhole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 })

/** `$1,382.40`. Work in cents upstream and pass dollars here. */
export const usd = (dollars: number): string => usdFormat.format(dollars)
/** `$1,382` for whole-dollar prices. */
export const usd0 = (dollars: number): string => usdWhole.format(dollars)
/** Round to cents so sums of prices stay exact. */
export const cents = (dollars: number): number => Math.round(dollars * 100) / 100
export const int = (n: number): string => new Intl.NumberFormat("en-US").format(n)
