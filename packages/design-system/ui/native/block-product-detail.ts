import * as Native from '@effect/ui-native/Native';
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
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { starsNative } from '@repo/design-system/ui/native/internal/block-product-detail-art';
import {
  nativeGallery,
  nativePickers,
  nativePromisesAndReviews,
} from '@repo/design-system/ui/native/internal/block-product-detail-views';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, ChevronRight, Heart, Minus, Plus, ShoppingBag } from 'lucide';

const Control = Native.component({ ...blockProductDetailSpec, reads: nativeThemeReads }).make({
  ...blockProductDetailState,
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const sp = nativeMetrics.spacing;
    const size = detailSizeOf(model.size);
    const total = size.price * model.quantity;
    const flashing = model.token !== 0;
    const { finishPicker, sizePicker } = nativePickers(h, theme, model);
    const { promisesEl, reviewsEl, accordionEl } = nativePromisesAndReviews(h, theme);

    const quantity = h.view
      .key('quantity')
      .prop('accessible', true)
      .prop('accessibilityLabel', 'Quantity')
      .style({
        flexDirection: 'row',
        alignItems: 'center',
        gap: sp,
        height: sp * 10,
        borderRadius: nativeMetrics.radiusPill,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        paddingHorizontal: sp,
      })
      .children(
        Button(h, {
          variant: 'ghost',
          size: 'icon-sm',
          disabled: model.quantity <= 1,
          onPress: Message.ChangedQuantity({ by: -1 }),
        })
          .key('less')
          .prop('accessibilityLabel', 'One fewer')
          .children(Icon(h, { icon: Minus, size: 16, color: theme.fg })),
        h.text
          .style({
            width: sp * 6,
            textAlign: 'center',
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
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
          .prop('accessibilityLabel', 'One more')
          .children(Icon(h, { icon: Plus, size: 16, color: theme.fg })),
      );

    const addToBag = h.view.style({ flex: 1 }).children(
      Button(h, {
        variant: 'default',
        onPress: Message.AddedToBag(),
      })
        .key('add')
        .prop('accessibilityLabel', flashing ? 'Added to bag' : `Add to bag, ${detailUsd0(total)}`)
        .children(
          flashing ? Icon(h, { icon: Check, size: 16, color: theme.onAccent }) : undefined,
          flashing ? ' Added to bag' : `Add to bag, ${detailUsd0(total)}`,
        ),
    );

    return h.view
      .prop('accessible', true)
      .prop('accessibilityLabel', DETAIL_TITLE)
      .style(chrome.card.view)
      .children(
        h.view
          .style({
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: sp * 3,
            paddingHorizontal: sp * 5,
            paddingVertical: sp * 3,
            borderBottomWidth: 1,
            borderStyle: 'solid',
            borderColor: theme.line,
          })
          .children(
            h.view.style({ flex: 1, flexDirection: 'row', alignItems: 'center', gap: sp }).children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children('Clinic shop'),
              Icon(h, { icon: ChevronRight, size: 14, color: theme.fgMuted }),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  color: theme.fg,
                })
                .children(DETAIL_TITLE),
            ),
            Button(h, { variant: 'ghost', size: 'sm' })
              .prop('accessibilityLabel', `Bag, ${detailPlural(model.bag, 'item')}`)
              .children(
                Icon(h, { icon: ShoppingBag, size: 16, color: theme.fg }),
                RollingNumber(h, { key: 'product-detail-bag', text: String(model.bag) }),
              ),
          ),
        h.view.style({ flexDirection: 'column', gap: sp * 6, padding: sp * 5 }).children(
          nativeGallery(h, theme, model),
          h.view.style({ flexDirection: 'column', gap: sp * 5 }).children(
            h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
              h.view
                .style({
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  justifyContent: 'space-between',
                  gap: sp * 3,
                })
                .children(
                  h.text
                    .style({
                      flex: 1,
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textTitle,
                      fontWeight: '600',
                      color: theme.fg,
                    })
                    .children(DETAIL_TITLE),
                  Button(h, {
                    variant: 'outline',
                    size: 'icon',
                    onPress: Message.ToggledFavourite(),
                  })
                    .prop('accessibilityLabel', 'Save to favourites')
                    .children(
                      Icon(h, {
                        icon: Heart,
                        size: 16,
                        color: model.favourite ? theme.accent : theme.fg,
                      }),
                    ),
                ),
              h.view.style({ flexDirection: 'row', alignItems: 'center', gap: sp * 3 }).children(
                h.text
                  .style({
                    fontFamily: nativeMetrics.fontFamily,
                    fontSize: nativeMetrics.textTitle,
                    fontWeight: '500',
                    color: theme.fg,
                  })
                  .children(
                    RollingNumber(h, {
                      key: 'product-detail-price',
                      text: detailUsd0(size.price),
                    }),
                  ),
                h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
                  starsNative(h, { key: 'product-detail-stars', value: DETAIL_RATING }),
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textLabel,
                      color: theme.fgMuted,
                    })
                    .children(`${DETAIL_RATING} (${DETAIL_REVIEW_TOTAL})`),
                ),
              ),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  color: theme.fgMuted,
                })
                .children(
                  'A low, steady stool for treatment rooms. The seat rises and sinks with one lever, and the castors roll quietly on clinic floors.',
                ),
            ),
            finishPicker,
            sizePicker,
            h.view
              .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
              .children(quantity, addToBag),
            promisesEl,
            reviewsEl,
            accordionEl,
          ),
        ),
      );
  },
});

export function BlockProductDetail<M>(h: ThemedH<M>, options: BlockProductDetailOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
