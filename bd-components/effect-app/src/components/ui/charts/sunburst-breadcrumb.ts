import type { AnyH } from "./chart-context"
import type { Focus } from "./sunburst"
import type { SunburstChild, SunburstCtx } from "./sunburst-context"

export interface SunburstBreadcrumbItem {
  id: string
  label: string
  isCurrent: boolean
}

/** The crumbs from the root to the focus (`useSunburstBreadcrumbItems`). */
export function sunburstBreadcrumbItems(ctx: Pick<SunburstCtx, "data" | "focus" | "focusById" | "rootId">) {
  const rootName = ctx.data.name
  const crumbs: Focus[] = []
  let cur: Focus | undefined = ctx.focus
  while (cur) {
    crumbs.unshift(cur)
    cur = cur.parentId ? ctx.focusById.get(cur.parentId) : undefined
  }
  return crumbs.map(
    (c, index): SunburstBreadcrumbItem => ({
      id: c.id,
      label: c.id === ctx.rootId ? rootName : c.name,
      isCurrent: index === crumbs.length - 1
    })
  )
}

export interface SunburstBreadcrumbProps {
  className?: string | undefined
  /**
   * The crumbs' content. `items` are the crumbs; `zoomTo(id)` is the message to
   * put on a crumb's click handler (`.on("click", zoomTo(item.id))`).
   */
  children: (
    h: AnyH,
    context: { items: SunburstBreadcrumbItem[]; zoomTo: (id: string) => unknown }
  ) => unknown
}

export function SunburstBreadcrumb(options: SunburstBreadcrumbProps): SunburstChild {
  return {
    kind: "SunburstBreadcrumb",
    layer: "top",
    render: (h, ctx: SunburstCtx) =>
      h.el("nav")
        .key("breadcrumb")
        .attrs({ "aria-label": "Drill-down path", class: options.className ?? "mb-4" })
        .children(
          options.children(h, {
            items: sunburstBreadcrumbItems(ctx),
            zoomTo: (id) => ctx.msg.ZoomTo({ id })
          }) as never
        )
  }
}

export default SunburstBreadcrumb
