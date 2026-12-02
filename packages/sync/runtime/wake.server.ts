import { SqliteClient } from '@effect/sql-sqlite-bun';
import type { DrizzleDatabase } from '@repo/sync/service/database';
import { Wake } from '@repo/sync/service/wake';
import type { WakeSignal } from '@repo/sync/service/wake';
import { Effect, Layer, PubSub, Stream } from 'effect';

type Envelope = { readonly from: string; readonly signal: WakeSignal };

/** Shared in-process wake bus per SqliteClient instance, so multiple Wake layers over one DB hear each other. */
const buses = new WeakMap<object, PubSub.PubSub<Envelope>>();

/** Pending signals queued during an open Drizzle transaction, flushed only when the transaction commits. */
const pendingByTx = new WeakMap<
  object,
  Array<{ readonly client: object; readonly envelope: Envelope }>
>();

function busFor(client: object): Effect.Effect<PubSub.PubSub<Envelope>> {
  return Effect.gen(function* () {
    const existing = buses.get(client);
    if (existing) {
      return existing;
    }
    const created = yield* PubSub.unbounded<Envelope>();
    buses.set(client, created);
    return created;
  });
}

/**
 * Wraps `db.transaction` so signals queued with `sendOnCommit(tx, signal)` are
 * published to the `SqliteClient` wake bus only after the transaction commits,
 * and discarded if the transaction rolls back.
 */
type DrizzleTx = Parameters<Parameters<DrizzleDatabase['transaction']>[0]>[0];

export function withCommitWake(db: DrizzleDatabase, client: object): DrizzleDatabase {
  const originalTransaction = db.transaction.bind(db);
  const wrappedTransaction: DrizzleDatabase['transaction'] = <A, E, R>(
    run: (tx: DrizzleTx) => Effect.Effect<A, E, R>,
  ) =>
    Effect.gen(function* () {
      let captured: object | undefined;
      const result = yield* originalTransaction((tx) => {
        captured = tx;
        pendingByTx.set(tx, []);
        return run(tx);
      });
      const queued = captured ? pendingByTx.get(captured) : undefined;
      if (captured) {
        pendingByTx.delete(captured);
      }
      if (queued && queued.length > 0) {
        const bus = yield* busFor(client);
        for (const item of queued) {
          yield* PubSub.publish(bus, item.envelope);
        }
      }
      return result;
    });
  return new Proxy(db, {
    get(target, prop, receiver) {
      if (prop === 'transaction') {
        return wrappedTransaction;
      }
      const value: unknown = Reflect.get(target, prop, receiver);
      return typeof value === 'function' ? value.bind(target) : value;
    },
  });
}

/**
 * In-process wake over a `SqliteClient`. Each Wake layer gets its own ID and
 * drops signals that it sent itself, while other Wake layers over the same
 * client (for example two API instances in one test process) receive them.
 * Signals passed to `sendOnCommit` publish only when the transaction commits.
 */
export const WakeSqlite = Layer.effect(Wake)(
  Effect.gen(function* () {
    const client = yield* SqliteClient.SqliteClient;
    const bus = yield* busFor(client);
    const self = crypto.randomUUID();
    const heard = yield* PubSub.unbounded<WakeSignal>();
    yield* PubSub.publish(heard, { kind: 'listening' });
    yield* Stream.runForEach(Stream.fromPubSub(bus), ({ from, signal }) =>
      from === self ? Effect.void : PubSub.publish(heard, signal),
    ).pipe(Effect.forkScoped);
    return Wake.of({
      send: (signal) => PubSub.publish(bus, { from: self, signal }).pipe(Effect.asVoid),
      sendOnCommit: (tx, signal) =>
        Effect.suspend(() => {
          const queue = pendingByTx.get(tx);
          if (queue) {
            queue.push({ client, envelope: { from: self, signal } });
            return Effect.void;
          }
          return PubSub.publish(bus, { from: self, signal }).pipe(Effect.asVoid);
        }),
      signals: Stream.fromPubSub(heard),
    });
  }),
);
