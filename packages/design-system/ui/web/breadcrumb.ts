import type {
  BreadcrumbLinkOptions,
  BreadcrumbSeparatorOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import { breadcrumb } from '@repo/design-system/ui/styles/breadcrumb';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import type { Html } from 'effect/ui/html';
import { ChevronRight, Ellipsis } from 'lucide';

export function Breadcrumb<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.nav.attr('aria-label', options.label ?? 'Breadcrumb').class(options.className);
}
export function BreadcrumbList<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.ol.class(stylex.props(breadcrumb.list).className, options.className);
}
export function BreadcrumbItem<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.li.class(stylex.props(breadcrumb.item).className, options.className);
}
export function BreadcrumbLink<M>(h: Html.H<M>, options: BreadcrumbLinkOptions<M> = {}) {
  const link = h.a
    .attr('href', options.href)
    .class(stylex.props(breadcrumb.link).className, options.className);
  return options.onPress === undefined ? link : link.on('click', options.onPress);
}
export function BreadcrumbPage<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.span
    .attrs({ role: 'link', 'aria-disabled': 'true', 'aria-current': 'page' })
    .class(stylex.props(breadcrumb.page).className, options.className);
}
export function BreadcrumbSeparator<M, R = never>(
  h: Html.H<M>,
  options: BreadcrumbSeparatorOptions<View.Input<M, R>> = {},
) {
  return h.li
    .attrs({ role: 'presentation', 'aria-hidden': 'true' })
    .class(stylex.props(breadcrumb.separator).className, options.className)
    .children(options.children ?? Icon(h, { icon: ChevronRight, size: 14 }));
}
export function BreadcrumbEllipsis<M>(h: Html.H<M>, options: SurfacePartOptions = {}) {
  return h.span
    .attrs({ role: 'presentation', 'aria-hidden': 'true' })
    .class(stylex.props(breadcrumb.ellipsis).className, options.className)
    .children(
      Icon(h, { icon: Ellipsis, size: 16 }),
      h.span.class(stylex.props(a11y.hidden).className).children(options.label ?? 'More'),
    );
}
