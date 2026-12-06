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
import { blockCartDrawer as styles } from '@repo/design-system/ui/styles/block-cart-drawer';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { Input } from '@repo/design-system/ui/web/input';
import { css } from '@repo/design-system/ui/web/internal/agent-kit';
import { cartButton } from '@repo/design-system/ui/web/internal/block-cart-drawer-buttons';
import { blockCartDrawerWeb as web } from '@repo/design-system/ui/web/internal/block-cart-drawer.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import type { Html } from 'effect/ui/html';
import { CircleCheck, Minus, Plus, Tag, Trash2, Truck, X } from 'lucide';

export function kitArtSvg<M>(h: Html.H<M>, kind: KitKind, cls: string | undefined) {
  const shapes = kitShapes(
    kind,
    'var(--surface)',
    'color-mix(in oklch, var(--fg-muted) 30%, transparent)',
  );
  return h.svg
    .attr('aria-hidden', 'true')
    .attr('viewBox', '0 0 120 90')
    .class(cls)
    .children(
      shapes.map((shape, i) =>
        h.path
          .key(`${kind}-${i}`)
          .attr('d', shape.d)
          .attr('fill', shape.fill)
          .attr('stroke', shape.stroke)
          .attr(
            'stroke-width',
            shape.strokeWidth === undefined ? undefined : String(shape.strokeWidth),
          )
          .attr('stroke-linecap', shape.round === true ? 'round' : undefined)
          .attr(
            'fill-opacity',
            shape.fillOpacity === undefined ? undefined : String(shape.fillOpacity),
          )
          .attr('transform', shape.transform),
      ),
    );
}

export function cartDrawerBody(h: Html.H<typeof Message.Type>, model: BlockCartDrawerModel) {
  const { totals, toFree, free } = blockCartDrawerView(model);
  if (model.placed) {
    return h.div
      .key('receipt')
      .attr('role', 'status')
      .class(css(styles.receipt))
      .children(
        Icon(h, { icon: CircleCheck, size: 40, color: GREEN_COLOR }),
        h.p.class(css(styles.receiptTitle)).children(`Order ${ORDER_ID} placed`),
        h.p
          .class(css(styles.receiptSub))
          .children('It ships tomorrow to Harbour Street Clinic. A receipt is on its way.'),
        Button(h, { variant: 'outline' })
          .style(cartButton.keep)
          .attr('type', 'button')
          .on('click', Message.KeptShopping())
          .children('Keep shopping'),
      );
  }

  const lineItem = (line: CartLine, index: number) => {
    const s = supplyOf(line.id);
    if (s === undefined) {
      return null;
    }
    return h.li
      .key(line.id)
      .class(css(styles.lineRow, index === 0 && styles.lineRowFirst))
      .children(
        h.span.class(css(styles.lineThumb)).children(kitArtSvg(h, s.kind, css(web.artThumbSvg))),
        h.div.class(css(styles.lineBody)).children(
          h.div.class(css(styles.lineHead)).children(
            h.span.class(css(styles.lineName)).children(s.name),
            RollingNumber(h, {
              key: `line-${s.id}-price`,
              text: usd(s.price * line.qty),
              className: css(styles.linePrice),
            }),
          ),
          h.div.class(css(styles.lineControls)).children(
            h.div.class(css(styles.qtyGroup)).children(
              Button(h, { variant: 'ghost', size: 'icon-sm' })
                .style(cartButton.qty)
                .key('less')
                .attr('type', 'button')
                .attr('aria-label', `Remove one from quantity of ${s.name.toLowerCase()}`)
                .disabled(line.qty <= 1)
                .on('click', Message.ChangedQuantity({ id: s.id, qty: line.qty - 1 }))
                .children(Icon(h, { icon: Minus, size: 16 })),
              h.div
                .key('qty')
                .attr('role', 'spinbutton')
                .attr('tabindex', '0')
                .attr('aria-label', `Quantity of ${s.name}`)
                .attr('aria-valuenow', String(line.qty))
                .attr('aria-valuemin', '1')
                .attr('aria-valuemax', String(MAX_QTY))
                .class(css(styles.qtyVal, web.qtyVal))
                .on('keydown', ({ key }) => {
                  let msg: typeof Message.Type | undefined;
                  if (key === 'ArrowUp' || key === 'ArrowRight') {
                    msg = Message.ChangedQuantity({ id: s.id, qty: line.qty + 1 });
                  } else if (key === 'ArrowDown' || key === 'ArrowLeft') {
                    msg = Message.ChangedQuantity({ id: s.id, qty: line.qty - 1 });
                  } else if (key === 'Home') {
                    msg = Message.ChangedQuantity({ id: s.id, qty: 1 });
                  } else if (key === 'End') {
                    msg = Message.ChangedQuantity({ id: s.id, qty: MAX_QTY });
                  }
                  return msg;
                })
                .children(RollingNumber(h, { key: `line-${s.id}-qty`, text: String(line.qty) })),
              Button(h, { variant: 'ghost', size: 'icon-sm' })
                .style(cartButton.qty)
                .key('more')
                .attr('type', 'button')
                .attr('aria-label', `Add one to quantity of ${s.name.toLowerCase()}`)
                .disabled(line.qty >= MAX_QTY)
                .on('click', Message.ChangedQuantity({ id: s.id, qty: line.qty + 1 }))
                .children(Icon(h, { icon: Plus, size: 16 })),
            ),
            Button(h, { variant: 'ghost', size: 'sm' })
              .style(cartButton.add)
              .attr('type', 'button')
              .attr('aria-label', `Remove ${s.name}`)
              .on('click', Message.RemovedItem({ id: s.id }))
              .children(Icon(h, { icon: Trash2, size: 16 }), 'Remove'),
          ),
        ),
      );
  };

  const promoNoteId = h.id('cart-drawer-promo-note');
  const promoCode =
    model.code === ''
      ? h.form
          .key('promo')
          .attr('aria-label', 'Apply promo code')
          .class(css(styles.promoForm))
          .on('submit', Message.AppliedCode(), { preventDefault: true })
          .children(
            h.div.class(css(styles.promoRow)).children(
              Input(h, { className: css(web.promoInput) })
                .style(cartButton.input)
                .attr('type', 'text')
                .attr('placeholder', 'Promo code')
                .attr('aria-label', 'Promo code')
                .attr('autocomplete', 'off')
                .attr('aria-invalid', model.error === '' ? 'false' : 'true')
                .attr('aria-describedby', promoNoteId)
                .value(model.draft)
                .on('input', ({ value }) => Message.EditedCode({ value })),
              Button(h, { variant: 'outline' })
                .style(cartButton.apply)
                .attr('type', 'submit')
                .children('Apply'),
            ),
            h.p
              .attr('id', promoNoteId)
              .attr('aria-live', 'polite')
              .class(css(model.error === '' ? styles.promoNote : styles.promoError))
              .children(model.error === '' ? 'Try FERN10.' : model.error),
          )
      : h.div
          .key('chip')
          .class(css(styles.promoChipWrap))
          .children(
            h.span
              .class(css(styles.promoChip))
              .style({ backgroundColor: GREEN_SOFT, color: GREEN_COLOR })
              .children(
                Icon(h, { icon: Tag, size: 14 }),
                model.code,
                h.button
                  .attr('type', 'button')
                  .attr('aria-label', `Remove code ${model.code}`)
                  .class(css(web.promoChipRemove))
                  .on('click', Message.RemovedCode())
                  .children(Icon(h, { icon: X, size: 12 })),
              ),
          );

  const row = (label: string, value: string, key: string, green = false) =>
    h.div
      .key(key)
      .class(css(styles.totalLine))
      .children(
        h.dt.class(css(styles.totalTerm)).children(label),
        h.dd
          .class(css(styles.totalDesc))
          .style(green ? { color: GREEN_COLOR } : {})
          .children(RollingNumber(h, { key: `row-${key}`, text: value })),
      );

  return h.div
    .key('cart')
    .class(css(styles.cartWrap))
    .children(
      h.div.class(css(styles.cartScroll, web.cartScroll)).children(
        h.div.class(css(styles.deliveryBox)).children(
          h.p
            .class(css(styles.deliveryText))
            .children(
              Icon(h, { icon: Truck, size: 16, color: GREEN_COLOR }),
              free
                ? 'Delivery is free on this order.'
                : `Add ${usd(toFree)} more for free delivery.`,
            ),
          h.span
            .attr('role', 'progressbar')
            .attr('aria-label', 'Progress toward free delivery')
            .attr('aria-valuemin', '0')
            .attr('aria-valuemax', String(FREE_DELIVERY_FROM))
            .attr('aria-valuenow', String(Math.min(totals.subtotal, FREE_DELIVERY_FROM)))
            .class(css(styles.progressTrack))
            .children(
              h.span.class(css(styles.progressFill, web.progressFill)).style({
                backgroundColor: GREEN_COLOR,
                transform: `scaleX(${Math.min(1, totals.subtotal / FREE_DELIVERY_FROM)})`,
              }),
            ),
        ),
        model.lines.length === 0
          ? h.p.class(css(styles.emptyText)).children('The cart is empty.')
          : h.ul
              .attr('aria-label', 'Products in the cart')
              .class(css(styles.linesList, web.linesList))
              .children(model.lines.map(lineItem)),
      ),
      h.div.class(css(styles.cartFoot)).children(
        promoCode,
        h.dl.class(css(styles.totalsList, web.totalsList)).children(
          row('Subtotal', usd(totals.subtotal), 'subtotal'),
          totals.discount > 0
            ? row(
                PROMOS[model.code]?.label ?? 'Discount',
                `-${usd(totals.discount)}`,
                'discount',
                true,
              )
            : null,
          row('Delivery', totals.delivery === 0 ? 'Free' : usd(totals.delivery), 'delivery'),
          h.div
            .key('total')
            .class(css(styles.totalLineFinal))
            .children(
              h.dt.class(css(styles.totalTermBold)).children('Total'),
              h.dd.class(css(styles.totalDesc)).children(
                RollingNumber(h, {
                  key: 'row-total',
                  text: usd(totals.total),
                  className: css(styles.totalAmount),
                }),
              ),
            ),
        ),
        Button(h, { className: css(model.lines.length === 0 && web.checkoutDisabled) })
          .style(cartButton.checkout)
          .attr('type', 'button')
          .attr('aria-disabled', model.lines.length === 0 ? 'true' : 'false')
          .on('click', Message.CheckedOut())
          .children('Check out'),
        h.p.class(css(styles.cardNote)).children('Pays with Visa ending 4242 on file.'),
      ),
    );
}
