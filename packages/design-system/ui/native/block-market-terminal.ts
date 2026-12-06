import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import {
  MARKET_BOOKS,
  MARKET_CORAL,
  MARKET_DAYS,
  MARKET_GREEN,
  MARKET_MIN_WINDOW,
  MARKET_PURPLE,
  MARKET_RANGES,
  clamp,
  fmtMarketMonthDay,
  fmtMillions,
  fmtMoney,
} from '@repo/design-system/ui/block-market-terminal-data';
import type { BlockMarketTerminalOptions } from '@repo/design-system/ui/block-market-terminal-options';
import {
  BlockMarketTerminalMessage as Message,
  blockMarketTerminalSpec,
  blockMarketTerminalState,
  blockMarketTerminalView,
} from '@repo/design-system/ui/block-market-terminal-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { nativeColor } from '@repo/design-system/ui/native/internal/block-color';
import {
  nativePillPicker,
  renderNativeOrderTicket,
  renderNativeWatchlistRow,
} from '@repo/design-system/ui/native/internal/block-market-terminal-parts';
import {
  MARKET_CHART_HEIGHT,
  marketCandlesSvg,
} from '@repo/design-system/ui/native/internal/block-market-terminal-svg';
import { RollingNumber } from '@repo/design-system/ui/native/rolling-number';
import { blockChrome } from '@repo/design-system/ui/native/styles/block-chrome';
import { Switch } from '@repo/design-system/ui/native/switch';
import { nativeThemeReads } from '@repo/design-system/ui/native/theme';
import type { ThemedH } from '@repo/design-system/ui/native/theme';
import { ZoomIn, ZoomOut } from 'lucide';

const Control = Native.component({ ...blockMarketTerminalSpec, reads: nativeThemeReads }).make({
  ...blockMarketTerminalState,
  view: (h: ThemedH<typeof Message.Type>, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const {
      si,
      book,
      price,
      change,
      pct,
      up,
      day,
      rows,
      read,
      readPct,
      activeRange,
      priceMin,
      priceMax,
      priceTicks,
      sErr,
      lErr,
      valid,
      total,
    } = blockMarketTerminalView(model);

    const greenHex = nativeColor(MARKET_GREEN);
    const coralHex = nativeColor(MARKET_CORAL);
    const purpleHex = nativeColor(MARKET_PURPLE);
    const toneHex = up ? greenHex : coralHex;
    const sign = change < 0 ? '-' : '+';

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

    const maPill = (label: string, on: boolean, color: string, which: string) =>
      Pressable(h, {
        onPress: Message.Averaged({ which }),
        props: { pressedStyle: { opacity: 0.85 } },
      })
        .key(`avg-${which}`)
        .prop('accessible', true)
        .prop('accessibilityRole', 'button')
        .prop('accessibilityLabel', label)
        .prop('accessibilityState', { selected: on })
        .style({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          height: 36,
          paddingHorizontal: 12,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: theme.line,
        })
        .children(
          h.view.style({
            width: 10,
            height: 10,
            borderRadius: 5,
            borderWidth: 1.5,
            borderColor: color,
            backgroundColor: on ? color : 'transparent',
          }),
          h.text.style({ ...bodyText, color: on ? theme.fg : theme.fgMuted }).children(label),
        );

    const candleAtX = (x: number) =>
      clamp(
        Math.floor((x / Math.max(1, model.chartWidth)) * rows.length),
        0,
        Math.max(0, rows.length - 1),
      );

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          alignItems: 'flex-start',
        })
        .children(
          h.view.style({ flex: 1, minWidth: 0, gap: 6 }).children(
            h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 }).children(
              h.text.style({ ...bodyText, fontSize: 16, fontWeight: '600' }).children(book.spec.id),
              h.text
                .prop('numberOfLines', 1)
                .style({ ...bodyText, color: theme.fgMuted })
                .children(book.spec.long),
            ),
            h.view
              .style({ flexDirection: 'row', alignItems: 'baseline', gap: 10 })
              .children(
                h.text
                  .style({ ...bodyText, fontSize: 28, lineHeight: 34, fontWeight: '600' })
                  .children(RollingNumber(h, { key: 'mt-price', text: fmtMoney(price) })),
                h.text
                  .style({ ...bodyText, color: toneHex, fontVariant: ['tabular-nums'] })
                  .children(
                    `${sign}${Math.abs(change).toFixed(2)} (${sign}${Math.abs(pct).toFixed(2)}%) today`,
                  ),
              ),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 })
              .children(
                ...[
                  ['Open', fmtMoney(day.open)],
                  ['High', fmtMoney(model.highs[si] ?? day.high)],
                  ['Low', fmtMoney(model.lows[si] ?? day.low)],
                  ['Volume', fmtMillions(day.volume + model.tick * 0.02)],
                ].map(([k, v]) =>
                  h.view
                    .key(k ?? '')
                    .style({ gap: 2 })
                    .children(
                      h.text.style(smallMuted).children(k ?? ''),
                      h.text
                        .style({ ...smallMuted, color: theme.fg, fontWeight: '500' })
                        .children(v ?? ''),
                    ),
                ),
              ),
          ),
          h.view
            .style({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              borderRadius: 999,
              borderWidth: 1,
              borderColor: theme.line,
              paddingLeft: 12,
              paddingRight: 6,
              paddingVertical: 4,
            })
            .children(
              h.view.style({
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: model.live ? greenHex : theme.fgMuted,
              }),
              h.text.style(bodyText).children('Live'),
              Switch(h, {
                key: 'market-live',
                checked: model.live,
                onCheckedChange: (on) => Message.Lived({ on }),
                attrs: { 'aria-label': 'Live prices' },
              }),
            ),
        ),
      h.view.style({ padding: 16, gap: 12 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
          .children(
            nativePillPicker(
              h,
              'Range',
              MARKET_RANGES.map(([value]) => ({ value, label: value })),
              activeRange,
              (value) => {
                const found = MARKET_RANGES.find(([v]) => v === value);
                return Message.Ranged({ win: found ? found[1] : 65 });
              },
            ),
            maPill('10 day average', model.ma10, greenHex, '10'),
            maPill('40 day average', model.ma40, purpleHex, '40'),
            Pressable(h, {
              onPress:
                model.win <= MARKET_MIN_WINDOW
                  ? undefined
                  : Message.Zoomed({ factor: 0.7, anchor: 0.5 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Zoom in')
              .style({ padding: 6, opacity: model.win <= MARKET_MIN_WINDOW ? 0.4 : 1 })
              .children(Icon(h, { icon: ZoomIn, size: 16, color: theme.fgMuted })),
            Pressable(h, {
              onPress:
                model.win >= MARKET_DAYS
                  ? undefined
                  : Message.Zoomed({ factor: 1 / 0.7, anchor: 0.5 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', 'Zoom out')
              .style({ padding: 6, opacity: model.win >= MARKET_DAYS ? 0.4 : 1 })
              .children(Icon(h, { icon: ZoomOut, size: 16, color: theme.fgMuted })),
          ),
        h.text
          .style({ ...smallMuted, fontVariant: ['tabular-nums'] })
          .children(
            `${fmtMarketMonthDay(read.date)}  O ${fmtMoney(read.open)}  H ${fmtMoney(read.high)}  L ${fmtMoney(read.low)}  C ${fmtMoney(read.close)}  ${readPct < 0 ? '-' : '+'}${Math.abs(readPct).toFixed(2)}%`,
          ),
        h.view
          .style({ height: MARKET_CHART_HEIGHT })
          .prop('accessible', true)
          .prop('accessibilityLabel', `Candlestick chart for ${book.spec.id}`)
          .on('layout', ({ layout }) => Message.MeasuredChart({ width: layout.width }))
          .on('pointerDown', ({ offsetX }) => Message.Hovered({ index: candleAtX(offsetX) }))
          .children(
            marketCandlesSvg({
              rows,
              priceMin,
              priceMax,
              priceTicks,
              ma10: model.ma10,
              ma40: model.ma40,
              width: model.chartWidth,
              lineColor: theme.line,
            }),
          ),
      ),
      h.view
        .style({
          borderTopWidth: 1,
          borderColor: theme.line,
          padding: 16,
          gap: 8,
        })
        .children(
          h.text.style({ ...bodyText, fontWeight: '500' }).children('Watchlist'),
          ...MARKET_BOOKS.map((b, i) =>
            renderNativeWatchlistRow(
              h,
              b,
              model.prices[i] ?? b.spec.price,
              model.history[i] ?? [],
              b.spec.id === model.symbol,
            ),
          ),
          ...renderNativeOrderTicket(h, {
            symbol: model.symbol,
            side: model.side,
            kind: model.kind,
            shares: model.shares,
            limit: model.limit,
            price,
            sErr,
            lErr,
            valid,
            total,
            orders: model.orders,
          }),
        ),
    );
  },
});

export function BlockMarketTerminal<M>(h: ThemedH<M>, options: BlockMarketTerminalOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
