import { Pressable } from '@effect/ui-native/kit';
import * as Native from '@effect/ui-native/Native';
import { fill } from '@repo/design-system/ui/block-analytics';
import {
  MARKET_MIN_WINDOW,
  MARKET_RANGES,
  clamp,
  marketFormats,
} from '@repo/design-system/ui/block-market-terminal-format';
import type { BlockMarketTerminalOptions } from '@repo/design-system/ui/block-market-terminal-options';
import {
  BlockMarketTerminalMessage as Message,
  blockMarketTerminalEmit,
  blockMarketTerminalProps,
  blockMarketTerminalSpec,
  blockMarketTerminalState,
  blockMarketTerminalView,
} from '@repo/design-system/ui/block-market-terminal-state';
import { nativeMetrics } from '@repo/design-system/ui/native-tokens';
import { Icon } from '@repo/design-system/ui/native/icon';
import { StatusBody } from '@repo/design-system/ui/native/internal/block-analytics';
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
  view: (h, model) => {
    const { theme } = h.reads;
    const chrome = blockChrome(theme);
    const p = h.props;
    const f = marketFormats(p.locale, p.currency);
    const {
      book,
      days,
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
      isEmpty,
      notice,
      labels: words,
    } = blockMarketTerminalView(p, model);

    const greenHex = theme.successFg;
    const coralHex = theme.errorFg;
    const toneHex = up ? greenHex : coralHex;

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

    if (p.status !== 'ready' || isEmpty) {
      return h.view.style(chrome.card.view).children(
        StatusBody(h, {
          status: p.status,
          errorMessage: p.errorMessage,
          retry: p.canRetry ? Message.Retried() : undefined,
          empty: p.empty,
          isEmpty,
          labels: words,
          rows: 8,
          ready: () => null,
        }),
      );
    }

    return h.view.style(chrome.card.view).children(
      h.view
        .style({
          ...chrome.header.view,
          alignItems: 'flex-start',
        })
        .children(
          h.view.style({ flex: 1, minWidth: 0, gap: 6 }).children(
            h.view.style({ flexDirection: 'row', alignItems: 'baseline', gap: 8 }).children(
              h.text.style({ ...bodyText, fontSize: 16, fontWeight: '600' }).children(book.id),
              h.text
                .prop('numberOfLines', 1)
                .style({ ...bodyText, color: theme.fgMuted })
                .children(book.fullName),
            ),
            h.view
              .style({ flexDirection: 'row', alignItems: 'baseline', gap: 10 })
              .children(
                h.text
                  .style({ ...bodyText, fontSize: 28, lineHeight: 34, fontWeight: '600' })
                  .children(RollingNumber(h, { key: 'mt-price', text: f.money(price) })),
                h.text
                  .style({ ...bodyText, color: toneHex, fontVariant: ['tabular-nums'] })
                  .children(fill(words.today, { change: f.change(change), pct: f.pct(pct) })),
              ),
            h.view
              .style({ flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4 })
              .children(
                ...[
                  [words.open, f.money(day.open)],
                  [words.high, f.money(day.high)],
                  [words.low, f.money(day.low)],
                  [words.volume, f.volume(day.volume)],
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
                backgroundColor: p.live ? greenHex : theme.fgMuted,
              }),
              h.text.style(bodyText).children(words.live),
              Switch(h, {
                key: 'market-live',
                checked: p.live,
                onCheckedChange: (on) => Message.Lived({ on }),
                attrs: { 'aria-label': words.livePrices },
              }),
            ),
        ),
      h.view.style({ padding: 16, gap: 12 }).children(
        h.view
          .style({ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 })
          .children(
            nativePillPicker(
              h,
              words.range,
              MARKET_RANGES.map(([value]) => ({ value, label: words[value] })),
              activeRange,
              (value) => {
                const found = MARKET_RANGES.find(([v]) => v === value);
                return Message.Ranged({ win: found ? found[1] : 65 });
              },
            ),
            maPill(words.average10, model.ma10, theme.data1Fill, '10'),
            maPill(words.average40, model.ma40, theme.data2Fill, '40'),
            Pressable(h, {
              onPress:
                model.win <= MARKET_MIN_WINDOW
                  ? undefined
                  : Message.Zoomed({ factor: 0.7, anchor: 0.5 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', words.zoomIn)
              .style({ padding: 6, opacity: model.win <= MARKET_MIN_WINDOW ? 0.4 : 1 })
              .children(Icon(h, { icon: ZoomIn, size: 16, color: theme.fgMuted })),
            Pressable(h, {
              onPress:
                model.win >= days ? undefined : Message.Zoomed({ factor: 1 / 0.7, anchor: 0.5 }),
              props: { pressedStyle: { opacity: 0.7 } },
            })
              .prop('accessible', true)
              .prop('accessibilityRole', 'button')
              .prop('accessibilityLabel', words.zoomOut)
              .style({ padding: 6, opacity: model.win >= days ? 0.4 : 1 })
              .children(Icon(h, { icon: ZoomOut, size: 16, color: theme.fgMuted })),
          ),
        h.text.style({ ...smallMuted, fontVariant: ['tabular-nums'] }).children(
          fill(words.readout, {
            date: f.monthDay(read.date),
            open: f.money(read.open),
            high: f.money(read.high),
            low: f.money(read.low),
            close: f.money(read.close),
            pct: f.pct(readPct),
          }),
        ),
        h.view
          .style({ height: MARKET_CHART_HEIGHT })
          .prop('accessible', true)
          .prop('accessibilityLabel', fill(words.chart, { symbol: book.id }))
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
              colors: {
                up: theme.successFg,
                down: theme.errorFg,
                ma10: theme.data1Fill,
                ma40: theme.data2Fill,
              },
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
          h.text.style({ ...bodyText, fontWeight: '500' }).children(words.watchlist),
          ...p.instruments.map((b) => renderNativeWatchlistRow(h, b, b.id === book.id, f, words)),
          ...renderNativeOrderTicket(h, {
            symbol: book.id,
            side: model.side,
            kind: model.kind,
            shares: model.shares,
            limit: model.limit,
            price,
            sErr,
            lErr,
            valid,
            total,
            orders: p.orders,
            pending: p.pendingOrder,
            notice,
            f,
            words,
          }),
        ),
    );
  },
});

export function BlockMarketTerminal<M>(h: ThemedH<M>, options: BlockMarketTerminalOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockMarketTerminalProps(options),
    onEmit: blockMarketTerminalEmit(options),
  });
}
