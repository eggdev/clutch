import { PRODUCT_SORTS, plural } from '@repo/design-system/ui/block-product-listing-data';
import type { BlockProductListingOptions } from '@repo/design-system/ui/block-product-listing-options';
import {
  BlockProductListingMessage as Message,
  blockProductListingSpec,
  blockProductListingState,
  blockProductListingView,
} from '@repo/design-system/ui/block-product-listing-state';
import { menuRadioGroup, menuRadioItem } from '@repo/design-system/ui/menu-nodes';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { DropdownMenu } from '@repo/design-system/ui/web/dropdown-menu';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import {
  filterPanelWeb,
  productCardWeb,
} from '@repo/design-system/ui/web/internal/block-product-listing-views';
import { blockProductListingWeb as web } from '@repo/design-system/ui/web/internal/block-product-listing.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ChevronDown, Funnel, ShoppingBag } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockProductListingSpec).make({
  ...blockProductListingState,
  view: (h, model) => {
    const { shown, dirty, sortLabel } = blockProductListingView(model);

    const grid =
      shown.length === 0
        ? h.div.class(css(web.emptyState)).children(
            h.p.class(css(web.emptyText)).children('Nothing matches these filters.'),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              disabled: !dirty,
              onPress: Message.ClearedFilters(),
            }).children('Clear filters'),
          )
        : h.ul
            .class(css(web.productGrid))
            .children(shown.map((product) => productCardWeb(h, product, model)));

    return h.section
      .attr('aria-labelledby', 'product-listing-title')
      .class(css(blockChrome.card, web.card))
      .children(
        h.header.class(css(web.header)).children(
          h.div.class(css(web.headerTitleRow)).children(
            h.h2
              .attr('id', 'product-listing-title')
              .class(css(web.headerTitle))
              .children('Staff uniforms'),
            h.span
              .class(css(web.countText))
              .attr('aria-live', 'polite')
              .children(
                RollingNumber(h, { key: 'product-listing-count', text: String(shown.length) }),
                shown.length === 1 ? '\u00A0item' : '\u00A0items',
              ),
          ),
          h.div.class(css(web.headerControls)).children(
            Button(h, {
              variant: 'outline',
              size: 'sm',
              className: css(web.filterToggleBtn),
              onPress: Message.ToggledFilterPanel(),
            })
              .attr('aria-expanded', model.panel ? 'true' : 'false')
              .attr('aria-controls', 'product-listing-filters')
              .children(Icon(h, { icon: Funnel, size: 16 }), 'Filters'),
            DropdownMenu(h, {
              key: 'product-listing-sort',
              align: 'end',
              trigger: Button(h, { variant: 'outline', size: 'sm' })
                .attr('aria-label', `Sort: ${sortLabel}`)
                .children(sortLabel, Icon(h, { icon: ChevronDown, size: 16 })),
              nodes: [
                menuRadioGroup(
                  {
                    value: model.sort,
                    onValueChange: (sort) => Message.Sorted({ sort }),
                  },
                  ...PRODUCT_SORTS.map((s) => menuRadioItem({ value: s.value }, s.label)),
                ),
              ],
            }),
            Button(h, { variant: 'ghost', size: 'sm' })
              .attr('aria-label', `Bag, ${plural(model.bag, 'item')}`)
              .children(
                Icon(h, { icon: ShoppingBag, size: 16 }),
                RollingNumber(h, { key: 'product-listing-bag', text: String(model.bag) }),
              ),
          ),
        ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.status),
        h.div
          .class(css(web.bodyGrid))
          .children(filterPanelWeb(h, model, dirty), h.div.class(css(web.gridWrap)).children(grid)),
      );
  },
});

export function BlockProductListing<M>(h: Html.H<M>, options: BlockProductListingOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
