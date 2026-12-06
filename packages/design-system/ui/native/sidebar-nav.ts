import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { Icon } from '@repo/design-system/ui/native/icon';
import { accentTint } from '@repo/design-system/ui/native/internal/accent-tint';
import { sidebarNav as styles } from '@repo/design-system/ui/native/styles/sidebar-nav';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { sidebarNavIcons } from '@repo/design-system/ui/sidebar-nav-icons';
import type { SidebarNavOptions } from '@repo/design-system/ui/sidebar-nav-options';
import {
  sidebarNavItems,
  sidebarNavMessage,
  sidebarNavSections,
  sidebarNavSpec,
  sidebarNavState,
} from '@repo/design-system/ui/sidebar-nav-state';

const Control = Native.component({ ...sidebarNavSpec, reads: nativeThemeReads }).make({
  ...sidebarNavState,
  view: (h, model) => {
    const s = styles(h.reads.theme);
    const activeBackground = accentTint(h.reads.theme.accent);
    const glyph = (
      icon: keyof typeof sidebarNavIcons,
      size: number,
      strokeWidth: number,
      color: string,
    ) => Icon(h, { icon: sidebarNavIcons[icon], size, strokeWidth, color });
    const button = (label: string, onPress?: typeof sidebarNavMessage.Type) =>
      (onPress === undefined ? Pressable(h, {}) : Pressable(h, { onPress }))
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label);
    return h.view
      .prop('role', 'navigation')
      .prop('accessibilityLabel', 'Workspace navigation')
      .style({ ...s.root.view, ...s.root.text })
      .children(
        button(`${h.props.workspace}, ${h.props.detail}`)
          .style({ ...s.workspace.view, ...s.workspace.text })
          .children(
            h.view
              .style(s.avatar.view)
              .children(h.text.style(s.avatar.text).children(h.props.workspace.charAt(0))),
            h.view
              .style(s.workspaceText.view)
              .children(
                h.text.style(s.workspaceName.text).children(h.props.workspace),
                h.text.style(s.workspaceDetail.text).children(h.props.detail),
              ),
            h.view.style(s.glyph.view).children(glyph('chevrons', 12, 2, s.glyph.text.color)),
          ),
        h.view.style({ ...s.search.view, ...s.search.text }).children(
          h.view.style(s.glyph.view).children(glyph('search', 12, 2, s.glyph.text.color)),
          h.input
            .prop('placeholder', 'Quick search')
            .prop('placeholderTextColor', s.searchInput.placeholderTextColor)
            .prop('accessibilityLabel', 'Quick search')
            .style({ ...s.searchInput.view, ...s.searchInput.text })
            .value(model.query)
            .on('input', ({ value }) => sidebarNavMessage.Typed({ query: value })),
          h.text.style(s.kbd.text).children('/'),
        ),
        button('New task', sidebarNavMessage.AddedTask())
          .style({ ...s.action.view, ...s.action.text })
          .children(
            h.text.style({ ...s.action.text, ...s.actionLabel.text }).children('New task'),
            h.view.style(s.actionPlus.view).children(glyph('plus', 9, 3, s.actionPlus.text.color)),
          ),
        h.view
          .prop('accessibilityRole', 'list')
          .style(s.list.view)
          .children(
            sidebarNavSections.map((section) =>
              h.view
                .key(section)
                .style(s.section.view)
                .children(
                  h.text.style(s.sectionLabel.text).children(section),
                  h.view.style(s.items.view).children(
                    sidebarNavItems
                      .filter((item) => item.section === section)
                      .map((item) => {
                        const current = item.key === model.active;
                        const itemStyle = current ? s.itemLabelActive : s.itemLabelIdle;
                        const glyphStyle = current ? s.itemGlyphActive : s.itemGlyphIdle;
                        return button(item.label, sidebarNavMessage.Chose({ key: item.key }))
                          .key(item.key)
                          .prop('accessibilityState', { selected: current })
                          .style({
                            ...s.item.view,
                            ...(current ? { backgroundColor: activeBackground } : {}),
                          })
                          .children(
                            h.view
                              .style({ ...s.itemGlyph.view, ...glyphStyle.view })
                              .children(glyph(item.key, 13, 1.8, glyphStyle.text.color)),
                            h.text
                              .style({ ...s.itemLabel.text, ...itemStyle.text, ...itemStyle.view })
                              .children(item.label),
                            item.count
                              ? h.text
                                  .key(`badge-${model.badge}`)
                                  .style({
                                    ...s.badge.view,
                                    ...s.badge.text,
                                    ...(current
                                      ? s.badgeActive.view
                                      : { backgroundColor: activeBackground }),
                                    ...(current ? s.badgeActive.text : s.badgeIdle.text),
                                  })
                                  .children(String(model.badge))
                              : null,
                            item.plus && current
                              ? h.view
                                  .style({ ...s.plus.view, ...s.plusShown.view })
                                  .children(glyph('plus', 10, 2.5, s.plus.text.color))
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

export function SidebarNav<M>(h: ThemedH<M>, options: SidebarNavOptions = {}) {
  return Control(h, {
    key: options.key,
    props: {
      workspace: options.workspace ?? 'Creamery Ops',
      detail: options.detail ?? 'Production Workspace',
      className: options.className,
    },
  });
}
