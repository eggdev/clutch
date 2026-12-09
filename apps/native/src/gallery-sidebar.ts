import * as Native from '@effect/ui-native/Native';
import {
  SidebarDemoMessage,
  sidebarGalleryAccountIcon,
  sidebarGalleryGroups,
  sidebarGallerySpec,
  sidebarGalleryState,
} from '@repo/application/ui/gallery-sidebar';
import { Button } from '@repo/design-system/ui/native/button';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarItem,
  SidebarTitle,
} from '@repo/design-system/ui/native/sidebar';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

/** The sidebar is 240 points wide and its toggle sits beside it, wrapping below on a narrow screen. */
const layout = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  alignItems: 'flex-start',
  gap: 24,
} as const;
const frame = { height: 420 } as const;
const Demo = Native.component({ ...sidebarGallerySpec, reads: nativeThemeReads }).make({
  ...sidebarGalleryState,
  view: (h, { collapsed, active }) => {
    const label = collapsed ? 'Expand' : 'Collapse';
    return h.view.style(layout).children(
      h.view.style(frame).children(
        Sidebar(h, { collapsed, framed: true }).children(
          SidebarHeader(h).children(SidebarTitle(h).children('Acme')),
          SidebarContent(h).children(
            sidebarGalleryGroups.map((group, index) =>
              SidebarGroup(h, { spaced: index > 0 })
                .key(group.label)
                .children(
                  collapsed ? null : SidebarGroupLabel(h).children(group.label),
                  group.items.map((item) =>
                    SidebarItem(h, {
                      key: item.id,
                      icon: item.icon,
                      label: item.label,
                      active: active === item.id,
                      collapsed,
                      href: `#${item.id}`,
                      onPress: SidebarDemoMessage.ChoseItem({ id: item.id }),
                    }),
                  ),
                ),
            ),
          ),
          SidebarFooter(h).children(
            SidebarItem(h, { label: 'Account', icon: sidebarGalleryAccountIcon, collapsed }),
          ),
        ),
      ),
      Button(h, {
        variant: 'outline',
        size: 'sm',
        label,
        onPress: SidebarDemoMessage.ToggledCollapsed(),
      }),
    );
  },
});
export function gallerySidebar<M>(h: ThemedH<M>) {
  return {
    sidebar: () => Demo(h, { key: 'gallery-sidebar' }),
    'sidebar-nav': () => SidebarNavSample(h, {}),
  };
}
