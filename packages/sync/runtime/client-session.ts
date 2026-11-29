import { connectAfterPaint, endSession, followLostDatabase } from '@repo/sync/runtime/boot';
import type { SavedPool } from '@repo/sync/runtime/boot';
import type { LocalDatabase } from '@repo/sync/types/local-database';
import { Deferred, Effect } from 'effect';

/** Signal termination first: the host unmounts writable views before clearing storage. */
export class ClientSession {
  private readonly termination = Deferred.makeUnsafe<null>();
  readonly ended = Deferred.await(this.termination);
  private readonly disconnect: () => void;
  private readonly unfollow: () => void;
  private readonly database: LocalDatabase;
  private readonly pool: SavedPool;
  constructor(
    database: LocalDatabase,
    pool: SavedPool,
    options: Omit<Parameters<typeof connectAfterPaint>[1], 'onSessionEnded'>,
    restart: () => void,
  ) {
    this.database = database;
    this.pool = pool;
    this.disconnect = connectAfterPaint(pool, {
      ...options,
      onSessionEnded: () => Effect.runSync(Deferred.succeed(this.termination, null)),
    });
    this.unfollow = followLostDatabase(database, pool, this.disconnect, restart);
  }
  async clear() {
    this.unfollow();
    await endSession(this.database, this.pool, this.disconnect);
  }
  async dispose() {
    this.unfollow();
    this.disconnect();
    await this.pool.stop();
  }
}
