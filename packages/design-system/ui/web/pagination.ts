import type {
  PaginationClassOptions,
  PaginationEllipsisOptions,
  PaginationLinkOptions,
  PaginationOptions,
  PaginationRootOptions,
} from '@repo/design-system/ui/pagination-options';
import {
  currentPage,
  paginationBindings,
  paginationLabels,
  paginationMessage,
  paginationRange,
  paginationSpec,
  paginationState,
} from '@repo/design-system/ui/pagination-state';
import { pagination } from '@repo/design-system/ui/styles/pagination';
import { Icon } from '@repo/design-system/ui/web/icon';
import { a11y } from '@repo/design-system/ui/web/internal/visually-hidden';
import * as stylex from '@stylexjs/stylex';
import type { View } from 'effect/ui';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide';

const Control = Html.component(paginationSpec).make({
  ...paginationState,
  parts: (p, model) => ({
    page: currentPage(p.props, model),
    go: p.part('button', (b, page: number) => b.on('click', paginationMessage.Selected({ page }))),
  }),
});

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
    .attrs({ 'aria-label': options.label ?? 'Go to previous page' })
    .children(
      Icon(h, { icon: ChevronLeft, size: 16 }),
      h.span.children(options.text ?? 'Previous'),
    );
}
export function PaginationNext<M>(h: Html.H<M>, options: PaginationLinkOptions<M> = {}) {
  return PaginationLink(h, { ...options, size: options.size ?? 'default' })
    .class(stylex.props(pagination.next).className)
    .attrs({ 'aria-label': options.label ?? 'Go to next page' })
    .children(h.span.children(options.text ?? 'Next'), Icon(h, { icon: ChevronRight, size: 16 }));
}
export function PaginationEllipsis<M>(h: Html.H<M>, options: PaginationEllipsisOptions = {}) {
  return h.span
    .class(stylex.props(pagination.ellipsis).className, options.className)
    .children(
      Icon(h, { icon: Ellipsis, size: 16 }),
      h.span.class(stylex.props(a11y.hidden).className).children(options.label ?? 'More pages'),
    );
}

/** A whole pagination: Previous, the page range with its gaps, and Next, as buttons. */
function wholePagination<M>(h: Html.H<M>, options: PaginationOptions<M>) {
  const labels = paginationLabels(options.labels);
  const format = new Intl.NumberFormat(options.locale);
  const last = Math.max(1, Math.trunc(options.count));
  return Control(h, {
    ...paginationBindings(options),
    view: (p) => {
      const step = (to: number, label: string, name: string, side: 'previous' | 'next') => {
        const disabled = to < 1 || to > last;
        const chevron = Icon(h, {
          icon: side === 'previous' ? ChevronLeft : ChevronRight,
          size: 16,
        });
        return PaginationItem(h).children(
          p
            .go(h.button, Math.min(Math.max(to, 1), last))
            .attrs({
              type: 'button',
              'aria-label': name,
              'aria-disabled': disabled ? 'true' : undefined,
            })
            .disabled(disabled)
            .class(
              stylex.props(
                pagination.link,
                pagination.sizeDefault,
                pagination[side],
                disabled && pagination.disabled,
              ).className,
            )
            .children(...(side === 'previous' ? [chevron, label] : [label, chevron])),
        );
      };
      return h.nav
        .attrs({ role: 'navigation', 'aria-label': labels.nav })
        .class(stylex.props(pagination.root).className, options.className)
        .children(
          PaginationContent(h).children(
            step(p.page - 1, labels.previous, labels.previousPage, 'previous'),
            paginationRange(last, p.page, options.siblings, options.boundaries).map((item) =>
              typeof item === 'number'
                ? PaginationItem(h)
                    .key(String(item))
                    .children(
                      p
                        .go(h.button, item)
                        .attrs({
                          type: 'button',
                          'aria-current': item === p.page ? 'page' : undefined,
                          'aria-label': labels.page(format.format(item)),
                        })
                        .class(
                          stylex.props(
                            pagination.link,
                            pagination.sizePage,
                            item === p.page && pagination.active,
                          ).className,
                        )
                        .children(format.format(item)),
                    )
                : PaginationItem(h)
                    .key(item)
                    .children(PaginationEllipsis(h, { label: labels.more })),
            ),
            step(p.page + 1, labels.next, labels.nextPage, 'next'),
          ),
        );
    },
  });
}

/**
 * Pagination. With `count`, the component draws the whole control and keeps
 * or follows the current page. Without it, `Pagination` is the navigation
 * landmark that the parts below go in, for links of the caller's own.
 */
export function Pagination<M>(
  h: Html.H<M>,
  options?: PaginationClassOptions,
): ReturnType<Html.H<M>['nav']['attr']>;
export function Pagination<M>(h: Html.H<M>, options: PaginationOptions<M>): View.Child<M>;
export function Pagination<M>(h: Html.H<M>, options: PaginationRootOptions<M> = {}) {
  if ('count' in options) {
    return wholePagination(h, options);
  }
  return h.nav
    .attrs({ role: 'navigation', 'aria-label': 'pagination' })
    .class(stylex.props(pagination.root).className, options.className);
}
