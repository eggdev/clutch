import type { Replayable } from '@repo/sync/contract/command';
import { withoutLocalChange } from '@repo/sync/contract/define';
import type { Contract } from '@repo/sync/contract/define';
import type { Stamps } from '@repo/sync/contract/fields';
import { createPool } from '@repo/sync/runtime/pool';
import type { Pool } from '@repo/sync/runtime/pool';
import { consoleReport } from '@repo/sync/runtime/pool-doors';
import type { Report } from '@repo/sync/runtime/pool-doors';
import type { LocalDatabase, WaitingRow } from '@repo/sync/types/local-database';
import { Data, Deferred, Duration, Effect, Fiber, Queue, Schedule } from 'effect';

/** The actor of a waiting row as one string, empty for a row with no actor. */
const actorOf = ({ actor }: WaitingRow) =>
  actor ? `${actor.userId}\u0000${actor.organizationId}` : '';

/**
 * The waiting transactions to add and to delete: each one in the queue that
 * the database does not hold for this tab, or holds with another actor, such
 * as a row that took the confirmed actor, and each one that this tab holds
 * and that left its queue. `held` maps each row of this tab to its actor.
 */
function queueChanges(
  queue: ReadonlyArray<WaitingRow>,
  held: ReadonlyMap<string, string>,
): { readonly add: ReadonlyArray<WaitingRow>; readonly done: ReadonlyArray<string> } {
  const queued = new Set(queue.map(({ id }) => id));
  return {
    add: queue.filter((row) => held.get(row.id) !== actorOf(row)),
    done: [...held.keys()].filter((id) => !queued.has(id)),
  };
}

/** The first wait after a failed save, in milliseconds. Each wait after it is twice as long. */
const firstWait = 200;
/** The longest wait between two saves that fail, in milliseconds. */
const longestWait = 10_000;
/** The saves that fail in a row before the pool makes room, also with no sign of a full device. */
const failuresBeforeRoom = 3;

const couldNotSave =
  'This device could not save the last change. The change stays on this screen, and the next change saves again.';
const madeRoom =
  'This device could not save, so the app removed its saved copy of the server data to make room, and nothing you did is lost.';

/**
 * Whether a failed save says that the device is full. IndexedDB names the
 * error `QuotaExceededError`, and SQLite says it in its message.
 */
function isQuotaError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) {
    return false;
  }
  const message: unknown = Reflect.get(error, 'message');
  return (
    Reflect.get(error, 'name') === 'QuotaExceededError' ||
    (typeof message === 'string' && /SQLITE_FULL|disk is full/iu.test(message))
  );
}

export class PoolLoadError extends Data.TaggedError('PoolLoadError')<{
  readonly cause: unknown;
}> {
  override get message() {
    return this.cause instanceof Error ? this.cause.message : String(this.cause);
  }
}

/** The object pool of the app, and the stop of its saves. */
export type SavedPool = Pool & {
  /**
   * Stops the saves of this pool. It detaches the save listener and waits
   * for a save that runs. After it, no change of this pool reaches the local
   * database. A session end calls it before it clears the database.
   */
  readonly stop: Effect.Effect<void>;
};

/**
 * Loads the object pool from the local database before the first paint. Each
 * change to the pool is written back: the records that changed and the sync
 * position, and the waiting transactions that this tab added or finished.
 * Only the tab that the database names as the writer writes the confirmed
 * records. Contract field validation uses the shared Effect schemas.
 *
 * `contracts` lists each contract of the app. A command of one of them that
 * shows at once and has no local change in `changes` stops the app here, at
 * its start, so no screen runs a command that would show nothing.
 *
 * `stamps` is where a new ID and the time come from on this platform. The
 * web leaves it out and gets `crypto.randomUUID` and the device clock. A
 * native app supplies its platform ID generator explicitly.
 *
 * `report` receives each sentence about a saved copy that does not fit this
 * build, and about a change that the device could not save. The web leaves it
 * out and gets the console.
 *
 * `wait` is how a save waits after a failure. The app leaves it out and gets
 * a timer. A test passes waits that it ends itself.
 *
 * The waiting transactions are what a device must never lose, and the
 * confirmed records are a cache of the server. So a save that fails with a
 * full device, or `failuresBeforeRoom` saves that fail in a row, make room:
 * the database drops its confirmed records and keeps the waiting ones.
 */
export function loadPool(
  database: LocalDatabase,
  changes: ReadonlyArray<Replayable>,
  contracts: ReadonlyArray<Contract>,
  stamps?: Stamps,
  report?: Report,
  wait?: (ms: number) => Promise<void>,
) {
  return Effect.gen(function* () {
    const missing = withoutLocalChange(contracts, changes);
    if (missing.length) {
      return yield* Effect.fail(
        new PoolLoadError({
          cause: new Error(
            `The app gives the object pool no local change for: ${missing.join(', ')}. Add the local changes of each contract to its \`commands\` list.`,
          ),
        }),
      );
    }
    const pool = createPool(
      changes,
      {
        records: contracts.flatMap((contract) => contract.records),
        commands: contracts.flatMap((contract) => contract.commands),
      },
      { ...(stamps ? { stamps } : {}), ...(report ? { report } : {}) },
    );
    // A tab that writes before its read reads the newest saved state, so it
    // writes only what changes after it. A tab that becomes the writer later
    // writes its whole confirmed state once.
    let writer = database.isWriter();
    const state = yield* Effect.tryPromise({
      try: () => database.read(),
      catch: (cause) => new PoolLoadError({ cause }),
    });
    if (state) {
      yield* Effect.try({
        try: () => pool.load(state),
        catch: (cause) => new PoolLoadError({ cause }),
      });
    }
    // The waiting transactions of this tab in the database: each one that it
    // loaded, and each one that it added since. A tab deletes only these.
    let held = new Map(state?.pending.map((row) => [row.id, actorOf(row)]));
    // One save at a time, and always the newest state. A save that fails is
    // reported once, and the next attempt waits, longer each time, then saves
    // every record. A full device drops its confirmed cache to make room.
    const tell = report ?? consoleReport;
    const retryWait = Schedule.min([Schedule.exponential(firstWait), Schedule.spaced(longestWait)]);
    let failures = 0;
    let roomMade = false;
    let everything = false;
    let stopped = false;
    // The first save spends a session-end mark after loading its surviving queue.
    let afterLoad = true;

    const started = yield* Deferred.make<null>();
    const saves = Effect.gen(function* () {
      const signals = yield* Queue.dropping<true>(1);
      const signal = () => {
        if (!stopped) {
          Queue.offerUnsafe(signals, true);
        }
      };
      yield* Effect.acquireRelease(
        Effect.sync(() => pool.onChange(signal)),
        (detach) => Effect.sync(detach),
      );
      yield* Effect.promise(() => database.writer).pipe(
        Effect.tap(() =>
          Effect.sync(() => {
            if (!writer) {
              writer = true;
              everything = true;
              signal();
            }
          }),
        ),
        Effect.forkChild,
      );
      signal();

      const save = Effect.gen(function* () {
        const nextWait = yield* Schedule.toStep(retryWait);
        const attempt = Effect.gen(function* () {
          if (stopped) {
            return false;
          }
          const confirmed = writer && !roomMade ? pool.confirmedChanges(everything) : undefined;
          everything &&= !confirmed;
          const { add, done } = queueChanges(pool.queue(), held);
          const startSave = afterLoad;
          if (!confirmed && !startSave && add.length === 0 && done.length === 0) {
            return false;
          }
          return yield* Effect.tryPromise(() => {
            Deferred.doneUnsafe(started, Effect.succeed(null));
            return database.save({
              ...(confirmed ? { confirmed } : {}),
              add,
              done,
              ...(startSave ? { afterLoad: true } : {}),
            });
          }).pipe(
            // Closing the scope cancels waits, but must await the database commit
            // before session cleanup can clear it.
            Effect.uninterruptible,
            Effect.matchEffect({
              onSuccess: (result) =>
                Effect.sync(() => {
                  if (result === 'cleared') {
                    stopped = true;
                    return false;
                  }
                  afterLoad = false;
                  held = new Map([
                    ...held,
                    ...add.map((row): [string, string] => [row.id, actorOf(row)]),
                  ]);
                  for (const id of done) {
                    held.delete(id);
                  }
                  failures = 0;
                  return false;
                }),
              onFailure: (failure) =>
                Effect.gen(function* () {
                  if (stopped) {
                    return false;
                  }
                  everything = true;
                  failures += 1;
                  if (failures === 1) {
                    tell(couldNotSave);
                  }
                  if (
                    !roomMade &&
                    (isQuotaError(failure.cause) || failures >= failuresBeforeRoom)
                  ) {
                    const room = yield* Effect.tryPromise(() => database.makeRoom()).pipe(
                      Effect.uninterruptible,
                      Effect.catch(() => Effect.succeed(null)),
                    );
                    if (room === 'cleared') {
                      stopped = true;
                      return false;
                    }
                    if (room !== null) {
                      roomMade = true;
                      tell(madeRoom);
                      return true;
                    }
                  }
                  if (stopped) {
                    return false;
                  }
                  const [, delay] = yield* nextWait(0, null);
                  yield* wait
                    ? Effect.promise(() => wait(Duration.toMillis(delay)))
                    : Effect.sleep(delay);
                  return !stopped;
                }),
            }),
          );
        });
        yield* attempt.pipe(Effect.repeat({ while: (retry) => retry }));
      });
      yield* Effect.forever(
        Queue.take(signals).pipe(Effect.andThen(save.pipe(Effect.ignoreCause))),
      );
    }).pipe(Effect.scoped);
    const fiber = yield* Effect.forkScoped(saves);
    yield* Deferred.await(started);
    const stop = Effect.sync(() => {
      stopped = true;
    }).pipe(Effect.andThen(Fiber.interrupt(fiber)));
    yield* Effect.addFinalizer(() => stop);
    return Object.assign(pool, { stop });
  });
}
