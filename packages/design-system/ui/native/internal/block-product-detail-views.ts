import { Pressable } from '@effect/ui-native/kit';
import {
  DETAIL_ACCORDION_ITEMS,
  DETAIL_FINISHES,
  DETAIL_RATING,
  DETAIL_REVIEWS,
  DETAIL_REVIEW_TOTAL,
  DETAIL_SIZES,
  STOOL_VIEWS,
  detailFinishOf,
  detailPlural,
  detailSizeOf,
  detailUsd0,
} from '@repo/design-system/ui/block-product-detail-data';
import { BlockProductDetailMessage as Message } from '@repo/design-system/ui/block-product-detail-state';
import type { BlockProductDetailModel } from '@repo/design-system/ui/block-product-detail-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { accordion } from '@repo/design-system/ui/native/accordion';
import { icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  starsNative,
  stoolArtNative,
} from '@repo/design-system/ui/native/internal/block-product-detail-art';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { CircleCheck, RefreshCw, Truck } from 'lucide';

export type DetailMessage = typeof Message.Type;

export function nativeGallery(
  h: ThemedH<DetailMessage>,
  theme: NativePalette,
  model: BlockProductDetailModel,
) {
  const sp = nativeMetrics.spacing;
  const finish = detailFinishOf(model.finish);

  return h.view.style({ flexDirection: 'column', gap: sp * 3 }).children(
    h.view
      .style({
        position: 'relative',
        overflow: 'hidden',
        borderRadius: sp * 4,
        borderWidth: 1,
        borderStyle: 'solid',
        borderColor: theme.line,
        alignItems: 'center',
      })
      .children(
        stoolArtNative(h, { view: model.slide, tone: finish.css }),
        h.view
          .style({
            position: 'absolute',
            right: sp * 3,
            bottom: sp * 3,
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
                fontVariant: ['tabular-nums'],
                color: theme.fg,
              })
              .children(`${model.slide + 1} of ${STOOL_VIEWS.length}`),
          ),
      ),
    h.view.style({ flexDirection: 'row', gap: sp * 2 }).children(
      STOOL_VIEWS.map((label, index) => {
        const current = index === model.slide;
        return Pressable(h, { onPress: Message.MovedTo({ index }) })
          .key(`thumb-${index}`)
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', label)
          .prop('accessibilityState', { selected: current })
          .style({
            flex: 1,
            overflow: 'hidden',
            borderRadius: sp * 2,
            borderWidth: current ? 2 : 1,
            borderStyle: 'solid',
            borderColor: current ? theme.fg : theme.line,
            alignItems: 'center',
            opacity: current ? 1 : 0.75,
          })
          .children(stoolArtNative(h, { view: index, tone: finish.css, width: 64, height: 80 }));
      }),
    ),
  );
}

export function nativePickers(
  h: ThemedH<DetailMessage>,
  theme: NativePalette,
  model: BlockProductDetailModel,
) {
  const sp = nativeMetrics.spacing;
  const finish = detailFinishOf(model.finish);
  const size = detailSizeOf(model.size);

  const finishPicker = h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
    h.text
      .style({
        fontFamily: nativeMetrics.fontFamily,
        fontSize: nativeMetrics.textLabel,
        fontWeight: '500',
        color: theme.fg,
      })
      .children(`Finish ${finish.name}`),
    h.view
      .prop('accessibilityRole', 'radiogroup')
      .prop('accessibilityLabel', 'Finish')
      .style({ flexDirection: 'row', gap: sp * 3 })
      .children(
        DETAIL_FINISHES.map((f) => {
          const on = model.finish === f.id;
          return Pressable(h, { onPress: Message.PickedFinish({ finish: f.id }) })
            .key(f.id)
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop('accessibilityLabel', f.name)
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
                backgroundColor: nativeColor(f.css),
              }),
            );
        }),
      ),
  );

  const sizePicker = h.view.style({ flexDirection: 'column', gap: sp * 2 }).children(
    h.text
      .style({
        fontFamily: nativeMetrics.fontFamily,
        fontSize: nativeMetrics.textLabel,
        fontWeight: '500',
        color: theme.fg,
      })
      .children(`Size ${size.span}`),
    h.view
      .prop('accessibilityRole', 'radiogroup')
      .prop('accessibilityLabel', 'Size')
      .style({ flexDirection: 'row', gap: sp * 3 })
      .children(
        DETAIL_SIZES.map((s) => {
          const on = model.size === s.id;
          return Pressable(h, { onPress: Message.PickedSize({ size: s.id }) })
            .key(s.id)
            .prop('accessible', true)
            .prop('accessibilityRole', 'radio')
            .prop('accessibilityLabel', `${s.name}, ${s.span}, ${detailUsd0(s.price)}`)
            .prop('accessibilityState', { checked: on })
            .style({
              flex: 1,
              flexDirection: 'column',
              borderRadius: sp * 3,
              borderWidth: on ? 2 : 1,
              borderStyle: 'solid',
              borderColor: on ? theme.fg : theme.line,
              paddingHorizontal: sp * 3,
              paddingVertical: 10,
            })
            .children(
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textLabel,
                  fontWeight: '500',
                  color: theme.fg,
                })
                .children(s.name),
              h.text
                .style({
                  fontFamily: nativeMetrics.fontFamily,
                  fontSize: nativeMetrics.textCaption,
                  fontVariant: ['tabular-nums'],
                  color: theme.fgMuted,
                })
                .children(detailUsd0(s.price)),
            );
        }),
      ),
  );

  return { finishPicker, sizePicker };
}

export function nativePromisesAndReviews<M>(h: ThemedH<M>, theme: NativePalette) {
  const sp = nativeMetrics.spacing;
  const promises = [
    { icon: Truck, strong: 'Free delivery', rest: 'Arrives Nov 16 to 18' },
    { icon: RefreshCw, strong: '30 day returns', rest: 'We collect it for free' },
    { icon: CircleCheck, strong: 'Five year warranty', rest: 'Covers the lift and base' },
  ] as const;

  const promisesEl = h.view
    .style({
      flexDirection: 'column',
      gap: sp * 2,
      paddingVertical: sp * 4,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderStyle: 'solid',
      borderColor: theme.line,
    })
    .children(
      promises.map((p) =>
        h.view
          .key(p.strong)
          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
          .children(
            icon(h, { icon: p.icon, size: 16, color: theme.fgMuted }),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                fontWeight: '500',
                color: theme.fg,
              })
              .children(p.strong),
            h.text
              .style({
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textLabel,
                color: theme.fgMuted,
              })
              .children(p.rest),
          ),
      ),
    );

  const maxCount = DETAIL_REVIEWS[0]?.count ?? 1;
  const reviewsEl = h.view.style({ flexDirection: 'column', gap: sp * 4 }).children(
    h.view.style({ flexDirection: 'column', gap: sp }).children(
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: 32,
          fontWeight: '600',
          color: theme.fg,
        })
        .children(String(DETAIL_RATING)),
      starsNative(h, { key: 'product-detail-summary-stars', value: DETAIL_RATING }),
      h.text
        .style({
          fontFamily: nativeMetrics.fontFamily,
          fontSize: nativeMetrics.textCaption,
          color: theme.fgMuted,
        })
        .children(`${DETAIL_REVIEW_TOTAL} reviews`),
    ),
    h.view.style({ flexDirection: 'column', gap: sp }).children(
      DETAIL_REVIEWS.map((r) =>
        h.view
          .key(`stars-${r.stars}`)
          .style({ flexDirection: 'row', alignItems: 'center', gap: sp * 2 })
          .children(
            h.text
              .style({
                width: 48,
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                color: theme.fgMuted,
              })
              .children(detailPlural(r.stars, 'star')),
            h.view
              .style({
                flex: 1,
                height: sp * 2,
                overflow: 'hidden',
                borderRadius: nativeMetrics.radiusPill,
                backgroundColor: theme.line,
              })
              .children(
                h.view.style({
                  width: `${Math.round((r.count / maxCount) * 100)}%`,
                  height: sp * 2,
                  borderRadius: nativeMetrics.radiusPill,
                  backgroundColor: nativeColor(r.color),
                }),
              ),
            h.text
              .style({
                width: 32,
                textAlign: 'right',
                fontFamily: nativeMetrics.fontFamily,
                fontSize: nativeMetrics.textCaption,
                fontVariant: ['tabular-nums'],
                color: theme.fg,
              })
              .children(String(r.count)),
          ),
      ),
    ),
  );

  const accordionEl = accordion(h, {
    key: 'product-detail-details',
    type: 'single',
    collapsible: true,
    defaultValue: 'care',
    view: (a) =>
      a.root().children(
        DETAIL_ACCORDION_ITEMS.map((d) =>
          a.item({
            value: d.value,
            view: (i) =>
              h.view.children(
                i.trigger().children(h.text.children(d.title)),
                i.content().children(
                  h.text
                    .style({
                      fontFamily: nativeMetrics.fontFamily,
                      fontSize: nativeMetrics.textLabel,
                      color: theme.fgMuted,
                    })
                    .children(d.body),
                ),
              ),
          }),
        ),
      ),
  });

  return { promisesEl, reviewsEl, accordionEl };
}
