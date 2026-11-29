import { connectAfterPaint, endSession, followLostDatabase } from '@repo/sync/runtime/boot';
import type { SavedPool } from '@repo/sync/runtime/boot';
import type { LocalDatabase } from '@repo/sync/types/local-database';

/** Own one connection and its session-end/database-loss listeners. Dispose before replacing the pool. */
export class ClientSession {
  private ended = false;
  private readonly disconnect: () => void;
  private readonly unfollow: () => void;
  private readonly database: LocalDatabase;
  private readonly pool: SavedPool;
  private readonly restart: () => void;
  constructor(
    database: LocalDatabase,
    pool: SavedPool,
    options: Omit<Parameters<typeof connectAfterPaint>[1], 'onSessionEnded'>,
    restart: () => void,
  ) {
    this.database = database;
    this.pool = pool;
    this.restart = restart;
    this.disconnect = connectAfterPaint(pool, {
      ...options,
      onSessionEnded: () => {
        void this.end();
      },
    });
    this.unfollow = followLostDatabase(database, pool, this.disconnect, restart);
  }
  private async end() {
    if (this.ended) {
      return;
    }
    this.ended = true;
    this.unfollow();
    await endSession(this.database, this.pool, this.disconnect);
    this.restart();
  }
  async dispose() {
    this.unfollow();
    this.disconnect();
    await this.pool.stop();
  }
}
