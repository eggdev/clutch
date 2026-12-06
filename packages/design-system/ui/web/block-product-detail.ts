import {
  DETAIL_MAX_QTY,
  DETAIL_RATING,
  DETAIL_REVIEW_TOTAL,
  DETAIL_TITLE,
  detailPlural,
  detailSizeOf,
  detailUsd0,
} from '@repo/design-system/ui/block-product-detail-data';
import type { BlockProductDetailOptions } from '@repo/design-system/ui/block-product-detail-options';
import {
  BlockProductDetailMessage as Message,
  blockProductDetailSpec,
  blockProductDetailState,
} from '@repo/design-system/ui/block-product-detail-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { starsWeb } from '@repo/design-system/ui/web/internal/block-product-detail-art';
import {
  galleryWeb,
  pickersWeb,
  promisesAndReviewsWeb,
} from '@repo/design-system/ui/web/internal/block-product-detail-views';
import { blockProductDetailWeb as web } from '@repo/design-system/ui/web/internal/block-product-detail.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { Check, ChevronRight, Heart, Minus, Plus, ShoppingBag } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockProductDetailSpec).make({
  ...blockProductDetailState,
  view: (h, model) => {
    const size = detailSizeOf(model.size);
    const total = size.price * model.quantity;
    const flashing = model.token !== 0;
    const { finishPicker, sizePicker } = pickersWeb(h, model);
    const { promisesEl, reviewsEl, accordionEl } = promisesAndReviewsWeb(h);

    const quantity = h.div
      .key('quantity')
      .attr('role', 'group')
      .attr('aria-label', 'Quantity')
      .class(css(web.qtyBox))
      .children(
        Button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          disabled: model.quantity <= 1,
          onPress: Message.ChangedQuantity({ by: -1 }),
        })
          .key('less')
          .attr('aria-label', 'One fewer')
          .children(Icon(h, { icon: Minus, size: 16 })),
        h.span
          .key('value')
          .attr('aria-live', 'polite')
          .class(css(web.qtyVal))
          .children(
            RollingNumber(h, {
              key: 'product-detail-quantity',
              text: String(model.quantity),
            }),
          ),
        Button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          disabled: model.quantity >= DETAIL_MAX_QTY,
          onPress: Message.ChangedQuantity({ by: 1 }),
        })
          .key('more')
          .attr('aria-label', 'One more')
          .children(Icon(h, { icon: Plus, size: 16 })),
      );

    const addToBag = Button(h, {
      variant: 'default',
      className: css(web.addBagBtn),
      onPress: Message.AddedToBag(),
    })
      .key('add')
      .children(
        flashing
          ? h.span.key('added').children(Icon(h, { icon: Check, size: 16 }), ' Added to bag')
          : h.span
              .key('add')
              .children(
                'Add to bag, ',
                RollingNumber(h, { key: 'product-detail-total', text: detailUsd0(total) }),
              ),
      );

    return h.section
      .attr('aria-labelledby', 'product-detail-name')
      .class(css(blockChrome.card, web.card))
      .children(
        h.header.class(css(web.header)).children(
          h.nav.attr('aria-label', 'Breadcrumb').children(
            h.ol.class(css(web.breadcrumbList)).children(
              h.li.key('shop').children('Clinic shop'),
              h.li
                .key('c1')
                .attr('aria-hidden', 'true')
                .children(Icon(h, { icon: ChevronRight, size: 14 })),
              h.li.key('seating').children('Seating'),
              h.li
                .key('c2')
                .attr('aria-hidden', 'true')
                .children(Icon(h, { icon: ChevronRight, size: 14 })),
              h.li
                .key('here')
                .attr('aria-current', 'page')
                .class(css(web.breadcrumbHere, blockChromeWeb.truncate))
                .children(DETAIL_TITLE),
            ),
          ),
          Button(h, { variant: 'ghost', size: 'sm' })
            .attr('aria-label', `Bag, ${detailPlural(model.bag, 'item')}`)
            .children(
              Icon(h, { icon: ShoppingBag, size: 16 }),
              RollingNumber(h, { key: 'product-detail-bag', text: String(model.bag) }),
            ),
        ),
        h.div.class(css(web.mainGrid)).children(
          galleryWeb(h, model),
          h.div.class(css(web.infoCol)).children(
            h.div.children(
              h.div.class(css(web.titleRow)).children(
                h.h2.attr('id', 'product-detail-name').class(css(web.title)).children(DETAIL_TITLE),
                Button(h, {
                  variant: 'outline',
                  size: 'icon',
                  onPress: Message.ToggledFavourite(),
                })
                  .attr('aria-pressed', model.favourite ? 'true' : 'false')
                  .attr('aria-label', 'Save to favourites')
                  .children(Icon(h, { icon: Heart, size: 16 })),
              ),
              h.div.class(css(web.priceRow)).children(
                h.span.class(css(web.priceText)).children(
                  RollingNumber(h, {
                    key: 'product-detail-price',
                    text: detailUsd0(size.price),
                  }),
                ),
                h.span
                  .class(css(web.ratingWrap))
                  .children(
                    starsWeb(h, { key: 'product-detail-stars', value: DETAIL_RATING }),
                    `${DETAIL_RATING} (${DETAIL_REVIEW_TOTAL})`,
                  ),
              ),
              h.p
                .class(css(web.desc))
                .children(
                  'A low, steady stool for treatment rooms. The seat rises and sinks with one lever, and the castors roll quietly on clinic floors.',
                ),
            ),
            finishPicker,
            sizePicker,
            h.div.class(css(web.cartRow)).children(quantity, addToBag),
            h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.status),
            promisesEl,
            reviewsEl,
            accordionEl,
          ),
        ),
      );
  },
});

export function BlockProductDetail<M>(h: Html.H<M>, options: BlockProductDetailOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
