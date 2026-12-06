import { Link, Pressable } from '@effect/ui-native/kit';
import { Icon } from '@repo/design-system/ui/native/icon';
import { pagination } from '@repo/design-system/ui/native/styles/pagination';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  PaginationClassOptions,
  PaginationLinkOptions,
} from '@repo/design-system/ui/pagination-options';
import { ChevronLeft, ChevronRight, Ellipsis } from 'lucide';

export function Pagination<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view
    .prop('role', 'navigation')
    .prop('accessibilityRole', 'navigation')
    .prop('accessibilityLabel', 'pagination')
    .style(pagination(h.reads.theme).root.view);
}
export function PaginationContent<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view.prop('role', 'list').style(pagination(h.reads.theme).content.view);
}
export function PaginationItem<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view.prop('role', 'listitem').style(pagination(h.reads.theme).item.view);
}
function targetFor<M>(h: ThemedH<M>, options: PaginationLinkOptions<M>) {
  const s = pagination(h.reads.theme);
  const disabled = options.disabled === true;
  const size = options.size ?? 'icon';
  const sizeStyles = {
    default: s.sizeDefault,
    sm: s.sizeSm,
    lg: s.sizeLg,
    icon: s.sizeIcon,
    'icon-sm': s.sizeIconSmall,
  }[size];
  const target =
    options.href !== undefined && !disabled
      ? Link(h, { href: options.href, onPress: options.onPress })
      : Pressable(h, {
          props: { disabled },
          onPress: disabled ? undefined : options.onPress,
        }).prop('accessibilityRole', 'link');
  return target
    .prop('accessible', true)
    .prop('accessibilityLabel', options.label)
    .prop('accessibilityState', { selected: options.isActive === true, disabled })
    .style({
      ...s.link.view,
      ...sizeStyles.view,
      ...(options.isActive ? s.active.view : {}),
      ...(disabled ? s.disabled.view : {}),
    });
}
export function PaginationLink<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = pagination(h.reads.theme);
  const size = options.size ?? 'icon';
  const sizeText = {
    default: s.link.text,
    sm: s.sizeSm.text,
    lg: s.link.text,
    icon: s.link.text,
    'icon-sm': s.sizeIconSmall.text,
  }[size];
  return h.text
    .style({
      ...s.link.text,
      ...sizeText,
      ...(options.isActive ? s.active.text : {}),
      ...(options.disabled ? s.disabled.text : {}),
    })
    .forward((label) => targetFor(h, options).children(label));
}
export function PaginationPrevious<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = pagination(h.reads.theme);
  return targetFor(h, {
    ...options,
    size: options.size ?? 'default',
    label: options.label ?? 'Go to previous page',
  })
    .style({
      ...s.link.view,
      ...s.sizeDefault.view,
      ...s.previous.view,
      ...(options.isActive ? s.active.view : {}),
      ...(options.disabled ? s.disabled.view : {}),
    })
    .children(
      Icon(h, { icon: ChevronLeft, size: 16, color: h.reads.theme.fgMuted }),
      h.text
        .style({ ...s.link.text, ...(options.isActive ? s.active.text : {}) })
        .children('Previous'),
    );
}
export function PaginationNext<M>(h: ThemedH<M>, options: PaginationLinkOptions<M> = {}) {
  const s = pagination(h.reads.theme);
  return targetFor(h, {
    ...options,
    size: options.size ?? 'default',
    label: options.label ?? 'Go to next page',
  })
    .style({
      ...s.link.view,
      ...s.sizeDefault.view,
      ...s.next.view,
      ...(options.isActive ? s.active.view : {}),
      ...(options.disabled ? s.disabled.view : {}),
    })
    .children(
      h.text.style({ ...s.link.text, ...(options.isActive ? s.active.text : {}) }).children('Next'),
      Icon(h, { icon: ChevronRight, size: 16, color: h.reads.theme.fgMuted }),
    );
}
export function PaginationEllipsis<M>(h: ThemedH<M>, _options: PaginationClassOptions = {}) {
  return h.view
    .style(pagination(h.reads.theme).ellipsis.view)
    .prop('accessible', false)
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .children(Icon(h, { icon: Ellipsis, size: 16, color: h.reads.theme.fgMuted }));
}
