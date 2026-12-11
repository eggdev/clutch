import { Pressable } from '@effect/ui-native/kit';
import {
  MIN_GAP,
  PRICE_MAX,
  PRICE_MIN,
  SIZE_ORDER,
  TONES,
  TONE_ORDER,
  usd0,
} from '@repo/design-system/ui/block-product-listing-data';
import type { Product, ToneId } from '@repo/design-system/ui/block-product-listing-data';
import { BlockProductListingMessage as Message } from '@repo/design-system/ui/block-product-listing-state';
import type { BlockProductListingModel } from '@repo/design-system/ui/block-product-listing-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { button } from '@repo/design-system/ui/native/button';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { garmentArtNative } from '@repo/design-system/ui/native/internal/block-product-listing-art';
import { slider } from '@repo/design-system/ui/native/slider';
import { switchControl } from '@repo/design-system/ui/native/switch';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { Check, Plus } from 'lucide';

export type ListingMessage = typeof Message.Type;

export function nativeFilterPanel(
  h: ThemedH<ListingMessage>,
  theme: NativePalette,
  model: BlockProductListingModel,
  dirty: boolean,
) {
  const sp = nativeMetrics.spacing;
  return h.view
    .style({
      flexDirection: 'column',
      gap: sp * 5,
      padding: sp * 5,
      borderBottomWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.view
          .style({ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children('Price'),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontVariant: ['tabular-nums'],
                color: theme.fgMuted,
              })
              .children(`${usd0(model.lo)} to ${usd0(model.hi)}`),
          ),
        slider(h, {
          key: 'price',
          value: [model.lo, model.hi],
          min: PRICE_MIN,
          max: PRICE_MAX,
          step: 1,
          minStepsBetweenThumbs: MIN_GAP,
          thumbs: 2,
          onValueChange: ([lo = PRICE_MIN, hi = PRICE_MAX]) => Message.ChangedPrice({ lo, hi }),
        }),
      ),
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Colour'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          TONE_ORDER.map((id: ToneId) => {
            const on = model.tones.includes(id);
            return Pressable(h, { onPress: Message.ToggledTone({ tone: id }) })
              .key(`tone-${id}`)
              .prop('accessible', true)
              .prop('accessibilityRole', 'checkbox')
              .prop('accessibilityLabel', TONES[id].name)
              .prop('accessibilityState', { checked: on })
              .style({
                padding: 2,
                borderRadius: nativeMetrics.radiusPill,
                borderWidth: on ? 2 : 1,
                borderStyle: 'solid',
                borderColor: on ? theme.fg : theme.line,
              })
              .children(
                h.view.style({
                  width: sp * 7,
                  height: sp * 7,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(TONES[id].css),
                }),
              );
          }),
        ),
      ),
      h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
        h.text
          .style({
            fontFamily: nativeMetrics.fontFamily,
            fontSize: nativeMetrics.textLabel,
            fontWeight: '500',
            color: theme.fg,
          })
          .children('Size'),
        h.view.style({ flexDirection: 'row', flexWrap: 'wrap', gap: sp * 2 }).children(
          SIZE_ORDER.map((size) =>
            button(h, {
              variant: model.sizes.includes(size) ? 'primary' : 'outline',
              size: 'sm',
              onPress: Message.ToggledSize({ size }),
            })
              .key(`size-${size}`)
              .prop('accessibilityLabel', `Size ${size}`)
              .children(size),
          ),
        ),
      ),
      h.view
        .style({ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' })
        .children(
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textLabel,
              fontWeight: '500',
              color: theme.fg,
            })
            .children('In stock only'),
          switchControl(h, {
            key: 'product-listing-stock',
            label: 'In stock only',
            checked: model.inStock,
            onCheckedChange: (on) => Message.ToggledStock({ on }),
          }),
        ),
      button(h, {
        variant: 'outline',
        size: 'sm',
        disabled: !dirty,
        onPress: Message.ClearedFilters(),
      })
        .prop('accessibilityLabel', 'Clear filters')
        .children('Clear filters'),
    );
}

export function nativeProductCard(
  h: ThemedH<ListingMessage>,
  theme: NativePalette,
  product: Product,
  model: BlockProductListingModel,
) {
  const sp = nativeMetrics.spacing;
  const active: ToneId =
    product.tones.find((t) => model.tones.includes(t)) ?? product.tones[0] ?? 'sage';
  const flashing = model.flashId === product.id;
  const picking = model.quick === product.id;

  const picker = h.view
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderRadius: sp * 2,
      borderWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
      backgroundColor: theme.surface,
      padding: sp,
    })
    .children(
      product.sizes.map((size) =>
        Pressable(h, { onPress: Message.Added({ id: product.id, size }) })
          .key(`add-${size}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Add size ${size}`)
          .style({
            flex: 1,
            height: sp * 8,
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 6,
          })
          .children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '600',
                color: theme.fg,
              })
              .children(size),
          ),
      ),
    );

  return h.view
    .key(product.id)
    .style({ flexDirection: 'column', gap: sp * 2.5 })
    .children(
      h.view
        .style({
          position: 'relative',
          overflow: 'hidden',
          borderRadius: sp * 3,
          borderWidth: 1,
          borderStyle: 'solid',
          borderColor: theme.line,
          alignItems: 'center',
        })
        .children(
          garmentArtNative(h, { kind: product.kind, tone: TONES[active].css, view: 0 }),
          product.inStock
            ? h.view
                .style({ position: 'absolute', left: sp * 2, right: sp * 2, bottom: sp * 2 })
                .children(
                  picking
                    ? picker
                    : button(h, {
                        variant: 'secondary',
                        size: 'sm',
                        onPress: Message.ToggledQuick({ id: product.id }),
                      })
                        .key('quick')
                        .prop('accessibilityLabel', `Quick add ${product.name}`)
                        .children(
                          icon(h, {
                            icon: flashing ? Check : Plus,
                            size: 16,
                            color: theme.secondaryFg,
                          }),
                          flashing ? `Added size ${model.flashSize}` : 'Quick add',
                        ),
                )
            : h.view
                .style({
                  position: 'absolute',
                  left: sp * 2,
                  top: sp * 2,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: theme.surface,
                  paddingHorizontal: sp * 2,
                  paddingVertical: 2,
                })
                .children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textCaption,
                      fontWeight: '500',
                      color: theme.fgMuted,
                    })
                    .children('Back soon'),
                ),
        ),
      h.view
        .style({ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' })
        .children(
          h.view.style({ flex: 1, flexDirection: 'column' }).children(
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(product.name),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(product.fabric),
          ),
          h.text
            .style({
              fontFamily: nativeMetrics.fontFamily,
              fontSize: nativeMetrics.textLabel,
              fontWeight: '500',
              fontVariant: ['tabular-nums'],
              color: theme.fg,
            })
            .children(usd0(product.price)),
        ),
      h.view.style({ flexDirection: 'row', alignItems: 'center', gap: 6 }).children(
        product.tones.map((t) =>
          h.view.key(`dot-${t}`).style({
            width: sp * 3,
            height: sp * 3,
            borderRadius: nativeMetrics.radiusPill,
            borderWidth: 1,
            borderStyle: 'solid',
            borderColor: t === active ? theme.fg : theme.line,
            backgroundColor: nativeColor(TONES[t].css),
          }),
        ),
      ),
    );
}
