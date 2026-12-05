import { Link, Pressable } from '@effect/ui-native/kit';
import { Icon } from '@repo/design-system/ui/native/icon';
import { breadcrumb } from '@repo/design-system/ui/native/styles/breadcrumb';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import type {
  BreadcrumbLinkOptions,
  BreadcrumbSeparatorOptions,
  SurfacePartOptions,
} from '@repo/design-system/ui/options';
import type { View } from 'effect/ui';
import { ChevronRight, Ellipsis } from 'lucide';

export function Breadcrumb<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'navigation').prop('accessibilityLabel', 'breadcrumb');
}
export function BreadcrumbList<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'list').style(breadcrumb(h.reads.theme).list.view);
}
export function BreadcrumbItem<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view.prop('role', 'listitem').style(breadcrumb(h.reads.theme).item.view);
}
export function BreadcrumbLink<M>(h: ThemedH<M>, options: BreadcrumbLinkOptions<M> = {}) {
  const styles = breadcrumb(h.reads.theme);
  const target =
    options.href === undefined
      ? Pressable(h, { onPress: options.onPress }).prop('accessibilityRole', 'link')
      : Link(h, { href: options.href, onPress: options.onPress });
  return h.text
    .style({ ...styles.list.text, ...styles.link.text })
    .forward((label) => target.children(label));
}
export function BreadcrumbPage<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  const styles = breadcrumb(h.reads.theme);
  return h.text
    .prop('accessibilityRole', 'link')
    .prop('accessibilityState', { disabled: true, selected: true })
    .style({ ...styles.list.text, ...styles.page.text });
}
export function BreadcrumbSeparator<M, R = never>(
  h: ThemedH<M>,
  options: BreadcrumbSeparatorOptions<Exclude<View.Content<M, R>, View.Text> | string> = {},
) {
  const styles = breadcrumb(h.reads.theme);
  const content =
    typeof options.children === 'string'
      ? h.text.style(styles.list.text).children(options.children)
      : options.children;
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(styles.separator.view)
    .children(content ?? Icon(h, { icon: ChevronRight, size: 14, color: h.reads.theme.fgMuted }));
}
export function BreadcrumbEllipsis<M>(h: ThemedH<M>, _options: SurfacePartOptions = {}) {
  return h.view
    .prop('accessibilityElementsHidden', true)
    .prop('importantForAccessibility', 'no-hide-descendants')
    .style(breadcrumb(h.reads.theme).ellipsis.view)
    .children(Icon(h, { icon: Ellipsis, size: 16, color: h.reads.theme.fgMuted }));
}
