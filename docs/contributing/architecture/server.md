# Server

How server code is written. All server code uses Effect 4. The API app,
`apps/api`, runs on Bun and serves the sync protocol over one WebSocket.

| Question                             | Answer                                                                                 |
| ------------------------------------ | -------------------------------------------------------------------------------------- |
| Which language does server code use? | Effect, from the `effect` package, version 4.2.0                                       |
| How is a service declared?           | `Context.Service<Self, Shape>()('package/Name')`, in `service/`                        |
| How is a service built?              | A Layer: `Layer.succeed(Tag)(value)` or `Layer.effect(Tag)(effect)`                    |
| Who selects each Layer?              | The composition root, `apps/api/src/main.ts`                                           |
| Who runs an Effect?                  | Only an edge: `runtime/`, an app or a test                                             |
| How does code fail?                  | With a tagged error, `Schema.TaggedError`                                              |
| How does code read configuration?    | Effect `Config`, in `config/`                                                          |
| Which database runs?                 | SQLite through Bun and Effect SQL (`DATABASE_PATH`, defaulting to `.data/app.sqlite`). |

## Services and Layers

A service is the interface of one area of the product. Its Live Layer uses the real
vendor, and its Test Layer uses a fake. Both satisfy the same service, so a
change of vendor is a new Layer and one line in the composition root. See
[generic platform](../../principles/generic-platform.md).

```ts
export class Actors extends Context.Service<
  Actors,
  { readonly fromHeaders: (headers: RequestHeaders) => Effect.Effect<Actor> }
>()('identity/Actors') {}
```

`packages/identity` shows the pattern. `service/actors.ts` declares the
service. `runtime/dev.server.ts` builds it from `config/dev.ts`, and
`testing/actor.ts` builds it for tests. The sync server asks it for the actor
of each socket and each call. A Layer that finds no session dies with
`SessionEnded`, from `packages/sync/types/session-ended.ts`. The sync server
then closes the socket with code 4401, at the upgrade and at each later call
on the open socket. Each other failure is a server fault.

## Services in a server change

A server change may use a service only if the service is transaction-safe.
Such a service reads and writes only the transaction that it is given, so a
rollback undoes all of its work.

- A transaction-safe service has `[transactionSafe]: true` in its shape. The
  mark is in `packages/sync/service/transaction-safe.ts`.
- The registry grants the mark. List the service key under `transactionSafe`
  of its package in
  [`primitives.yaml`](./primitives.yaml). `check-transaction-safe` rejects a
  marked service that the registry does not list. A grant is a new escape
  hatch, so agent review gives it an `owner` finding.
- `serverChange` accepts only marked services. A vendor service has no
  mark, so a server change that uses one fails the typecheck.
  `packages/sync/commands/server-change.server.test.ts` proves it.
- `SyncServer` needs the services of every server change, so the composition
  root must provide each one. A missing one fails the typecheck of the app.
- A vendor call goes in a job, which runs after the commit. See
  [jobs and the outbox](#jobs-and-the-outbox).

Each server change also declares its access rule. See
[one door for each write](./authorization.md#one-door-for-each-write).

## Edges and errors

- Only an edge calls `Effect.runPromise`, `runSync`, `runFork` or their
  relatives. The `repo-effect/run-at-edges` lint rule enforces it.
- `service/` and `.server.ts` files in a `type:package` package never `throw`,
  use `async` or call `new Promise`. The `repo-effect/tagged-errors` rule
  enforces it.
- An error is a `Schema.TaggedError`. Handle one with `Effect.catchTag` or
  `Effect.matchEffect`.
- A server half refuses a transaction with `refuse(code, reason)` from its run
  context. The code must be one that its command declares, or a built-in one. The sync
  server rolls the database transaction back and tells the client the code and
  the reason. See [refusal codes](./contract.md#refusal-codes).

## Configuration

Effect `Config` reads each environment variable. A `Config` is an Effect, so a
Layer reads it when it builds. Use `Config.String`, `Config.Port`,
`Config.option` and `Config.withDefault`. Each package reads its own keys in
`config/`. See [environment variables](../setup/environment-variables.md).

## Database

| Part       | Where                                                     |
| ---------- | --------------------------------------------------------- |
| Service    | `Database` in `packages/sync/service/database.ts`         |
| Drivers    | `packages/sync/runtime/database.server.ts`                |
| Tables     | `repo/schema.ts` of each package                          |
| Queries    | `repo/` of each package                                   |
| Migrations | `repo/migrations/` of each package, run in order at start |

- Effect SQL (`effect/sql` and `@effect/sql-sqlite-bun`) runs every query and
  migration. `repo/schema.ts` defines the typed row `Schema` decoders, and
  `repo/migrations/<NNNN>_<name>.sql` holds the numbered SQLite migrations.
- `DatabaseSqlite` opens the SQLite database at `DATABASE_PATH` (default
  `.data/app.sqlite`, or `:memory:` in tests), in WAL mode with a 5 s busy
  timeout. Both local development and single-node deploys need no external
  database server.
- All table definitions and SQL queries stay inside private `repo/` folders, so
  a project that later needs multi-instance Postgres swaps only `repo/`,
  `database.server.ts` and `wake.server.ts`.
- A repo maps each row to its public record. A record type comes from the
  contract, never from a table. A round-trip test proves the mapping.
- A write returns the row that the database holds. It ends with
  `RETURNING` and `storedRow` from `packages/sync/service/stored-row.ts`.
  When no row comes back, it fails with `RowNotStored`. It never returns its
  input. The `no-made-up-rows` ratchet fails a new `?? row` in a repo.
- `apps/api/src/server.ts` runs each package's migrations before the server
  takes a request. See [migrations](../setup/migrations.md).

## Sync server

`SyncServer` in `packages/sync/runtime/server.server.ts` serves `SyncRpcs`
over a WebSocket at `/sync`. It uses `RpcServer.layerHttp` with the websocket
protocol, inside `HttpRouter.serve`, with `RpcSerialization.layerJson`.
`BunHttpServer.layer` gives the HTTP server, and `BunHttpServer.layerTest`
gives one for tests.

`SyncServer(serverChanges, contracts)` takes the server change of each command,
and the contracts that the app serves. It stops at start when a command of a
listed contract has no server change. `serverOf(packages)` gives both lists from
`apps/api/src/packages.ts`. Each package lists its server changes in
`runtime/server.server.ts`. The event log and the flow of a write are on the
[local-first sync page](./local-first-sync.md).

## The event log

`eventLog(contracts)` in `packages/sync/service/event-log.ts` is the door that every change passes before a client gets it. Each commit checks its changes against the contracts that the server serves. A change of a model that no contract declares stops the commit. An upsert whose data does not fit its record also stops it, and the error names the fields that do not fit. A delete checks only its model. A failed check dies inside the transaction, so no event is appended. `packages/sync/service/event-log.test.ts` tests each rule.

A commit first looks for its transaction ID, so a transaction that a client sends again applies once. `findTransaction` in `packages/sync/repo/events.ts` reads the log and `sync_transactions` in one statement. The trim moves the transaction ID of each event that it deletes to `sync_transactions`, so the proof outlives the event. Those rows are never dropped; see [the size of the log](./local-first-sync.md#the-size-of-the-log). `packages/sync/jobs/trim-log.test.ts` and `apps/api/src/trimmed-log.test.ts` hold this.

`settle` in `packages/sync/service/settle.ts` runs each transaction through its server change and the log. A failure of the database that passes runs the change again, up to 5 times, with a wait that grows from 20 ms. Such a failure is a busy SQLite database (`SQLITE_BUSY`, `SQLITE_LOCKED`), a serialization failure (`40001`), a deadlock (`40P01`), a lock error (`55P03`), or a dropped connection. Any other failure runs the change once more, and a defect runs it once. `passingFailure` reads the reason and error code on Effect's `SqlError` through each layer. When the runs of a failure that passes are spent, the write is untried. The client keeps it and sends it again, and the server applies a transaction once. When the run of any other failure is spent, a database that answers makes the failure final. A database that does not answer leaves the write untried. `packages/sync/service/settle.test.ts` and `settle-errors.test.ts` hold this.

`Push` refuses a list of more than `transactionsPerPush` (100) transactions before it runs any of them. The client sends at most that many, so only a broken or hostile client meets the refusal. `apps/api/src/push-limit.test.ts` holds this.

The sync server keeps a queue of accepted sync IDs for the open `Pull` of each RPC client. After a `Push`, each accepted transaction goes into the queue of the same client. The feed of that `Pull` then sends an empty delta at that sync ID, once it sent each event before it. Only the sender gets it. Each `Pull` past sync ID 0 also ends its backlog with an empty delta at the head of the log. It sends it after the check for a trim, and only when the client is not there already. So a transaction accepted while no `Pull` of its client was open stops waiting at the next `Pull`.

`Load` asks the newest `Pull` of the same RPC client to load a group. A second `Pull` on one socket can start before the cleanup of the first one runs. The server does not wait for the cleanup of a pull that the client interrupts. So each `Pull` owns its entry in the map of `Load` queues and in the map of accepted sync IDs. Its cleanup removes only its own entries. `apps/api/src/second-pull.test.ts` holds this.

A load reads the snapshot of a group from `sync_records`, not the history of the log. The snapshot holds the last change of each live record, in pages by the record key. See [the protocol](./local-first-sync.md).

## Wake and live signals

`Wake` in `packages/sync/service/wake.ts` carries commit and sign-out signals between event logs and active sync sessions.

- `WakeSqlite` shares one in-process `PubSub` per SQLite database handle. `sendOnCommit` registers the publish with Effect SQL's `tx.afterCommit`, so signals go out only after SQLite commits and drop on rollback.
- Each event log keeps one reader for each organization that a connection follows. A wake makes the reader read events after its mark in sync ID order. Each client receives every delta in order and drops none.
- A new reader reads the head of the log first, and its mark starts there. A connection gets the reader only after that read, so no event falls between the backlog and the live feed. A reader whose head read fails leaves the process, each connection that waited for it fails, and its client connects again. `packages/sync/service/live-start.test.ts` holds this.
- `Sessions.end` closes the user's sockets in its own process with code 4401. It then publishes `end` on `Wake` so sibling servers sharing the wake close them too.
- Each reader with a connection also rereads the log every 30 seconds (`rereadInterval` in `packages/sync/service/event-log.ts`), logging a warning if it finds unannounced events.
- `packages/sync/service/live.test.ts`, `apps/api/src/processes.test.ts` and `packages/sync/runtime/wake.server.test.ts` verify two event logs and two API instances sharing one SQLite database, commit-only delivery, lost signals and sign-out socket close.
- Single-node SQLite runs in one process. A project that outgrows single-node SQLite replaces `DatabaseSqlite` and `WakeSqlite` with a Postgres driver and `LISTEN`/`NOTIFY` wake without changing contracts, commands or UI.

One limit stays. `fillRecords` in `packages/sync/repo/events.ts` fills `sync_records` from the log only while the table is empty. During a rolling deploy from a build before that table, an older process can still write events without their record state. The fill then never sees those events. Deploy that change with every process stopped, or run the fill again by hand.

## Jobs and the outbox

A job does slow or outside work after a commit, such as a vendor call or a
count over many rows. `packages/sync/service/jobs.ts` defines the parts.

| Part             | What it does                                                                                   |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| `job`            | Declares a job in the package contract: its name and the fields of its payload                 |
| `defineJob`      | Gives the code of a declared job: its `run`, with the payload type of the declaration          |
| `Outbox.enqueue` | Writes a job in the transaction it is given, so the job exists only if the transaction commits |
| `JobRunner`      | Claims due jobs after the commit and runs them. The server app starts it                       |
| `defineSchedule` | Asks for a job at each interval                                                                |

- `Outbox` is transaction-safe, so a server change may use it.
- A job may use any service, a vendor service too. It runs outside the
  transaction of the change that asked for it.
- The job ID makes a repeated request do nothing new. Choose an ID from the
  thing that the job is about, such as `notes/count:<note ID>`.
- A failed job runs again after 1 s, 2 s, 4 s and so on, up to five minutes.
  After five attempts it stays `failed`, with its error in `last_error`.
- The runner claims due jobs inside an atomic SQLite write transaction (`BEGIN IMMEDIATE` + `UPDATE ... RETURNING`), so two callers never claim the same job. A claimed job stays locked for five minutes. A server that stops frees its jobs when the lock ends.
- `run` must be safe to repeat, because a job can run again after a failure.
- `context.commit` writes records as the system actor, keyed by the job ID.
  Each client of their sync groups gets a delta.
- Each package declares its jobs in its contract, and lists their code in the
  `jobs` of `runtime/server.server.ts`. `serverOf` gives the list to `JobRunner`,
  with the contracts.
- `JobRunner` stops at start when a contract declares a job that no list
  lists. `packages/sync/runtime/job-runner.test.ts` tests it.
- Each interval of a schedule has one job ID, so two servers run it once.
  `sync/sweep-jobs` deletes done jobs after seven days, once an hour.
  `sync/trim-log` trims the event log once an hour, when
  `SYNC_LOG_KEEP_DAYS` is set. Without it, the job does nothing. See
  [the size of the log](./local-first-sync.md#the-size-of-the-log).

`packages/notes/jobs/count-notes.ts` shows the pattern. `create-note.server.ts`
asks for it in its transaction, and the job commits the note count of the
space.

## Application workflows

Application workflows live in `packages/<pkg>/workflows/` and run on SQLite and `Outbox`.
They remain decoupled from `factory/workflows/` while sharing the same LemmaScript `*.machine.ts` proof gate.

| Part                        | What it does                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| `workflow`                  | Declares a workflow from one pure `*.machine.ts` kernel in `packages/sync/contract/workflow.ts` |
| `defineWorkflowEffects`     | Binds exhaustive typed Effect handlers to the workflow's outbox job                             |
| `stepWorkflowInTransaction` | Applies one idempotent transition inside an existing SQLite transaction                         |
| `applyWorkflowEvent`        | Commits workflow state, deduplication, outbox jobs and synced state atomically                  |
| `workflowStateStream`       | Streams live synced `WorkflowState` records in Effect UI from `packages/sync/ui/workflows.ts`   |

- State persistence (`sync_workflow_states`), event deduplication (`sync_workflow_events`), outbox jobs and the synced `WorkflowState` commit share one SQLite transaction.
- Replaying an already-processed `eventId` is a no-op with zero duplicate outbox jobs or sync events.
- Illegal transitions and terminal exits fail with `IllegalWorkflowTransition` and roll back the transaction.
- `mise exec -- bun nx g @tools/generators:app-workflow <pkg> <name>` scaffolds the machine, Dafny proofs, `.server.ts` handlers and synced UI query.
- `packages/sync/service/workflows.test.ts` proves durable execution, idempotency, rollback, tenant isolation and live client sync.

## System writes, routes and webhooks

Code that is not a command writes through `commitAsSystem` in
`packages/sync/service/system-write.ts`. No person acts, so no access rule
runs. The `key` must be the same for each repeat of one outside event, so the
event log commits it once.

A package declares its HTTP routes in its contract, with `route` from
`packages/sync/contract/route.ts`. Its code is `defineRoute` in
`runtime/routes.server.ts`, and the `routes` of `runtime/server.server.ts` list the
code. `HttpRoutes` adds the list to the router of the server app, with the contracts. A route that fails
answers 500. `HttpRoutes` stops at start when a contract declares a route that
no list lists. `packages/sync/runtime/http-routes.server.test.ts` tests it.

A webhook follows four steps. `packages/notes/runtime/routes.server.ts` shows
them in the note import route.

1. Check the signature of the raw body through a service, such as
   `WebhookSignature`.
2. Decode the body with a schema. A body that does not decode gets 400.
3. Commit with `commitAsSystem`, keyed by the sender's event ID.
4. Ask for a job for slow or outside work, in the same transaction.

## Add a package with server code

1. Run `mise exec -- bun nx g @tools/generators:package <name>
   --sections=contract,commands,repo,runtime --record=<record>
   --group=<group>`. It declares the first record in the contract, and it
   writes `runtime/server.server.ts` with the migrations. `nx sync` then adds
   the package to each app's list.
2. Add a command with the `command` generator. It declares the command in the
   contract and registers the server change. See the
   [contract page](./contract.md#change-a-contract).
   Add a job with `mise exec -- bun nx g @tools/generators:job <name> <job>`.
   It registers the job in the package's `runtime/server.server.ts`.
3. Add a numbered `<NNNN>_<name>.sql` migration under `repo/migrations/` after
   each table change, and update the `Schema` decoders in `repo/schema.ts`.

## Tests of the whole API

The tests in `apps/api/src` run the whole API on a test HTTP server. `testApi`
in `apps/api/src/test/socket.ts` builds it. They drive the engine through
access and through the probe package in `apps/api/src/test/probe.ts`, which
only tests use. The probe has what access lacks. It has a record in a
space group, a command that shows at once, a write and a read tool, a route
and a job. `api(database, [probeServer])` adds it to the API's own packages.
The public-mode tests spawn `apps/api/src/test/probe-main.ts`, which runs
`launch([probeServer])` from `main.ts`, so a real process offers the probe's
tools. So these tests keep their coverage when kickoff replaces the notes
example. A product
package tests its own commands, jobs and routes in its package.

## What to read when changing it

- `apps/api/src/main.ts` and `apps/api/src/server.ts`
- `packages/sync/service/event-log.ts` and `packages/sync/runtime/server.server.ts`
- `packages/sync/commands/server-change.server.ts`, which builds each server half
- [Contract](./contract.md)
- [Lint rules for Effect code](../setup/lint-rules.md#effect-code)
- [API errors](./api-errors.md)
