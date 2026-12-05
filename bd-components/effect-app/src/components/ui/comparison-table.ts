import type { Html } from "effect/ui/html"

import styles from "./comparison-table.module.css"

// Ported from https://www.aicss.dev/components/comparison-table

export type Feature = { readonly label: string; readonly values: ReadonlyArray<boolean> }

const PLANS: ReadonlyArray<string> = ["Personal", "Enterprise"]
const FEATURES: ReadonlyArray<Feature> = [
  { label: "Unlimited projects", values: [true, true] },
  { label: "All components", values: [true, true] },
  { label: "Team-wide usage", values: [false, true] },
  { label: "Priority support", values: [false, true] }
]

export interface ComparisonTableOptions {
  readonly plans?: ReadonlyArray<string> | undefined
  readonly features?: ReadonlyArray<Feature> | undefined
}

/** The comparison grid: a header row of plans, then a row per feature. */
const ComparisonTable = <M>(h: Html.H<M>, options: ComparisonTableOptions = {}) => {
  const plans = options.plans ?? PLANS
  const features = options.features ?? FEATURES
  return h.div.attr("class", styles.tbl).children(
    h.div.attr("class", styles.tblHead).children(
      h.div.attr("class", styles.tblCell).key("feature").children("Feature"),
      plans.map((p) => h.div.attr("class", styles.tblCell).key(`plan-${p}`).children(p))
    ),
    h.div.attr("class", styles.tblBody).children(
      features.map((f) =>
        h.div.attr("class", styles.tblRow).key(`row-${f.label}`).children(
          h.div.attr("class", styles.tblCell).key("label").children(
            h.span.attr("class", styles.tblCellText).children(f.label)
          ),
          f.values.map((v, i) =>
            h.div.attr("class", styles.tblCell).key(`value-${i}`).children(
              v
                ? h.span.attr("class", styles.yes).children("✓")
                : h.span.attr("class", styles.no).attr("aria-label", "No").children("–")
            )
          )
        )
      )
    )
  )
}

export { ComparisonTable }
