import { blockStatusLabels } from '@repo/design-system/ui/block-analytics';
import type { BlockStatusOptions } from '@repo/design-system/ui/block-analytics';

/** One trading day of a listing; `date` is an ISO day such as `2025-10-31`. The last is today. */
export type MarketCandle = {
  readonly date: string;
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  /** Shares traded. */
  readonly volume: number;
};

/** A listing: its daily candles, the last one live, and its recent trades for the sparkline. */
export type MarketInstrument = {
  /** The ticker, such as `FERN`. */
  readonly id: string;
  readonly name: string;
  /** The name with the exchange, for the heading. */
  readonly fullName: string;
  /** Yesterday's close: today's change is measured from it. */
  readonly previousClose: number;
  readonly candles: ReadonlyArray<MarketCandle>;
  readonly recent: ReadonlyArray<number>;
};

/** An order the caller holds; `price` is the fill price, or the limit while open. */
export type MarketOrder = {
  readonly id: string;
  readonly side: 'buy' | 'sell';
  readonly symbol: string;
  readonly shares: number;
  readonly price: number;
  readonly kind: 'market' | 'limit';
  readonly status: 'open' | 'filled';
};

/** What the person asks for when they place an order. `limit` is set for a limit order. */
export type MarketOrderRequest = {
  readonly symbol: string;
  readonly side: 'buy' | 'sell';
  readonly kind: 'market' | 'limit';
  readonly shares: number;
  readonly limit?: number | undefined;
};

/** The words of the block, with English defaults. */
export const marketTerminalLabels = { ...blockStatusLabels };
export type BlockMarketTerminalLabels = typeof marketTerminalLabels;

/**
 * The options of `BlockMarketTerminal`: listings with a candlestick chart, a
 * watchlist and an order ticket. The caller streams the prices and holds the
 * orders; the chart's range, zoom and the ticket's fields stay inside. Web and
 * native take the same shape.
 */
export type BlockMarketTerminalOptions<M> = BlockStatusOptions<M> & {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  readonly instruments: ReadonlyArray<MarketInstrument>;
  readonly orders: ReadonlyArray<MarketOrder>;
  /** An ISO 4217 code, such as `USD`. */
  readonly currency: string;
  /** Whether prices stream; the Live switch asks to change it through `onLiveChange`. */
  readonly live: boolean;
  /** The listing it opens on. Left out, the first. */
  readonly defaultSymbol?: string | undefined;
  /** The most shares one order may ask for. Defaults to 100,000. */
  readonly maxShares?: number | undefined;
  readonly onSymbolChange?: ((symbol: string) => M | undefined) | undefined;
  readonly onLiveChange?: ((live: boolean) => M | undefined) | undefined;
  readonly onPlaceOrder?: ((order: MarketOrderRequest) => M | undefined) | undefined;
  readonly labels?: Partial<BlockMarketTerminalLabels> | undefined;
};
