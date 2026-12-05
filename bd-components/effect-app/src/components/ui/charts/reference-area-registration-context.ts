/**
 * `ReferenceAreaRegistrationContext` lets a `<ReferenceArea>` rendered by a
 * wrapper component (deep in the React tree, invisible to the shell's
 * `extractReferenceAreaConfigs`) register its `y1` / `y2` / `axisLabelColor`
 * with the chart so the y-axis can colour tick labels inside the band.
 *
 * Chart children here are descriptors, not elements: `ReferenceArea(props)`
 * returns a `ChartChild` whose `referenceArea` field is the config, and a
 * wrapper function that builds a reference area simply returns that
 * descriptor. The shell collects the field from every child into
 * `ctx.referenceAreas`, so there is nothing to register or unregister.
 */
export type { ReferenceAreaConfig } from "./reference-area-config"
export { referenceAreaConfigFromProps } from "./reference-area-config"
