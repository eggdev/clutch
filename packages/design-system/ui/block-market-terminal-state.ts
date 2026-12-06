import {
  MARKET_BOOKS,
  MARKET_DAYS,
  MARKET_MIN_WINDOW,
  MARKET_RANGES,
  MarketOrderSchema,
  capWord,
  clamp,
  fmtMoney,
  limitError,
  nicePriceTicks,
  round2,
  sharesError,
  startHistory,
  symbolIndex,
} from '@repo/design-system/ui/block-market-terminal-data';
import type { MarketRow } from '@repo/design-system/ui/block-market-terminal-data';
import { rng } from '@repo/design-system/ui/block-random';
import { Schema, Stream } from 'effect';
import { Component, Subscription, UiSchema } from 'effect/ui';

export const BlockMarketTerminalMessage = UiSchema.TaggedEnum({
  Ticked: {},
  Lived: { on: Schema.Boolean },
  Selected: { symbol: Schema.String },
  Ranged: { win: Schema.Number },
  Zoomed: { factor: Schema.Number, anchor: Schema.Number },
  Panned: { by: Schema.Number },
  ZoomedTo: { from: Schema.Number, to: Schema.Number },
  Averaged: { which: Schema.String },
  Hovered: { index: Schema.Number },
  Sided: { side: Schema.String },
  Kinded: { kind: Schema.String },
  TypedShares: { value: Schema.String },
  TypedLimit: { value: Schema.String },
  Placed: {},
  MeasuredChart: { width: Schema.Number },
});

const Message = BlockMarketTerminalMessage;

export const blockMarketTerminalSpec = {
  name: 'BlockMarketTerminal',
  props: Schema.Struct({ className: Schema.optional(Schema.String) }),
  model: Schema.Struct({
    symbol: Schema.String,
    win: Schema.Number,
    off: Schema.Number,
    ma10: Schema.Boolean,
    ma40: Schema.Boolean,
    hover: Schema.Number,
    live: Schema.Boolean,
    tick: Schema.Number,
    prices: Schema.Array(Schema.Number),
    highs: Schema.Array(Schema.Number),
    lows: Schema.Array(Schema.Number),
    moves: Schema.Array(Schema.Number),
    history: Schema.Array(Schema.Array(Schema.Number)),
    side: Schema.String,
    kind: Schema.String,
    shares: Schema.String,
    limit: Schema.String,
    orders: Schema.Array(MarketOrderSchema),
    nextId: Schema.Number,
    notice: Schema.String,
    chartWidth: Schema.Number,
  }),
  message: Message,
} as const;

const definition = Component.define(blockMarketTerminalSpec);

const blockMarketTerminalStateRaw = {
  init: () => ({
    symbol: 'FERN',
    win: 65,
    off: 0,
    ma10: true,
    ma40: true,
    hover: -1,
    live: true,
    tick: 0,
    prices: MARKET_BOOKS.map((b) => b.spec.price),
    highs: MARKET_BOOKS.map((b) => b.candles[MARKET_DAYS - 1]?.high ?? b.spec.price),
    lows: MARKET_BOOKS.map((b) => b.candles[MARKET_DAYS - 1]?.low ?? b.spec.price),
    moves: MARKET_BOOKS.map(() => 0),
    history: MARKET_BOOKS.map(startHistory),
    side: 'buy',
    kind: 'market',
    shares: '10',
    limit: '182.85',
    orders: [],
    nextId: 1,
    notice: '',
    chartWidth: 320,
  }),
  update: definition.update({
    Ticked: ($) => {
      const m = $.model;
      const tick = m.tick + 1;
      const prices: Array<number> = [];
      const moves: Array<number> = [];
      const highs: Array<number> = [];
      const lows: Array<number> = [];
      const history: Array<Array<number>> = [];
      for (const [i, b] of MARKET_BOOKS.entries()) {
        const old = m.prices[i] ?? b.spec.price;
        const r = rng(tick * 7919 + i * 104_729 + 13)();
        const next = clamp(
          round2(old * (1 + (r - 0.5) * 0.0018 + ((b.spec.price - old) / b.spec.price) * 0.03)),
          b.spec.price * 0.8,
          b.spec.price * 1.2,
        );
        prices.push(next);
        let move = 0;
        if (next > old) {
          move = 1;
        } else if (next < old) {
          move = -1;
        }
        moves.push(move);
        highs.push(Math.max(m.highs[i] ?? next, next));
        lows.push(Math.min(m.lows[i] ?? next, next));
        history.push([...(m.history[i] ?? []).slice(-39), next]);
      }
      let { notice } = m;
      const orders = m.orders.map((o) => {
        if (o.status !== 'Open') {
          return o;
        }
        const p = prices[symbolIndex(o.symbol)] ?? 0;
        const hit = o.side === 'buy' ? p <= o.price : p >= o.price;
        if (!hit) {
          return o;
        }
        notice = `${capWord(o.side)} order for ${o.shares} ${o.symbol} filled at ${fmtMoney(p)}.`;
        return { ...o, status: 'Filled' };
      });
      return $.evolve({ tick, prices, moves, highs, lows, history, orders, notice });
    },
    Lived: ($, { on }) => $.evolve({ live: on }),
    Selected: ($, { symbol }) =>
      $.evolve({
        symbol,
        hover: -1,
        limit:
          $.model.kind === 'limit'
            ? ($.model.prices[symbolIndex(symbol)] ?? 0).toFixed(2)
            : $.model.limit,
      }),
    Ranged: ($, { win }) => $.evolve({ win, off: 0, hover: -1 }),
    Zoomed: ($, { factor, anchor }) => {
      const win = clamp(Math.round($.model.win * factor), MARKET_MIN_WINDOW, MARKET_DAYS);
      if (win === $.model.win) {
        return $.model;
      }
      const start = MARKET_DAYS - $.model.off - $.model.win;
      const pivot = start + anchor * $.model.win;
      const nextStart = clamp(Math.round(pivot - anchor * win), 0, MARKET_DAYS - win);
      return $.evolve({ win, off: MARKET_DAYS - (nextStart + win), hover: -1 });
    },
    Panned: ($, { by }) => {
      const start = clamp(
        MARKET_DAYS - $.model.off - $.model.win + by,
        0,
        MARKET_DAYS - $.model.win,
      );
      return $.evolve({ off: MARKET_DAYS - (start + $.model.win), hover: -1 });
    },
    ZoomedTo: ($, { from, to }) => {
      const a = clamp(from, 0, MARKET_DAYS - MARKET_MIN_WINDOW);
      const b = clamp(to, a + MARKET_MIN_WINDOW, MARKET_DAYS);
      return $.evolve({ win: b - a, off: MARKET_DAYS - b, hover: -1 });
    },
    Averaged: ($, { which }) =>
      which === '10' ? $.evolve({ ma10: !$.model.ma10 }) : $.evolve({ ma40: !$.model.ma40 }),
    Hovered: ($, { index }) => $.evolve({ hover: index }),
    Sided: ($, { side }) => $.evolve({ side }),
    Kinded: ($, { kind }) =>
      $.evolve({
        kind,
        limit:
          kind === 'limit'
            ? ($.model.prices[symbolIndex($.model.symbol)] ?? 0).toFixed(2)
            : $.model.limit,
      }),
    TypedShares: ($, { value }) => $.evolve({ shares: value }),
    TypedLimit: ($, { value }) => $.evolve({ limit: value }),
    Placed: ($) => {
      const m = $.model;
      if (sharesError(m.shares) !== null || (m.kind === 'limit' && limitError(m.limit) !== null)) {
        return $.model;
      }
      const shares = Number(m.shares);
      const price = m.prices[symbolIndex(m.symbol)] ?? 0;
      const limit = Number(m.limit);
      const fills = m.kind === 'market' || (m.side === 'buy' ? limit >= price : limit <= price);
      const order = {
        id: m.nextId,
        side: m.side,
        symbol: m.symbol,
        shares,
        price: m.kind === 'market' || fills ? price : limit,
        kind: m.kind,
        status: fills ? 'Filled' : 'Open',
      };
      return $.evolve({
        orders: [order, ...m.orders].slice(0, 8),
        nextId: m.nextId + 1,
        notice: `${capWord(m.side)} order for ${shares} ${m.symbol} placed.`,
      });
    },
    MeasuredChart: ($, { width }) =>
      width > 0 && Math.abs(width - $.model.chartWidth) >= 2
        ? $.evolve({ chartWidth: width })
        : $.model,
  }),
  subscriptions: definition.subscriptions(({ model }) => [
    model.live &&
      Subscription.make('block-market-terminal-ticker', 'live', () =>
        Stream.tick('1000 millis').pipe(Stream.as(Message.Ticked())),
      ),
  ]),
};

export type BlockMarketTerminalModel = typeof blockMarketTerminalSpec.model.Type;

function computeOrderSummary(model: BlockMarketTerminalModel, price: number) {
  const sErr = sharesError(model.shares);
  const lErr = model.kind === 'limit' ? limitError(model.limit) : null;
  const valid = sErr === null && lErr === null;
  let unit = price;
  if (model.kind === 'limit') {
    unit = lErr === null ? Number(model.limit) : 0;
  }
  const total = sErr === null ? Number(model.shares) * unit : 0;
  return { sErr, lErr, valid, total };
}

export function blockMarketTerminalView(model: BlockMarketTerminalModel) {
  const si = symbolIndex(model.symbol);
  const book = MARKET_BOOKS[si] ?? MARKET_BOOKS[0];
  if (book === undefined) {
    throw new Error('MARKET_BOOKS must not be empty');
  }
  const price = model.prices[si] ?? book.spec.price;
  const change = price - book.prev;
  const pct = (change / book.prev) * 100;
  const up = change >= 0;
  const day = book.candles[MARKET_DAYS - 1] ?? {
    date: new Date(2025, 9, 31),
    open: price,
    high: price,
    low: price,
    close: price,
    volume: 0,
  };
  const closes = book.candles.map((c, i) => (i === MARKET_DAYS - 1 ? price : c.close));
  const start = MARKET_DAYS - model.off - model.win;
  const end = MARKET_DAYS - model.off;

  const avg = (n: number, i: number) => {
    if (i < n - 1) {
      return null;
    }
    let s = 0;
    for (let k = i - n + 1; k <= i; k++) {
      s += closes[k] ?? 0;
    }
    return s / n;
  };

  const rows: Array<MarketRow> = [];
  for (let i = start; i < end; i++) {
    const c = book.candles[i];
    if (c === undefined) {
      continue;
    }
    rows.push(
      i === MARKET_DAYS - 1
        ? {
            date: c.date,
            open: c.open,
            high: model.highs[si] ?? c.high,
            low: model.lows[si] ?? c.low,
            close: price,
            volume: c.volume + model.tick * 0.02,
            ma10: avg(10, i),
            ma40: avg(40, i),
          }
        : {
            date: c.date,
            open: c.open,
            high: c.high,
            low: c.low,
            close: c.close,
            volume: c.volume,
            ma10: avg(10, i),
            ma40: avg(40, i),
          },
    );
  }

  const shown =
    model.hover >= 0 && model.hover < rows.length ? model.hover : Math.max(0, rows.length - 1);
  const read = rows[shown] ??
    rows[0] ?? {
      date: day.date,
      open: day.open,
      high: day.high,
      low: day.low,
      close: day.close,
      volume: day.volume,
      ma10: null,
      ma40: null,
    };
  const readIndex = start + shown;
  let readPrev = read.open;
  if (readIndex > 0) {
    readPrev = readIndex === MARKET_DAYS ? book.prev : (closes[readIndex - 1] ?? read.open);
  }
  const readPct = ((read.close - readPrev) / readPrev) * 100;
  const activeRange = MARKET_RANGES.find(([, n]) => n === model.win && model.off === 0)?.[0] ?? '';

  const loPrice = Math.min(...rows.map((r) => r.low));
  const hiPrice = Math.max(...rows.map((r) => r.high));
  const padPrice = (hiPrice - loPrice || 1) * 0.06;
  const priceMin = loPrice - padPrice;
  const priceMax = hiPrice + padPrice;
  const priceTicks = nicePriceTicks(priceMin, priceMax);
  const { sErr, lErr, valid, total } = computeOrderSummary(model, price);

  return {
    si,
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
  };
}

type BlockMarketTerminalStateUpdate = Component.Update<
  typeof blockMarketTerminalSpec.model.Type,
  typeof blockMarketTerminalSpec.message.Type,
  never,
  typeof blockMarketTerminalSpec.props.Type
>;

export const blockMarketTerminalState = {
  ...blockMarketTerminalStateRaw,
  update: (
    $: BlockMarketTerminalStateUpdate,
    message: typeof blockMarketTerminalSpec.message.Type,
  ) => blockMarketTerminalStateRaw.update($, message),
};
