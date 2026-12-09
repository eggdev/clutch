import {
  SidebarDemoMessage,
  sidebarGalleryAccountIcon,
  sidebarGalleryGroups,
  sidebarGallerySpec,
  sidebarGalleryState,
} from '@repo/application/ui/gallery-sidebar';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarItem,
  SidebarTitle,
} from '@repo/design-system/ui/web/sidebar';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronLeft, ChevronRight } from 'lucide';

import { SidebarNavSample } from '@/src/gallery-sidebar-nav';

const layout = stylex.create({
  demo: { display: 'flex', alignItems: 'flex-start', gap: 24, height: 420 },
  nav: { width: 240 },
});
const Demo = Html.component(sidebarGallerySpec).make({
  ...sidebarGalleryState,
  view: (h, { collapsed, active }) =>
    h.div.class(stylex.props(layout.demo).className).children(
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
      Button(h, {
        variant: 'outline',
        size: 'sm',
        onPress: SidebarDemoMessage.ToggledCollapsed(),
      }).children(
        Icon(h, { icon: collapsed ? ChevronRight : ChevronLeft, size: 16 }),
        collapsed ? 'Expand' : 'Collapse',
      ),
    ),
});
export function gallerySidebar<M>(h: Html.H<M>) {
  return {
    sidebar: () => Demo(h, { key: 'gallery-sidebar' }),
    'sidebar-nav': () =>
      h.div.class(stylex.props(layout.nav).className).children(SidebarNavSample(h, {})),
  };
}
