import {
  SKY_COLOR,
  SKY_SOFT,
  SUPPLIES,
  plural,
  usd0,
} from '@repo/design-system/ui/block-cart-drawer-data';
import type { Supply } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerOptions } from '@repo/design-system/ui/block-cart-drawer-options';
import {
  BlockCartDrawerMessage as Message,
  blockCartDrawerSpec,
  blockCartDrawerState,
  blockCartDrawerView,
} from '@repo/design-system/ui/block-cart-drawer-state';
import { blockCartDrawer as styles } from '@repo/design-system/ui/styles/block-cart-drawer';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { cartButton } from '@repo/design-system/ui/web/internal/block-cart-drawer-buttons';
import {
  cartDrawerBody,
  kitArtSvg,
} from '@repo/design-system/ui/web/internal/block-cart-drawer-parts';
import { blockCartDrawerWeb as web } from '@repo/design-system/ui/web/internal/block-cart-drawer.stylex';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Sheet } from '@repo/design-system/ui/web/sheet';
import { Html } from 'effect/ui/html';
import { Plus, ShoppingBag, X } from 'lucide';

const Control = Html.component(blockCartDrawerSpec).make({
  ...blockCartDrawerState,
  view: (h, model) => {
    const { count } = blockCartDrawerView(model);
    const titleId = h.id('cart-drawer-title');

    const productCard = (s: Supply) =>
      h.article
        .key(s.id)
        .class(css(styles.productCard, web.productCard))
        .children(
          h.div.class(css(styles.artTile)).children(kitArtSvg(h, s.kind, css(web.artSvg))),
          h.div
            .class(css(styles.productMeta))
            .children(
              h.h3.class(css(styles.productName)).children(s.name),
              h.p.class(css(styles.productNote, web.productNote)).children(s.note),
            ),
          h.div.class(css(styles.productFoot)).children(
            h.span.class(css(styles.productPrice, web.tabular)).children(usd0(s.price)),
            Button(h, {
              variant: 'outline',
              size: 'sm',
              accessibleName: `Add to cart, ${s.name}`,
            })
              .style(cartButton.add)
              .attr('type', 'button')
              .on('click', Message.AddedItem({ id: s.id }))
              .children(Icon(h, { icon: Plus, size: 16 }), 'Add to cart'),
          ),
        );

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(styles.root, web.root), h.props.className)
      .children(
        h.div.class(css(styles.inner, web.inner)).children(
          h.header.class(css(styles.header)).children(
            h.div
              .class(css(styles.headerLead))
              .children(
                h.h2.attr('id', titleId).class(css(styles.title)).children('Front desk shop'),
                h.p
                  .class(css(styles.subtitle))
                  .children('Kit that makes check-in faster at your clinic.'),
              ),
            Sheet(h, {
              key: 'cart-drawer-sheet',
              open: model.open,
              onOpenChange: (open) => Message.SetOpen({ open }),
              view: (s) =>
                h.div.style({ display: 'contents' }).children(
                  s.trigger(Button(h, { variant: 'outline' }).style(cartButton.trigger)).children(
                    h.span.class(css(styles.triggerInner)).children(
                      Icon(h, { icon: ShoppingBag, size: 16 }),
                      'Cart',
                      h.span
                        .class(css(styles.countPill, web.tabular))
                        .style({ backgroundColor: SKY_SOFT, color: SKY_COLOR })
                        .children(RollingNumber(h, { key: 'cart-count', text: String(count) })),
                    ),
                    h.span.class(css(blockChromeWeb.srOnly)).children(`, ${plural(count, 'item')}`),
                  ),
                  s
                    .content({
                      side: 'right',
                      showCloseButton: false,
                    })
                    ?.style(cartButton.panel)
                    .children(
                      h.header.class(css(styles.sheetHead)).children(
                        s.title().style(cartButton.sheetTitle).children('Your cart'),
                        s
                          .close(Button(h, { variant: 'ghost', size: 'icon' }))
                          .attr('aria-label', 'Close the cart')
                          .children(Icon(h, { icon: X, size: 16 })),
                      ),
                      s
                        .description({ className: css(blockChromeWeb.srOnly) })
                        .children('Review the cart, apply a promo code and check out.'),
                      cartDrawerBody(h, model),
                    ),
                ),
            }),
          ),
          h.div
            .class(css(styles.productsGrid, web.productsGrid))
            .children(SUPPLIES.map(productCard)),
          h.p.attr('aria-live', 'polite').class(css(blockChromeWeb.srOnly)).children(model.status),
        ),
      );
  },
});

/** Front desk shop with slide-over cart drawer, quantities, promo code, and checkout. */
export function BlockCartDrawer<M>(h: Html.H<M>, options: BlockCartDrawerOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
