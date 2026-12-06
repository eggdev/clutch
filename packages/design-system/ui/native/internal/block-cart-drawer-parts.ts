import {
  FREE_DELIVERY_FROM,
  GREEN_COLOR,
  GREEN_SOFT,
  MAX_QTY,
  ORDER_ID,
  PROMOS,
  kitShapes,
  supplyOf,
  usd,
} from '@repo/design-system/ui/block-cart-drawer-data';
import type { CartLine, KitKind } from '@repo/design-system/ui/block-cart-drawer-data';
import type { BlockCartDrawerModel } from '@repo/design-system/ui/block-cart-drawer-state';
import {
  BlockCartDrawerMessage as Message,
  blockCartDrawerView,
} from '@repo/design-system/ui/block-cart-drawer-state';
import type { NativePalette } from '@repo/design-system/ui/native-tokens';
import { Button } from '@repo/design-system/ui/native/button';
import { Icon } from '@repo/design-system/ui/native/icon';
import { Input } from '@repo/design-system/ui/native/input';
import { IconButton, TextButton } from '@repo/design-system/ui/native/internal/agent-kit';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import { chartPath, chartSurface } from '@repo/design-system/ui/native/internal/chart-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import {
  blockCartDrawer,
  blockCartDrawerNative,
} from '@repo/design-system/ui/native/styles/block-cart-drawer';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { formatHex8, parse } from 'culori';
import { CircleCheck, Minus, Plus, Tag, Trash2, Truck, X } from 'lucide';

type H = ThemedH<typeof Message.Type>;

const ROUND_CAP = 1;
const tabular = { fontVariant: ['tabular-nums'] } as const;

/** The block's styles with the phone's overrides laid over them. */
export const cartStyles = (theme: NativePalette) => {
  const own = blockCartDrawer(theme);
  const over = blockCartDrawerNative(theme);
  return {
    ...own,
    productCard: {
      ...own.productCard,
      view: { ...own.productCard.view, ...over.productCard.view },
    },
    cartScroll: { ...own.cartScroll, view: { ...own.cartScroll.view, ...over.cartScroll.view } },
    cartFoot: { ...own.cartFoot, view: { ...own.cartFoot.view, ...over.cartFoot.view } },
    trigger: over.trigger,
  };
};

/** A fill with a share of full strength over what is behind it. */
const fillOf = (css: string, opacity = 1): string => {
  const parsed = parse(css);
  return parsed === undefined
    ? css
    : formatHex8({ ...parsed, alpha: (parsed.alpha ?? 1) * opacity });
};

export function kitArtNative<M>(h: ThemedH<M>, kind: KitKind, width: number, height: number) {
  const { theme } = h.reads;
  const shapes = kitShapes(kind, theme.surface, theme.line);
  return chartSurface
    .prop('vbWidth', 120)
    .prop('vbHeight', 90)
    .prop('bbWidth', width)
    .prop('bbHeight', height)
    .style({ width, height })
    .children(
      shapes.map((shape, i) => {
        let node = chartPath
          .key(`${kind}-${i}`)
          .prop('d', shape.d)
          .prop('fill', shape.fill === undefined ? 'none' : fillOf(shape.fill, shape.fillOpacity));
        if (shape.stroke !== undefined) {
          node = node.prop('stroke', nativeColor(shape.stroke));
        }
        if (shape.round === true) {
          node = node.prop('strokeLinecap', ROUND_CAP);
        }
        if (shape.strokeWidth !== undefined) {
          node = node.prop('strokeWidth', shape.strokeWidth);
        }
        return node;
      }),
    );
}

const receipt = (h: H) => {
  const st = cartStyles(h.reads.theme);
  return h.view
    .prop('role', 'status')
    .style(st.receipt.view)
    .children(
      Icon(h, { icon: CircleCheck, size: 40, color: nativeColor(GREEN_COLOR) }),
      h.text.style(st.receiptTitle.text).children(`Order ${ORDER_ID} placed`),
      h.text
        .style(st.receiptSub.text)
        .children('It ships tomorrow to Harbour Street Clinic. A receipt is on its way.'),
      Button(h, { variant: 'outline', label: 'Keep shopping', onPress: Message.KeptShopping() }),
    );
};

const lineItem = (h: H, line: CartLine, index: number) => {
  const { theme } = h.reads;
  const st = cartStyles(theme);
  const s = supplyOf(line.id);
  if (s === undefined) {
    return null;
  }
  const less = s.name.toLowerCase();
  return h.view
    .key(line.id)
    .style({ ...st.lineRow.view, ...(index === 0 && st.lineRowFirst.view) })
    .children(
      h.view
        .prop('accessibilityElementsHidden', true)
        .style(st.lineThumb.view)
        .children(kitArtNative(h, s.kind, 48, 40)),
      h.view.style({ ...st.lineBody.view, flexShrink: 1 }).children(
        h.view
          .style(st.lineHead.view)
          .children(
            h.text.style({ ...st.lineName.view, ...st.lineName.text }).children(s.name),
            h.text
              .style({ ...st.linePrice.text, ...tabular })
              .children(
                RollingNumber(h, { key: `line-${s.id}-price`, text: usd(s.price * line.qty) }),
              ),
          ),
        h.view.style({ ...st.lineControls.view, flexWrap: 'wrap' }).children(
          h.view.style(st.qtyGroup.view).children(
            IconButton(h, {
              label: `Remove one from quantity of ${less}`,
              variant: 'ghost',
              px: 8,
              disabled: line.qty <= 1,
              onPress: Message.ChangedQuantity({ id: s.id, qty: line.qty - 1 }),
            })
              .key('less')
              .children(Icon(h, { icon: Minus, size: 16, color: theme.fg })),
            h.text
              .prop('accessibilityLabel', `Quantity of ${s.name}, ${line.qty}`)
              .style({ ...st.qtyVal.text, ...st.qtyVal.view, ...tabular })
              .children(RollingNumber(h, { key: `line-${s.id}-qty`, text: String(line.qty) })),
            IconButton(h, {
              label: `Add one to quantity of ${less}`,
              variant: 'ghost',
              px: 8,
              disabled: line.qty >= MAX_QTY,
              onPress: Message.ChangedQuantity({ id: s.id, qty: line.qty + 1 }),
            })
              .key('more')
              .children(Icon(h, { icon: Plus, size: 16, color: theme.fg })),
          ),
          TextButton(h, {
            label: `Remove ${s.name}`,
            text: 'Remove',
            variant: 'ghost',
            icon: Trash2,
            onPress: Message.RemovedItem({ id: s.id }),
          }),
        ),
      ),
    );
};

const promo = (h: H, model: BlockCartDrawerModel) => {
  const { theme } = h.reads;
  const st = cartStyles(theme);
  const green = nativeColor(GREEN_COLOR);
  if (model.code !== '') {
    return h.view.style(st.promoChipWrap.view).children(
      h.view.style({ ...st.promoChip.view, backgroundColor: nativeColor(GREEN_SOFT) }).children(
        Icon(h, { icon: Tag, size: 14, color: green }),
        h.text.style({ ...st.promoChip.text, color: green }).children(model.code),
        IconButton(h, {
          label: `Remove code ${model.code}`,
          variant: 'ghost',
          px: 6,
          onPress: Message.RemovedCode(),
        }).children(Icon(h, { icon: X, size: 12, color: green })),
      ),
    );
  }
  return h.view.style(st.promoForm.view).children(
    h.view.style(st.promoRow.view).children(
      h.view.style({ flexGrow: 1, flexShrink: 1, minWidth: 0 }).children(
        Input(h, {})
          .prop('value', model.draft)
          .prop('placeholder', 'Promo code')
          .prop('accessibilityLabel', 'Promo code')
          .on('input', ({ value }) => Message.EditedCode({ value })),
      ),
      Button(h, { variant: 'outline', label: 'Apply', onPress: Message.AppliedCode() }),
    ),
    h.text
      .prop('accessibilityLiveRegion', 'polite')
      .style(model.error === '' ? st.promoNote.text : st.promoError.text)
      .children(model.error === '' ? 'Try FERN10.' : model.error),
  );
};

const totals = (h: H, model: BlockCartDrawerModel) => {
  const st = cartStyles(h.reads.theme);
  const view = blockCartDrawerView(model);
  const green = nativeColor(GREEN_COLOR);
  const row = (label: string, value: string, key: string, tint?: string) =>
    h.view
      .key(key)
      .style(st.totalLine.view)
      .children(
        h.text.style(st.totalTerm.text).children(label),
        h.text
          .style({
            ...st.totalDesc.text,
            ...tabular,
            ...(tint === undefined ? {} : { color: tint }),
          })
          .children(RollingNumber(h, { key: `row-${key}`, text: value })),
      );
  return h.view.style(st.totalsList.view).children(
    row('Subtotal', usd(view.totals.subtotal), 'subtotal'),
    view.totals.discount > 0
      ? row(
          PROMOS[model.code]?.label ?? 'Discount',
          `-${usd(view.totals.discount)}`,
          'discount',
          green,
        )
      : null,
    row('Delivery', view.totals.delivery === 0 ? 'Free' : usd(view.totals.delivery), 'delivery'),
    h.view
      .key('total')
      .style(st.totalLineFinal.view)
      .children(
        h.text.style(st.totalTermBold.text).children('Total'),
        h.text
          .style({ ...st.totalAmount.text, ...tabular })
          .children(RollingNumber(h, { key: 'row-total', text: usd(view.totals.total) })),
      ),
  );
};

const delivery = (h: H, model: BlockCartDrawerModel) => {
  const st = cartStyles(h.reads.theme);
  const { totals: sums, toFree, free } = blockCartDrawerView(model);
  const green = nativeColor(GREEN_COLOR);
  const progress = Math.min(1, sums.subtotal / FREE_DELIVERY_FROM);
  return h.view.style(st.deliveryBox.view).children(
    h.view.style(st.deliveryText.view).children(
      Icon(h, { icon: Truck, size: 16, color: green }),
      h.text
        .prop('accessibilityLiveRegion', 'polite')
        .style(st.deliveryText.text)
        .children(
          free ? 'Delivery is free on this order.' : `Add ${usd(toFree)} more for free delivery.`,
        ),
    ),
    h.view
      .prop('accessible', true)
      .prop('accessibilityRole', 'progressbar')
      .prop('accessibilityLabel', 'Progress toward free delivery')
      .prop('accessibilityValue', {
        min: 0,
        max: FREE_DELIVERY_FROM,
        now: Math.min(sums.subtotal, FREE_DELIVERY_FROM),
      })
      .style(st.progressTrack.view)
      .children(
        h.view.style({
          ...st.progressFill.view,
          width: `${Math.round(progress * 100)}%`,
          backgroundColor: green,
        }),
      ),
  );
};

export function cartDrawerBody(h: H, model: BlockCartDrawerModel) {
  if (model.placed) {
    return receipt(h);
  }
  const st = cartStyles(h.reads.theme);
  return h.view.style(st.cartWrap.view).children(
    h.view
      .style(st.cartScroll.view)
      .children(
        delivery(h, model),
        model.lines.length === 0
          ? h.text.style(st.emptyText.text).children('The cart is empty.')
          : h.view.style(st.linesList.view).children(model.lines.map((l, i) => lineItem(h, l, i))),
      ),
    h.view.style(st.cartFoot.view).children(
      promo(h, model),
      totals(h, model),
      Button(h, {
        label: 'Check out',
        disabled: model.lines.length === 0,
        onPress: Message.CheckedOut(),
      }),
      h.text.style(st.cardNote.text).children('Pays with Visa ending 4242 on file.'),
    ),
  );
}
