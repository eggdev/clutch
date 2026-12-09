import { withLabels } from '@repo/design-system/ui/block-analytics';
import {
  MARKET_MIN_WINDOW,
  MARKET_RANGES,
  marketFormats,
} from '@repo/design-system/ui/block-market-terminal-format';
import { marketTerminalLabels } from '@repo/design-system/ui/block-market-terminal-options';
import type { BlockMarketTerminalOptions } from '@repo/design-system/ui/block-market-terminal-options';
import {
  BlockMarketTerminalMessage as Message,
  blockMarketTerminalEmit,
  blockMarketTerminalProps,
  blockMarketTerminalSpec,
  blockMarketTerminalState,
  blockMarketTerminalView,
} from '@repo/design-system/ui/block-market-terminal-state';
import { blockChrome } from '@repo/design-system/ui/styles/block-chrome';
import { Button } from '@repo/design-system/ui/web/button';
import { Icon } from '@repo/design-system/ui/web/icon';
import { StatusBody } from '@repo/design-system/ui/web/internal/block-analytics';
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

const UP = 'var(--success-fg)';
const DOWN = 'var(--error-fg)';
const MA10 = 'var(--data-1-fill)';
const MA40 = 'var(--data-2-fill)';

const Control = Html.component(blockMarketTerminalSpec).make({
  ...blockMarketTerminalState,
  view: (h, model) => {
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
      isEmpty,
    } = blockMarketTerminalView(p, model);

    const tone = up ? UP : DOWN;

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

    const titleId = h.id('market-title');
    if (p.status !== 'ready' || isEmpty) {
      return h.section
        .attr('aria-labelledby', titleId)
        .attr('aria-busy', p.status === 'loading' ? 'true' : 'false')
        .class(css(blockChrome.card), p.className)
        .children(
          h.h2.attr('id', titleId).class(css(blockChromeWeb.srOnly)).children('Market'),
          StatusBody(h, {
            status: p.status,
            errorMessage: p.errorMessage,
            retry: p.canRetry ? Message.Retried() : undefined,
            empty: p.empty,
            isEmpty,
            labels: withLabels(marketTerminalLabels, p.labels),
            rows: 8,
            ready: () => h.div.key('none'),
          }),
        );
    }

    return h.section
      .attr('aria-labelledby', titleId)
      .class(css(blockChrome.card), p.className)
      .children(
        h.header.class(css(web.headerRow)).children(
          h.div.class(css(web.headerLead)).children(
            h.h2
              .attr('id', titleId)
              .class(css(web.titleRow))
              .children(
                h.span.class(css(web.titleId)).children(book.id),
                h.span.class(css(web.titleLong, blockChromeWeb.truncate)).children(book.fullName),
              ),
            h.p.class(css(web.priceRow)).children(
              RollingNumber(h, {
                key: 'mt-price',
                text: f.money(price),
                className: css(web.bigPrice),
              }),
              h.span
                .class(css(web.changeText))
                .style({ color: tone })
                .children(
                  h.span.class(css(blockChromeWeb.srOnly)).children(up ? 'Up ' : 'Down '),
                  `${f.change(change)} (${f.pct(pct)}) today`,
                ),
            ),
            h.div
              .class(css(web.statsRow))
              .children(
                stat('Open', f.money(day.open)),
                stat('High', f.money(day.high)),
                stat('Low', f.money(day.low)),
                stat('Volume', f.volume(day.volume)),
              ),
          ),
          h.div.class(css(web.livePill)).children(
            h.span
              .attr('aria-hidden', 'true')
              .class(css(web.liveDot))
              .style(p.live ? { background: UP } : {}),
            'Live',
            Switch(h, {
              key: 'market-live',
              checked: p.live,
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
                maPill('10 day average', model.ma10, MA10, '10'),
                maPill('40 day average', model.ma40, MA40, '40'),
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
                  disabled: model.win >= days,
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
                h.span.class(css(web.readoutFg)).children(f.monthDay(read.date)),
                h.span.children(
                  'Open ',
                  h.span.class(css(web.readoutFg)).children(f.money(read.open)),
                ),
                h.span.children(
                  'High ',
                  h.span.class(css(web.readoutFg)).children(f.money(read.high)),
                ),
                h.span.children(
                  'Low ',
                  h.span.class(css(web.readoutFg)).children(f.money(read.low)),
                ),
                h.span.children(
                  'Close ',
                  h.span.class(css(web.readoutFg)).children(f.money(read.close)),
                ),
                h.span.children(
                  'Volume ',
                  h.span.class(css(web.readoutFg)).children(f.volume(read.volume)),
                ),
                h.span.style({ color: readPct >= 0 ? UP : DOWN }).children(f.pct(readPct)),
              ),
            h.div
              .class(css(web.chartBox))
              .attr('tabindex', '0')
              .attr('role', 'application')
              .attr(
                'aria-label',
                `Candlestick chart for ${book.id}. Left and right arrows move along the candles, plus and minus zoom, page up and page down pan, zero resets.`,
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
                  f,
                }),
              ),
          ),
          h.div.class(css(web.aside)).children(
            h.h3.class(css(web.sectionHeading)).children('Watchlist'),
            h.ul
              .class(css(web.watchList))
              .children(p.instruments.map((b) => renderWatchlistRow(h, b, b.id === book.id, f))),
            ...renderOrderTicket(h, {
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
              f,
            }),
          ),
        ),
      );
  },
});

export function BlockMarketTerminal<M>(h: Html.H<M>, options: BlockMarketTerminalOptions<M>) {
  return Control(h, {
    ...(options.key === undefined ? {} : { key: options.key }),
    props: blockMarketTerminalProps(options),
    onEmit: blockMarketTerminalEmit(options),
  });
}
