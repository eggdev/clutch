import {
  MARKET_BOOKS,
  MARKET_CORAL,
  MARKET_DAYS,
  MARKET_GREEN,
  MARKET_MIN_WINDOW,
  MARKET_PURPLE,
  MARKET_RANGES,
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
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { blockChromeWeb } from '@repo/design-system/ui/web/internal/block-chrome.stylex';
import { marketChartInteract } from '@repo/design-system/ui/web/internal/block-market-terminal-mount';
import { renderOrderTicket } from '@repo/design-system/ui/web/internal/block-market-terminal-order';
import {
  marketPillPicker,
  renderCandlestickSvg,
  renderWatchlistRow,
} from '@repo/design-system/ui/web/internal/block-market-terminal-parts';
import { blockMarketTerminalWeb as web } from '@repo/design-system/ui/web/internal/block-market-terminal.stylex';
import { RollingNumber } from '@repo/design-system/ui/web/rolling-number';
import { Switch } from '@repo/design-system/ui/web/switch';
import * as stylex from '@stylexjs/stylex';
import { Html } from 'effect/ui/html';
import { ZoomIn, ZoomOut } from 'lucide';

const css = (...styles: ReadonlyArray<stylex.StyleXStyles | false | null | undefined>) =>
  stylex.props(...styles).className;

const Control = Html.component(blockMarketTerminalSpec).make({
  ...blockMarketTerminalState,
  view: (h, model) => {
    const {
      book,
      price,
      change,
      pct,
      up,
      day,
      start,
      rows,
      shown,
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

    const tone = up ? MARKET_GREEN : MARKET_CORAL;
    const sign = change < 0 ? '-' : '+';

    const stat = (label: string, value: string) =>
      h.div
        .class(css(web.statCol))
        .children(
          h.span.class(css(web.statLabel)).children(label),
          h.span.class(css(web.statVal)).children(value),
        );

    const maPill = (label: string, on: boolean, color: string, which: string) =>
      h.button
        .key(`avg-${which}`)
        .attr('type', 'button')
        .attr('aria-pressed', on ? 'true' : 'false')
        .class(
          css(
            blockChromeWeb.buttonReset,
            blockChromeWeb.interactive,
            web.maPill,
            on && web.maPillOn,
          ),
        )
        .on('click', Message.Averaged({ which }))
        .children(
          h.span
            .attr('aria-hidden', 'true')
            .class(css(web.maDot))
            .style({
              background: on ? color : 'transparent',
              border: `1.5px solid ${color}`,
            }),
          label,
        );

    return h.section
      .attr('aria-labelledby', 'market-title')
      .class(css(blockChrome.card))
      .children(
        h.header.class(css(web.headerRow)).children(
          h.div.class(css(web.headerLead)).children(
            h.h2
              .attr('id', 'market-title')
              .class(css(web.titleRow))
              .children(
                h.span.class(css(web.titleId)).children(book.spec.id),
                h.span.class(css(web.titleLong, blockChromeWeb.truncate)).children(book.spec.long),
              ),
            h.p.class(css(web.priceRow)).children(
              RollingNumber(h, {
                key: 'mt-price',
                text: fmtMoney(price),
                className: css(web.bigPrice),
              }),
              h.span
                .class(css(web.changeText))
                .style({ color: tone })
                .children(
                  h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up ' : 'Down '),
                  `${sign}${Math.abs(change).toFixed(2)} (${sign}${Math.abs(pct).toFixed(2)}%) today`,
                ),
            ),
            h.div
              .class(css(web.statsRow))
              .children(
                stat('Open', fmtMoney(day.open)),
                stat('High', fmtMoney(model.highs[0] ?? day.high)),
                stat('Low', fmtMoney(model.lows[0] ?? day.low)),
                stat('Volume', fmtMillions(day.volume + model.tick * 0.02)),
              ),
          ),
          h.div.class(css(web.livePill)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.liveDot))
              .style(model.live ? { background: MARKET_GREEN } : {}),
            'Live',
            Switch(h, {
              key: 'market-live',
              checked: model.live,
              onCheckedChange: (on) => Message.Lived({ on }),
              attrs: { 'aria-label': 'Live prices' },
            }),
          ),
        ),
        h.p.attr('role', 'status').class(css(blockChromeWeb.srOnly)).children(model.notice),
        h.div.class(css(web.bodyGrid)).children(
          h.div.class(css(web.chartPane)).children(
            h.div.class(css(web.toolbar)).children(
              marketPillPicker(
                h,
                'Range',
                MARKET_RANGES.map(([value]) => ({ value, label: value })),
                activeRange,
                (value) => {
                  const found = MARKET_RANGES.find(([v]) => v === value);
                  return Message.Ranged({ win: found ? found[1] : 65 });
                },
              ),
              h.div.class(css(web.toolbarRight)).children(
                maPill('10 day average', model.ma10, MARKET_GREEN, '10'),
                maPill('40 day average', model.ma40, MARKET_PURPLE, '40'),
                Button(h, {
                  variant: 'ghost',
                  size: 'icon',
                  disabled: model.win <= MARKET_MIN_WINDOW,
                  onPress: Message.Zoomed({ factor: 0.7, anchor: 0.5 }),
                })
                  .key('Zoom in')
                  .attr('aria-label', 'Zoom in')
                  .children(Icon(h, { icon: ZoomIn, size: 16 })),
                Button(h, {
                  variant: 'ghost',
                  size: 'icon',
                  disabled: model.win >= MARKET_DAYS,
                  onPress: Message.Zoomed({ factor: 1 / 0.7, anchor: 0.5 }),
                })
                  .key('Zoom out')
                  .attr('aria-label', 'Zoom out')
                  .children(Icon(h, { icon: ZoomOut, size: 16 })),
              ),
            ),
            h.p
              .class(css(web.readout))
              .attr('data-readout', '')
              .children(
                h.span.class(css(web.readoutFg)).children(fmtMarketMonthDay(read.date)),
                h.span.children(
                  'Open ',
                  h.span.class(css(web.readoutFg)).children(fmtMoney(read.open)),
                ),
                h.span.children(
                  'High ',
                  h.span.class(css(web.readoutFg)).children(fmtMoney(read.high)),
                ),
                h.span.children(
                  'Low ',
                  h.span.class(css(web.readoutFg)).children(fmtMoney(read.low)),
                ),
                h.span.children(
                  'Close ',
                  h.span.class(css(web.readoutFg)).children(fmtMoney(read.close)),
                ),
                h.span.children(
                  'Volume ',
                  h.span.class(css(web.readoutFg)).children(fmtMillions(read.volume)),
                ),
                h.span
                  .style({ color: readPct >= 0 ? MARKET_GREEN : MARKET_CORAL })
                  .children(`${readPct < 0 ? '-' : '+'}${Math.abs(readPct).toFixed(2)}%`),
              ),
            h.div
              .class(css(web.chartBox))
              .attr('tabindex', '0')
              .attr('role', 'application')
              .attr(
                'aria-label',
                `Candlestick chart for ${book.spec.id}. Left and right arrows move along the candles, plus and minus zoom, page up and page down pan, zero resets.`,
              )
              .onMount(marketChartInteract({ shown: rows.length, start }))
              .children(
                renderCandlestickSvg(h, {
                  rows,
                  priceMin,
                  priceMax,
                  priceTicks,
                  ma10: model.ma10,
                  ma40: model.ma40,
                  shown,
                }),
              ),
          ),
          h.div.class(css(web.aside)).children(
            h.h3.class(css(web.sectionHeading)).children('Watchlist'),
            h.ul
              .class(css(web.watchList))
              .children(
                MARKET_BOOKS.map((b, i) =>
                  renderWatchlistRow(
                    h,
                    b,
                    model.prices[i] ?? b.spec.price,
                    model.history[i] ?? [],
                    b.spec.id === model.symbol,
                  ),
                ),
              ),
            ...renderOrderTicket(h, {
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
        ),
      );
  },
});

export function BlockMarketTerminal<M>(h: Html.H<M>, options: BlockMarketTerminalOptions = {}) {
  return Control(h, {
    key: options.key,
    props: options.className === undefined ? {} : { className: options.className },
  });
}
