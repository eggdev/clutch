import type { SidebarGroupLabelOptions } from '@repo/design-system/ui/options';
import type {
  SidebarClassOptions,
  SidebarGroupOptions,
  SidebarItemOptions,
  SidebarOptions,
} from '@repo/design-system/ui/sidebar-options';
import { sidebar } from '@repo/design-system/ui/styles/sidebar';
import { Icon } from '@repo/design-system/ui/web/icon';
import * as stylex from '@stylexjs/stylex';
import type { Html } from 'effect/ui/html';

/** The sidebar's root: 16rem wide, 4rem when `collapsed`, and a width that eases between them. */
export const Sidebar = <M>(h: Html.H<M>, options: SidebarOptions = {}) =>
  h.div
    .attr('data-collapsed', options.collapsed === undefined ? undefined : String(options.collapsed))
    .class(
      stylex.props(
        sidebar.root,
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

export const SidebarGroup = <M>(h: Html.H<M>, options: SidebarGroupOptions = {}) =>
  h.div.class(
    stylex.props(sidebar.group, options.spaced && sidebar.groupSpaced).className,
    options.className,
  );

export const SidebarGroupLabel = <M>(h: Html.H<M>, options: SidebarGroupLabelOptions = {}) =>
  h.p.class(stylex.props(sidebar.groupLabel).className, options.className);

/** A primary click with no modifier key: the click that follows a link in place. */
const isPlainClick = ({ button, ctrl, meta, shift, alt }: Html.PointerPayload) =>
  button === 0 && !ctrl && !meta && !shift && !alt;

/**
 * A navigation item. It names itself by its label, which a collapsed sidebar
 * does not draw, and it marks the active item with `aria-current`. With an
 * `href` it is a link, so it opens in a new tab and can be shared.
 */
export const SidebarItem = <M>(h: Html.H<M>, options: SidebarItemOptions<M>) => {
  const { icon, label, active, collapsed, onPress } = options;
  const { className } = stylex.props(
    sidebar.item,
    active ? sidebar.itemActive : sidebar.itemIdle,
    collapsed && sidebar.itemCollapsed,
  );
  const current = active ? 'page' : undefined;
  const children = [
    icon
      ? h.span
          .key('icon')
          .class(stylex.props(sidebar.itemIcon).className)
          .children(Icon(h, { icon, size: 16 }))
      : null,
    collapsed
      ? null
      : h.span
          .key('label')
          .class(
            stylex.props(sidebar.itemLabel, options.wrap === true && sidebar.itemLabelWrap)
              .className,
          )
          .children(label),
  ];
  if (options.href !== undefined) {
    const link = h.a
      .attrs({ 'aria-label': label, 'aria-current': current, href: options.href })
      .class(className, options.className);
    const keyed = options.key === undefined ? link : link.key(options.key);
    // A plain click sends `onPress` in place of the browser's navigation; a
    // modified or middle click is the browser's, so it opens a new tab.
    const routed =
      onPress === undefined
        ? keyed
        : keyed.on('click', (click) => (isPlainClick(click) ? onPress : undefined), {
            preventDefault: true,
          });
    return routed.children(...children);
  }
  const item = h.button
    .attrs({ type: 'button', 'aria-label': label, 'aria-current': current })
    .class(className, options.className);
  const keyed = options.key === undefined ? item : item.key(options.key);
  return (onPress === undefined ? keyed : keyed.on('click', onPress)).children(...children);
};
