import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavOptions } from '@repo/design-system/ui/sidebar-nav-options';
import {
  sidebarNavItems,
  sidebarNavMessage,
  sidebarNavSections,
  sidebarNavSpec,
  sidebarNavState,
} from '@repo/design-system/ui/sidebar-nav-state';
import { sidebarNav as s } from '@repo/design-system/ui/styles/sidebar-nav';
import { Icon } from '@repo/design-system/ui/web/icon';
import { sidebarNavMotion } from '@repo/design-system/ui/web/internal/sidebar-nav-motion.stylex';
import { sidebarNavPill } from '@repo/design-system/ui/web/internal/sidebar-nav-pill';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';

const Control = Html.component(sidebarNavSpec).make({
  ...sidebarNavState,
  view: (h, model) => {
    const { workspace, detail, className } = h.props;
    const { active, hovered, query, badge } = model;
    const glyph = (icon: keyof typeof sidebarNavIcons, size: number, strokeWidth: number) =>
      Icon(h, { icon: sidebarNavIcons[icon], size, strokeWidth });
    return h.div.class(stylex.props(s.root).className, className).children(
      h.button
        .attrs({ type: 'button' })
        .class(stylex.props(s.workspace).className)
        .children(
          h.span.class(stylex.props(s.avatar).className).children(workspace.charAt(0)),
          h.span
            .class(stylex.props(s.workspaceText).className)
            .children(
              h.span.class(stylex.props(s.workspaceName).className).children(workspace),
              h.span.class(stylex.props(s.workspaceDetail).className).children(detail),
            ),
          h.span.class(stylex.props(s.glyph).className).children(glyph('chevrons', 12, 2)),
        ),
      h.label.class(stylex.props(s.search).className).children(
        h.span.class(stylex.props(s.glyph).className).children(glyph('search', 12, 2)),
        h.input
          .value(query)
          .on('input', ({ value }) => sidebarNavMessage.Typed({ query: value }))
          .attrs({ placeholder: 'Quick search', 'aria-label': 'Quick search' })
          .class(stylex.props(s.searchInput).className),
        h.kbd.class(stylex.props(s.kbd).className).children('/'),
      ),
      h.button
        .attrs({ type: 'button' })
        .on('click', sidebarNavMessage.AddedTask())
        .class(stylex.props(s.action).className)
        .children(
          h.span.class(stylex.props(s.actionLabel).className).children('New task'),
          h.span.class(stylex.props(s.actionPlus).className).children(glyph('plus', 9, 3)),
        ),
      h.div
        .class(stylex.props(s.list).className)
        .on('pointerleave', sidebarNavMessage.Hovered({ key: null }))
        .onMount(sidebarNavPill({ target: hovered ?? active }))
        .children(
          h.span
            .attrs({ 'aria-hidden': 'true' })
            .class(stylex.props(sidebarNavMotion.pill).className),
          sidebarNavSections.map((section) =>
            h.div
              .key(section)
              .class(stylex.props(s.section).className)
              .children(
                h.div.class(stylex.props(s.sectionLabel).className).children(section),
                h.div.class(stylex.props(s.items).className).children(
                  sidebarNavItems
                    .filter((item) => item.section === section)
                    .map((item) => {
                      const current = item.key === active;
                      return h.button
                        .key(item.key)
                        .attrs({
                          type: 'button',
                          'data-nav-key': item.key,
                          'aria-current': current ? 'page' : undefined,
                        })
                        .on('pointerenter', sidebarNavMessage.Hovered({ key: item.key }))
                        .on('focus', sidebarNavMessage.Hovered({ key: item.key }))
                        .on('blur', sidebarNavMessage.Hovered({ key: null }))
                        .on('click', sidebarNavMessage.Chose({ key: item.key }))
                        .class(stylex.props(s.item).className)
                        .children(
                          h.span
                            .class(
                              stylex.props(
                                s.itemGlyph,
                                current ? s.itemGlyphActive : s.itemGlyphIdle,
                              ).className,
                            )
                            .children(glyph(item.key, 13, 1.8)),
                          h.span
                            .class(
                              stylex.props(
                                s.itemLabel,
                                current ? s.itemLabelActive : s.itemLabelIdle,
                              ).className,
                            )
                            .children(item.label),
                          item.count
                            ? h.span
                                .key(`badge-${badge}`)
                                .class(
                                  stylex.props(
                                    s.badge,
                                    current ? s.badgeActive : s.badgeIdle,
                                    sidebarNavMotion.pop,
                                  ).className,
                                )
                                .children(String(badge))
                            : null,
                          item.plus
                            ? h.span
                                .class(
                                  stylex.props(
                                    s.plus,
                                    (current || hovered === item.key) && s.plusShown,
                                  ).className,
                                )
                                .children(glyph('plus', 10, 2.5))
                            : null,
                        );
                    }),
                ),
              ),
          ),
        ),
    );
  },
});

export function SidebarNav<M>(h: Html.H<M>, options: SidebarNavOptions = {}) {
  return Control(h, {
    key: options.key,
    props: {
      workspace: options.workspace ?? 'Creamery Ops',
      detail: options.detail ?? 'Production Workspace',
      className: options.className,
    },
  });
}
