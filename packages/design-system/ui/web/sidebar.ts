import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';
import type {
  SidebarClassOptions,
  SidebarGroupOptions,
  SidebarInsetOptions,
  SidebarItemOptions,
  SidebarLayoutOptions,
  SidebarOptions,
} from '@repo/design-system/ui/sidebar-options';
import { sidebar } from '@repo/design-system/ui/styles/sidebar';
import { Icon } from '@repo/design-system/ui/web/icon';
import { sidebarWeb } from '@repo/design-system/ui/web/internal/sidebar.stylex';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** Fixed-height viewport shell pairing a `Sidebar` with an independently scrollable `SidebarInset`. */
export const SidebarLayout = <M>(h: Html.H<M>, options: SidebarLayoutOptions = {}) =>
  h.div.class(
    stylex.props(
      sidebar.layout,
      sidebarWeb.layout,
      options.variant === 'inset' && sidebar.layoutInset,
    ).className,
    options.className,
  );

/** The sidebar's root: fixed to the viewport shell height, 15rem wide or 4rem when `collapsed`. */
export const Sidebar = <M>(h: Html.H<M>, options: SidebarOptions = {}) =>
  h.aside
    .attr('data-collapsed', options.collapsed === undefined ? undefined : String(options.collapsed))
    .class(
      stylex.props(
        sidebar.root,
        options.variant === 'inset' && sidebar.rootInset,
        options.collapsed && sidebar.collapsed,
        options.framed && sidebar.framed,
      ).className,
      options.className,
    );

export const SidebarHeader = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebar.header).className, options.className);

/** The title of a sidebar header; it truncates when the sidebar is narrow. */
export const SidebarTitle = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.span.class(stylex.props(sidebar.title).className, options.className);

export const SidebarContent = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebar.content).className, options.className);

export const SidebarFooter = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.div.class(stylex.props(sidebar.footer).className, options.className);

/** The main content container beside `Sidebar`, locked to viewport height with its own scroll region. */
export const SidebarInset = <M>(h: Html.H<M>, options: SidebarInsetOptions = {}) =>
  h.div.class(
    stylex.props(sidebar.inset, options.variant === 'inset' && sidebar.insetFramed).className,
    options.className,
  );

/** Pinned top header bar inside `SidebarInset` that stays fixed while `SidebarInsetContent` scrolls. */
export const SidebarInsetHeader = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.header.class(stylex.props(sidebar.insetHeader).className, options.className);

/** Independently scrollable content area inside `SidebarInset`. */
export const SidebarInsetContent = <M>(h: Html.H<M>, options: SidebarClassOptions = {}) =>
  h.main.class(stylex.props(sidebar.insetContent).className, options.className);

export const SidebarGroup = <M>(h: Html.H<M>, options: SidebarGroupOptions = {}) =>
  h.div.class(
    stylex.props(sidebar.group, options.spaced && sidebar.groupSpaced).className,
    options.className,
  );

export const SidebarGroupLabel = <M>(h: Html.H<M>, options: SidebarGroupLabelOptions = {}) =>
  h.p.class(stylex.props(sidebar.groupLabel).className, options.className);

/**
 * A navigation button. It names itself by its label, which a collapsed sidebar
 * does not draw, and it marks the active item with `aria-current`.
 */
export const SidebarItem = <M>(h: Html.H<M>, options: SidebarItemOptions<M>) => {
  const { icon, label, active, collapsed, onPress } = options;
  const item = h.button
    .attrs({
      type: 'button',
      'aria-label': label,
      'aria-current': active ? 'page' : undefined,
    })
    .class(
      stylex.props(
        sidebar.item,
        active ? sidebar.itemActive : sidebar.itemIdle,
        collapsed && sidebar.itemCollapsed,
      ).className,
      options.className,
    );
  const keyed = options.key === undefined ? item : item.key(options.key);
  const pressable = onPress === undefined ? keyed : keyed.on('click', onPress);
  return pressable.children(
    icon
      ? h.span
          .key('icon')
          .class(stylex.props(sidebar.itemIcon).className)
          .children(Icon(h, { icon, size: 16 }))
      : null,
    collapsed
      ? null
      : h.span.key('label').class(stylex.props(sidebar.itemLabel).className).children(label),
  );
};
