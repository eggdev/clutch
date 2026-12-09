import { Pressable } from '@effect/ui-native/kit';
import type { MarketFormats } from '@repo/design-system/ui/block-market-terminal-format';
import type {
  MarketInstrument,
  MarketOrder,
} from '@repo/design-system/ui/block-market-terminal-options';
import { BlockMarketTerminalMessage as Message } from '@repo/design-system/ui/block-market-terminal-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Input } from '@repo/design-system/ui/native/input';
import { marketSparklineSvg } from '@repo/design-system/ui/native/internal/block-market-terminal-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import type { ThemedH } from '@repo/design-system/ui/native/theme';

type H = ThemedH<typeof Message.Type>;

const capWord = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function nativePillPicker(
  h: H,
  label: string,
  options: ReadonlyArray<{ readonly value: string; readonly label: string }>,
  current: string,
  onSelect: (value: string) => typeof Message.Type,
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  return h.view
    .prop('accessible', true)
    .prop('accessibilityRole', 'radiogroup')
    .prop('accessibilityLabel', label)
    .style({ ...chrome.picker.view, flexWrap: 'wrap', gap: 4 })
    .children(
      options.map((opt) => {
        const active = opt.value === current;
        return Pressable(h, {
          onPress: onSelect(opt.value),
          props: { pressedStyle: { opacity: 0.85 } },
        })
          .key(opt.value)
          .prop('accessible', true)
          .prop('accessibilityRole', 'radio')
          .prop('accessibilityLabel', opt.label)
          .prop('accessibilityState', { checked: active })
          .style({
            ...chrome.pickerItem.view,
            paddingHorizontal: 10,
            paddingVertical: 6,
            backgroundColor: active ? theme.press : 'transparent',
          })
          .children(
            h.text
              .style({
                ...chrome.pickerItem.text,
                ...(active ? chrome.pickerItemOn.text : {}),
              })
              .children(opt.label),
          );
      }),
    );
}

export function renderNativeWatchlistRow(
  h: H,
  b: MarketInstrument,
  selected: boolean,
  f: MarketFormats,
) {
  const { theme } = h.reads;
  const price = b.candles.at(-1)?.close ?? b.previousClose;
  const history = b.recent;
  const ch = b.previousClose === 0 ? 0 : ((price - b.previousClose) / b.previousClose) * 100;
  const col = ch >= 0 ? theme.successFg : theme.errorFg;
  const bodyText = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };

  return Pressable(h, {
    onPress: Message.Selected({ symbol: b.id }),
    props: { pressedStyle: { opacity: 0.85 } },
  })
    .key(b.id)
    .prop('accessible', true)
    .prop('accessibilityRole', 'button')
    .prop('accessibilityLabel', `${b.id}, ${b.name}`)
    .style({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: selected ? theme.press : 'transparent',
    })
    .children(
      h.view
        .style({ flex: 1, minWidth: 0 })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children(b.id),
          h.text.prop('numberOfLines', 1).style(smallMuted).children(b.name),
        ),
      marketSparklineSvg(history, col),
      h.view
        .style({ alignItems: 'flex-end', gap: 2 })
        .children(
          h.text
            .style({ ...bodyText, fontWeight: '500' })
            .children(RollingNumber(h, { key: `w-${b.id}`, text: f.money(price) })),
          h.text
            .style({ ...smallMuted, color: col, fontVariant: ['tabular-nums'] })
            .children(`${ch < 0 ? '-' : '+'}${Math.abs(ch).toFixed(2)}%`),
        ),
    );
}

export function renderNativeOrderTicket(
  h: H,
  args: {
    readonly symbol: string;
    readonly side: string;
    readonly kind: string;
    readonly shares: string;
    readonly limit: string;
    readonly price: number;
    readonly sErr: string | null;
    readonly lErr: string | null;
    readonly valid: boolean;
    readonly total: number;
    readonly orders: ReadonlyArray<MarketOrder>;
    readonly f: MarketFormats;
  },
) {
  const { theme } = h.reads;
  const chrome = blockChrome(theme);
  const bodyText = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 14,
    lineHeight: 20,
    color: theme.fg,
  };
  const smallMuted = {
    fontFamily: nativeMetrics.fontFamily,
    fontSize: 12,
    lineHeight: 16,
    color: theme.fgMuted,
  };
  const coralHex = theme.errorFg;

  return [
    h.view
      .key('order-form')
      .style({
        borderTopWidth: 1,
        borderColor: theme.line,
        paddingTop: 16,
        gap: 12,
      })
      .children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children(`Order ${args.symbol}`),
        nativePillPicker(
          h,
          'Side',
          [
            { value: 'buy', label: 'Buy' },
            { value: 'sell', label: 'Sell' },
          ],
          args.side,
          (side) => Message.Sided({ side }),
        ),
        nativePillPicker(
          h,
          'Order type',
          [
            { value: 'market', label: 'Market' },
            { value: 'limit', label: 'Limit' },
          ],
          args.kind,
          (kind) => Message.Kinded({ kind }),
        ),
        h.view.style({ flexDirection: 'row', gap: 12 }).children(
          h.view.style({ flex: 1, gap: 6 }).children(
            h.text.style(smallMuted).children('Shares'),
            Input(h, {})
              .prop('keyboardType', 'numeric')
              .prop('accessibilityLabel', 'Shares')
              .prop('value', args.shares)
              .on('input', ({ value }) => Message.TypedShares({ value })),
          ),
          h.view.style({ flex: 1, gap: 6 }).children(
            h.text
              .style(smallMuted)
              .children(args.kind === 'limit' ? 'Limit price' : 'Market price'),
            args.kind === 'limit'
              ? Input(h, {})
                  .prop('keyboardType', 'decimal-pad')
                  .prop('accessibilityLabel', 'Limit price')
                  .prop('value', args.limit)
                  .on('input', ({ value }) => Message.TypedLimit({ value }))
              : h.view.style({ height: 40, justifyContent: 'center' }).children(
                  h.text.style({ ...bodyText, fontWeight: '500' }).children(
                    RollingNumber(h, {
                      key: 'mt-market-price',
                      text: args.f.money(args.price),
                    }),
                  ),
                ),
          ),
        ),
        args.sErr === null
          ? undefined
          : h.text.style({ ...smallMuted, color: coralHex }).children(args.sErr),
        args.lErr === null
          ? undefined
          : h.text.style({ ...smallMuted, color: coralHex }).children(args.lErr),
        h.view
          .style({ flexDirection: 'row', justifyContent: 'space-between' })
          .children(
            h.text.style({ ...bodyText, color: theme.fgMuted }).children('Estimated total'),
            h.text
              .style({ ...bodyText, fontWeight: '500' })
              .children(RollingNumber(h, { key: 'mt-total', text: args.f.money(args.total) })),
          ),
        Pressable(h, {
          onPress: args.valid ? Message.Placed() : undefined,
          props: { pressedStyle: { opacity: 0.9 } },
        })
          .prop('accessible', true)
          .prop('accessibilityRole', 'button')
          .prop('accessibilityLabel', `Place ${args.side} order`)
          .prop('accessibilityState', { disabled: !args.valid })
          .style({
            ...chrome.button.view,
            ...chrome.h9.view,
            ...chrome.primary.view,
            opacity: args.valid ? 1 : 0.4,
            width: '100%',
          })
          .children(
            h.text
              .style({ ...chrome.button.text, ...chrome.primary.text })
              .children(`Place ${args.side} order`),
          ),
      ),
    h.view
      .key('orders-wrap')
      .style({ paddingTop: 14, gap: 8 })
      .children(
        h.text.style({ ...bodyText, fontWeight: '500' }).children('Orders'),
        args.orders.length === 0
          ? h.text
              .style({ ...bodyText, color: theme.fgMuted })
              .children('No orders yet. Place one above.')
          : args.orders.map((o) =>
              h.view
                .key(`order-${o.id}`)
                .style({
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.line,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                })
                .children(
                  h.view.children(
                    h.text
                      .style({ ...bodyText, fontWeight: '500' })
                      .children(`${capWord(o.side)} ${o.shares} ${o.symbol}`),
                    h.text
                      .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
                      .children(
                        `${o.kind === 'limit' && o.status === 'open' ? 'Limit ' : 'At '}${args.f.money(o.price)}`,
                      ),
                  ),
                  h.text
                    .style({
                      ...smallMuted,
                      fontWeight: '500',
                      color: o.status === 'filled' ? theme.successFg : theme.warningFg,
                    })
                    .children(o.status === 'filled' ? 'Filled' : 'Open'),
                ),
            ),
      ),
  ];
}
