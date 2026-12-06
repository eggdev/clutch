import type {
  PaginationClassOptions,
  PaginationLinkOptions,
} from '@repo/design-system/ui/pagination-options';
import { pagination } from '@repo/design-system/ui/styles/pagination';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide';

export function Pagination<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.nav
    .attrs({ role: 'navigation', 'aria-label': 'pagination' })
    .class(stylex.props(pagination.root).className, options.className);
}
export function PaginationContent<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.ul.class(stylex.props(pagination.content).className, options.className);
}
export function PaginationItem<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.li.class(stylex.props(pagination.item).className, options.className);
}
export function PaginationLink<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  const disabled = options.disabled === true;
  const sizeStyle = {
    sm: pagination.sizeSm,
    default: pagination.sizeDefault,
    lg: pagination.sizeLg,
    icon: pagination.sizeIcon,
    'icon-sm': pagination.sizeIconSmall,
  }[options.size ?? 'icon'];
  let link = h.a
    .attrs({
      href: disabled ? undefined : options.href,
      role: disabled ? 'link' : undefined,
      'aria-current': options.isActive ? 'page' : undefined,
      'aria-label': options.label,
      'aria-disabled': disabled ? 'true' : undefined,
      tabindex: disabled ? '-1' : undefined,
    })
    .class(
      stylex.props(
        pagination.link,
        sizeStyle,
        options.isActive && pagination.active,
        disabled && pagination.disabled,
      ).className,
      options.className,
    );
  if (!disabled && options.onPress !== undefined) {
    link = link.on('click', options.onPress, { preventDefault: true });
  }
  return link;
}
export function PaginationPrevious<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  return PaginationLink(h, { ...options, size: options.size ?? 'default' })
    .class(stylex.props(pagination.previous).className)
    .attrs({ 'aria-label': 'Go to previous page' })
    .children(Icon(h, { icon: ChevronLeft, size: 16 }), h.span.children('Previous'));
}
export function PaginationNext<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  return PaginationLink(h, { ...options, size: options.size ?? 'default' })
    .class(stylex.props(pagination.next).className)
    .attrs({ 'aria-label': 'Go to next page' })
    .children(h.span.children('Next'), Icon(h, { icon: ChevronRight, size: 16 }));
}
export function PaginationEllipsis<M>(h: Html.H<M>, options: PaginationClassOptions = {}) {
  return h.span
    .attrs({ 'aria-hidden': 'true' })
    .class(stylex.props(pagination.ellipsis).className, options.className)
    .children(
      Icon(h, { icon: Ellipsis, size: 16 }),
      h.span.class(stylex.props(a11y.hidden).className).children('More pages'),
    );
}
