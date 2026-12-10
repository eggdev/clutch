/** The options of `BlockModelArena`. Web and native take the same shape. */
export type BlockModelArenaOptions = {
  /** Tells two cards in one view apart. */
  readonly key?: string | undefined;
  readonly className?: string | undefined;
  /** Average milliseconds between streamed words (default 46). */
  readonly wordMs?: number | undefined;
};
