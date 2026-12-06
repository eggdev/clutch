import * as Native from '@effect/ui-native/Native';
import {
  controlledLabel,
  megaMenuItems,
  navigationComponents,
  navigationFeatured,
  navigationGuides,
  navigationHardware,
  navigationIntro,
  navigationReference,
  navigationSoftware,
  NavigationVariantsMessage,
  navigationVariantsSpec,
  navigationVariantsState,
} from '@repo/application/ui/gallery-navigation';
import type { NavigationEntry } from '@repo/application/ui/gallery-navigation';
import { Button } from '@repo/design-system/ui/native/button';
import { MegaMenu } from '@repo/design-system/ui/native/mega-menu';
import { NavigationMenu } from '@repo/design-system/ui/native/navigation-menu';
import { navigationMenuSheet } from '@repo/design-system/ui/native/styles/navigation-menu-sheet';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { navigationLink, navigationPanel } from '@repo/design-system/ui/navigation-menu-nodes';
import type {
  NavigationMenuItemSpec,
  NavigationMenuParts,
} from '@repo/design-system/ui/navigation-menu-options';

type Box<M> = ReturnType<ThemedH<M>['view']['attr']>;
type Content<M> = Native.NoTextInput<M>;
type Parts<M> = NavigationMenuParts<M, Box<M>, Content<M>>;
type Item<M> = NavigationMenuItemSpec<M, Box<M>, Content<M>>;

/** The rows and links the demos draw in their panels, in the menu's native look. */
function demoParts<M>(h: ThemedH<M>) {
  const sheet = navigationMenuSheet(h.reads.theme);
  /** A panel row: its title over a two-line description. */
  const row = (parts: Parts<M>, [title, href, description]: NavigationEntry) =>
    parts
      .link({ href })
      .key(title)
      .style(sheet.item.view)
      .children(
        h.text.style(sheet.itemTitle.text).children(title),
        h.text.style(sheet.itemText.text).prop('numberOfLines', 2).children(description),
      );
  /** A panel of rows. */
  const list =
    (entries: ReadonlyArray<NavigationEntry>, tight = false) =>
    (parts: Parts<M>) =>
      h.view
        .style({ ...sheet.panel.view, ...(tight && sheet.panelTight.view) })
        .children(entries.map((entry) => row(parts, entry)));
  /** A link in the bar, drawn like a trigger. */
  const barLink = (value: string, label: string, href: string): Item<M> =>
    navigationLink(value, (parts: Parts<M>) =>
      parts
        .link({ href, look: 'trigger' })
        .children(h.text.style(sheet.trigger.text).children(label)),
    );
  /** Overview, Guides and a Pricing link: the right-to-left and vertical menus. */
  const triple = (): ReadonlyArray<Item<M>> => [
    navigationPanel('overview', 'Overview', list(navigationGuides, true)),
    navigationPanel('guides', 'Guides', list(navigationReference, true)),
    barLink('pricing', 'Pricing', '#pricing'),
  ];
  return { sheet, row, list, barLink, triple };
}

const setNavigationValue = (value: string) => NavigationVariantsMessage.SetValue({ value });

function navigationDemo<M>(h: ThemedH<M>) {
  const { sheet, row, list, barLink } = demoParts(h);
  const featured = (parts: Parts<M>) =>
    parts
      .link({ href: navigationFeatured.href })
      .key('featured')
      .style(sheet.featured.view)
      .children(
        h.text.style(sheet.featuredTitle.text).children(navigationFeatured.title),
        h.text.style(sheet.featuredText.text).children(navigationFeatured.description),
      );
  return NavigationMenu(h, {
    key: 'main',
    indicator: true,
    items: [
      navigationPanel('getting-started', 'Getting started', (parts: Parts<M>) =>
        h.view.style(sheet.panel.view).children(
          featured(parts),
          navigationIntro.map((entry) => row(parts, entry)),
        ),
      ),
      navigationPanel('components', 'Components', list(navigationComponents)),
      barLink('documentation', 'Documentation', '#documentation'),
    ],
  });
}

const VariantsDemo = Native.component({ ...navigationVariantsSpec, reads: nativeThemeReads }).make({
  ...navigationVariantsState,
  view: (h, model) => {
    const { list, barLink, triple } = demoParts(h);
    const muted = { color: h.reads.theme.fgMuted, fontSize: 14, lineHeight: 20 } as const;
    const outline = (label: string, value: string) =>
      Button(h, { variant: 'outline', size: 'sm', label, onPress: setNavigationValue(value) });
    return h.view.style({ gap: 32 }).children(
      h.view
        .key('controlled')
        .style({ gap: 12 })
        .children(
          h.view
            .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 8 })
            .children(
              outline('Open guides', 'guides'),
              outline('Open reference', 'reference'),
              outline('Close', ''),
            ),
          h.text.style(muted).children(controlledLabel(model.value)),
          NavigationMenu(h, {
            key: 'ctl',
            value: model.value,
            onValueChange: setNavigationValue,
            items: [
              navigationPanel('guides', 'Guides', list(navigationGuides, true)),
              navigationPanel('reference', 'Reference', list(navigationReference, true)),
              barLink('blog', 'Blog', '#blog'),
            ],
          }),
        ),
      h.view.key('sub').children(
        NavigationMenu(h, {
          key: 'sub-root',
          items: [
            navigationPanel(
              'products',
              'Products',
              (parts: Parts<typeof NavigationVariantsMessage.Type>) =>
                h.view.style({ padding: 12 }).children(
                  parts.sub({
                    key: 'products-sub',
                    defaultValue: 'hardware',
                    orientation: 'vertical',
                    items: [
                      navigationPanel('hardware', 'Hardware', list(navigationHardware, true)),
                      navigationPanel('software', 'Software', list(navigationSoftware, true)),
                    ],
                  }),
                ),
            ),
            barLink('pricing', 'Pricing', '#pricing'),
          ],
        }),
      ),
      h.view
        .key('rtl')
        .children(NavigationMenu(h, { key: 'rtl-root', dir: 'rtl', items: triple() })),
      h.view.key('vertical').children(
        NavigationMenu(h, {
          key: 'vertical-root',
          orientation: 'vertical',
          indicator: true,
          items: triple(),
        }),
      ),
    );
  },
});

export function galleryNavigation<M>(h: ThemedH<M>) {
  return {
    'navigation-menu': () => navigationDemo(h),
    'navigation-menu-variants': () => VariantsDemo(h, { key: 'gallery-navigation-variants' }),
    'mega-menu': () => MegaMenu(h, { key: 'gallery-mega-menu', items: megaMenuItems }),
  };
}
