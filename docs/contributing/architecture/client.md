# Client

The web and native apps share Effect services and feature state transitions.
Each platform owns its views, router host and device integration.
The [application owner](./application.md) composes one scoped runtime over those adapters.

| Question             | Answer                                                 |
| -------------------- | ------------------------------------------------------ |
| Which framework?     | Effect UI over Effect 4                                |
| Web entry            | `apps/web/src/main.ts`, Vite and the HTML host         |
| Native entry         | `apps/native/src/main.ts`, Expo, Metro and Fabric      |
| Shared feature logic | `features/notes/model/` and `features/notes/gate.ts`   |
| Reads                | `Query.StreamService` watching the durable object pool |
| Writes               | `Command.Service` calls the pool through `ClientSync`  |
| Persistent data      | IndexedDB on web and op-sqlite on native               |
| Reusable views       | `packages/design-system/ui/web.ts` and `native.ts`     |

## One shape on both hosts

Each host has the same parts, and each part has one owner:

- `apps/<host>/src/main.ts` mounts the app root on its host. It passes the host's failure screen to `clientLifetime`, and defines no component.
- `apps/<host>/lib/start.ts` gives `ClientApplication.layer` the storage, endpoint and device configuration of the host.
- `apps/<host>/src/app.ts` composes routes, reports and navigation. It renders the pages of each feature and holds no feature copy.
- `features/<name>/web/` and `native/` hold the pages and views of a feature. Its `model/` holds what both views share.
- `packages/application/ui/client.ts` builds the application, mounts the root and shows `StartFailure` until the person retries.
- `packages/application/ui/start-failure.ts` defines that screen once. `web.ts` and `native.ts` beside it render it.
- The design system exports the same components with the same options on both hosts. `options.ts` types the options.

Native components read their palette from `NativeThemeProvider`. So a component that renders them lists `nativeThemeReads` in its `reads`, and no call site passes colors.
Web components take their colors from `theme.css`.

## Components and services

Define props, Models and Messages with Schema. Keep `init`, `update` and
`view` pure. Commands own writes; keyed Subscriptions own ongoing work.
Services are supplied with Layers. Only composition roots and tests run an
Effect. Read the guide shipped with the installed Effect release before
changing a component; preview APIs can change between releases.

A feature's `model/` exports its definition and its `init` and `update` as
one logic object, and each host spreads that object into its own `make`. Write
each update handler as a function whose `$` has the type
`Update<typeof Def>` from `packages/application/ui/update.ts`. Read the
message type from the schema, as in `typeof NotesMessage.cases.UpdatedTitle.Type`.
Do not export a handler made with `Def.update(...)`. Its type names an Effect
UI interface that is not exported, so the declaration build fails. The purity
lint treats any function with an `Update` first parameter as an update handler.
`Def.logic(...)` cannot replace this pattern, because a host cannot add
`reads`, and native views read `nativeThemeReads`.

The Model holds interaction state. Fetched records stay in queries, and
durable records and queued changes stay in the object pool. Do not copy
query results into a Model or use the query cache as persistent storage.

## Reading records

`ClientSync` exposes the client boundary of the existing pool. The stream
adapter subscribes before its first snapshot and unsubscribes when its
Scope closes. Unchanged snapshots are suppressed. ID queries watch a model;
row queries watch one record. A rename keeps the ID array and unaffected
rows stable. Each row component has its own query and a stable key.

`NoteIds`, `Note`, `Space`, `MembershipIds` and `SpaceNoteCount` provide
typed stream queries. Their Layers capture `ClientSync` once. An idle query
releases its subscription immediately. The pool remains alive at the app
root, so leaving a page never deletes queued work.

## Pending writes

Local commands update the pool optimistically. Server-waiting commands keep
their transaction ID in the control's Model. `PendingTransaction` watches
that ID until a delta or refusal settles it. The control stays disabled
while its command runs or its transaction remains pending. `LastRejection`
provides the reason displayed by the screen. IDs and times continue to be
stamped by the pool, never by a view.

## Routes and gates

The shared application declares Schema-typed routes in `packages/application/ui/routes.ts`. Web uses
`BrowserRouter`; native uses `NativeRouter` and the kit's stack, slide and
swipe-back support. The notes page is loaded lazily on web.

On native, `routed` in `apps/native/src/app.ts` provides the Router around the
mount and the wait after it. The Router's Layer lives as long as the effect it
is provided to, and the mount returns once the root is up. A Router provided to
the mount alone still pushes. But it hears no history pop, so the header's Back
and the iOS edge swipe do nothing ([CL-973](../../../.clutch/issues/CL-973.md)).
The header shows Back while the stack can go back, and nothing on Home.

A feature's gate settles its data requirements before navigating.
`OpenNotes` loads the selected group, with a three-second offline timeout,
then navigates. The one-gate rule applies to both app route files and to
HTML builder links. No screen starts its own network connection or writes
device storage.

## Profiles

The starter ships separate web and iOS apps. Android remains an explicit
project choice. React is a peer of React Native in the native app; application
views use Fabric through Effect UI and import no React renderer or hooks.
The backend stays on Effect, with the same RPC contracts and storage format.

## Local database

The sync engine keeps its state on the device through one seam,
`LocalDatabase` in `packages/sync/types/local-database.ts`. It keeps three
kinds of rows: one for each confirmed record, one for each waiting
transaction, and one for the sync position. A deleted record keeps a row
with no record, so the pool remembers the sync ID of the delete. The sync position is the last
sync ID, the loaded groups, `leftOutBy` and the actor that the copy belongs
to. `read` joins the rows into one state. `save` writes one change in one database transaction. `clear` removes
every row, and writes a new generation of the database. See
[the end of a session](#the-end-of-a-session).

A save holds the records that changed since the last save, the records that
were deleted, and the sync position. So one delta writes only the records
that it changed. After the pool drops its confirmed records, or after a save
fails, the next save replaces every record. See
[a device that cannot save](#a-device-that-cannot-save).

A save writes no record that is in no loaded group, such as a record of a
page whose group is still loading. It removes the row of such a record, and
writes the record once its group loads. So the device never keeps part of a
load that was cut off. See
[load functions](./local-first-sync.md#load-functions).

### A device that cannot save

The waiting transactions are what a device must never lose. The confirmed
records are a cache of the server. `loadPool` in
`packages/sync/runtime/boot.ts` holds this rule:

- A save that fails is reported once. The next attempt waits 200 ms, then
  twice as long each time, up to 10 seconds. A change while it waits starts
  no other attempt: the next attempt saves the newest state. A save that works ends the run of failures. So a single failure costs one wait, and the save after it works.
- A save that fails with a full device, or the third save that fails in a
  row, makes room. `makeRoom` drops every confirmed record and sets the saved
  position to sync ID 0 in one database transaction. It keeps each waiting
  transaction, the actor, the generation and the mark of a session end.
- When that cannot be written either, the IndexedDB adapter deletes the
  database, creates it again, and writes the waiting transactions into it.
  Between the delete and the write, a copy of them waits in `localStorage`
  under a key of its own that starts with `local-database:<name>:rescue:`.
  The next open writes the copy back when the write did not happen. Each
  other tab lets the old database go before the delete, and keeps its own
  queue in a copy too, as [a lost database](#older-layouts) does. The SQLite file holds other names too,
  so the SQLite adapter deletes the records in small steps instead. It first commits the emptied position and the count of the room made. So a delete that stops part way leaves sync ID 0 with some records. The next start
  loads again from 0, and the first `Groups` message of that pull drops each
  record that the pull did not send. It never touches the waiting rows.
- After it makes room, the pool saves only its waiting transactions for the
  rest of the session, so it cannot fill the device again. The records in
  memory stay, and the screen keeps working. The pool reports one sentence
  that says what happened and that nothing the person did is lost.
- Any tab can make room, also a tab that does not write the confirmed
  records. So `makeRoom` also raises a count of the room made, in the same
  database transaction. Each handle reads the count when it opens, and each
  save compares it in its own database transaction. When the count changed,
  the save writes only its waiting rows, with no record and no position. So
  no tab writes a position above 0 over the emptied records before the next
  start. A clear sets the count back, with the new generation.
- At the next start, the device holds its waiting transactions at sync ID 0.
  The pool loads again from the server and sends what waits.

`packages/sync/runtime/boot-room.test.ts` holds the rule, and the cases in
`packages/sync/testing/local-database-room-cases.ts` hold `makeRoom` for
each adapter. `packages/sync/runtime/indexed-db-loss.browser.test.ts` holds
the recreate of the IndexedDB database and the copy in `localStorage`.

### Two tabs

Each tab has its own pool. Two tabs can hold different groups and positions,
so only one tab writes the confirmed records and the sync position. On the
web, it is the tab that holds the Web Lock of the database name. When that
tab closes, the next tab gets the lock and writes its whole confirmed state
once. A browser with no Web Locks lets each tab write. A native app has one
process, so its pool always writes.

Each tab writes its own waiting transactions:

- A tab adds the row of a transaction when the person runs the command.
- A tab deletes the row when the transaction leaves its queue: its delta
  arrived, or the server refused it. A tab never deletes a row that it does
  not hold.
- At its start, a tab loads every waiting row, also the rows of another open
  tab, and sends them. The server applies a transaction once, so a second
  send is safe.
- No tab tells another tab about a new transaction. The other tab gets the
  change from the server.

`packages/sync/runtime/boot.test.ts` holds these rules.

### The end of a session

`loadPool` gives the pool a `stop`. It detaches the save listener and waits
for a save that runs, so no later change of the pool reaches the database.
`connectAfterPaint` returns the stop of the engine. `endSession` calls both,
then clears the database. `endSessionOnDevice` in `apps/web/lib/start.ts`
calls it, then starts the app again: native starts it in place, and the web
loads the page again. A project's sign-out calls
`endSessionOnDevice`. The Web Lock stays with the page, so the next start in
the same page stays the writer. See
[the end of a session](./local-first-sync.md#the-end-of-a-session).

A saved copy of another actor is dropped when the server names the actor of
the connection. A position with an actor of another shape makes the read
unreadable, like any other position of another shape. Each waiting row holds
the actor that ran it, and a row of another actor is dropped and never sent.
A waiting row with an actor of another shape is left out of the read. A row
that is saved already keeps its place when a save writes it again, and takes
the new value. So a row that took the confirmed actor is written again with it.

`clear` leaves the mark of a session end, in the same database transaction.
It is the key `ended` of the IndexedDB store `position`, or a row of the
SQLite table `pool_ended`. A read gives it as `ended` while any other row is
there, until the first save of the next start spends it. So only the first
start after a session end drops the waiting rows with no actor. The first save
after a `Groups` message removes the mark, also when the server named no actor.
When the save names an actor, it also removes each waiting row with no actor
that it does not write. `markAfter` in `packages/sync/runtime/pool-doors.ts`
holds the rule for each adapter.

`clear` tells each other tab of the database on the device first. On the
web, it posts a message on a `BroadcastChannel` with the name of the
database. `onLost` wakes in each other tab, and `followLostDatabase` then
stops that tab's engine and saves and starts the app again.

The message can come late. A socket message of the other tab can start a
save after the clear and before the tab hears the message. So the local
database keeps a generation: a random value that each clear writes anew,
in the same database transaction. Each handle reads the generation when it
opens. `save` compares it in its own database transaction. When it differs,
the save writes nothing and gives `cleared`, and `onLost` wakes once. The
pool of that tab then never saves again, and the app starts again. So a late save never writes the records, the position or a waiting row of the person who left. The mark of the session end stays. A database from
before the generation gets one at its first open. The generation is the
key `generation` of the IndexedDB store `position`, or a row of the SQLite
table `pool_generation`. SQLite on native has one process, so only a
second handle, as in a test, finds another generation.

### Older layouts

Version 1 kept the whole state as one value. On the web, it was under the
key `state` in the IndexedDB store `pool`. On native, it was one JSON row in
the SQLite table `pool`. The open moves its waiting transactions into rows,
so no unsent work is lost. It moves the records and the position too when
each record names its groups. Otherwise it drops them, and the pool loads
again from the server.

A tab of an older build that holds the IndexedDB database open blocks this
move. The open then fails with a sentence that says to close that tab. A tab
closes its own handle when a newer build asks for a new version, so it never
blocks that build. The handle cannot save after that, so `onLost` wakes. `followLostDatabase` then stops the engine and the saves of the tab. It starts the app again, with no clear. On the web the page loads again at once, with the newer build,
and opens the new layout. It does not start the app in the old page first,
since the old build cannot open the newer layout.

A waiting transaction whose save had not started, or that waits after a
failed save, is only in the memory of the tab. So before the tab lets the
database go, and again before it starts again, `followLostDatabase` calls
`keep` with the whole queue of the tab. The IndexedDB adapter writes it to `localStorage`, under a key that starts with `local-database:<name>:rescue:`. Each handle has its own key, so two tabs never write over each other.
Each open writes back every copy, then removes each copy that no tab wrote
again. A row that the database holds already is not added again, so a crash
between the two adds no row twice. A copy of another generation is the work
of a session that ended, so the open drops it. The same happens in each
other tab when one tab deletes the database to make room.
`packages/sync/runtime/indexed-db-loss.browser.test.ts` and
`packages/sync/runtime/indexed-db-keep.browser.test.ts` hold this.

`openLocalDatabase` in `packages/sync/runtime/local-database.ts` opens IndexedDB
on the web. `packages/sync/runtime/local-database.native.ts` replaces it on a
device and opens SQLite through op-sqlite. The composition root,
`apps/web/lib/start.ts`, calls it once.

| Adapter   | File                                      | Platform |
| --------- | ----------------------------------------- | -------- |
| IndexedDB | `packages/sync/runtime/indexed-db.ts`     | Web      |
| SQLite    | `packages/sync/runtime/sqlite.ts`         | A device |
| Memory    | `packages/sync/testing/local-database.ts` | Tests    |

The pool takes its ID source and its clock through `Stamps` in
`packages/sync/contract/fields.ts`. Its records and commands come from the
contracts of the app, and each copy is checked against them.

A copy that does not fit its contract is dropped or refused where it enters,
and the pool reports it in one sentence. The rules are in
[older copies recover](../../principles/older-copies-recover.md). The checks
are in `packages/sync/runtime/pool-doors.ts`.

The app tells the person too. `apps/web/lib/start.ts` gives the pool a report
function, and `Reports` streams those sentences to the root view. Reports arriving
after startup update the view too, so a build that is older than its data is never
quiet.

A start that throws shows a failure and a Retry button. `clientLifetime` owns
retry and resource disposal. When a session ends, web loads the page again, and
native mounts a new client in place.

The object pool has three files. `packages/sync/runtime/confirmed.ts` holds the
confirmed records: what the server sent, the groups and sync ID of each record,
and the loaded groups. `packages/sync/runtime/pool.ts` puts each waiting
transaction on top of them. `packages/sync/runtime/tables.ts` holds the
tables that screens see, with their ID lists and watchers.

The object pool is checked against a plain reference model in
`packages/sync/runtime/pool-conformance.test.ts`.

Both adapters pass the same cases. Each one runs every case in
`localDatabaseCases`, from `packages/sync/testing/local-database-conformance.ts`:
`packages/sync/runtime/indexed-db.browser.test.ts` for IndexedDB, and
`packages/sync/runtime/sqlite.test.ts` for SQLite. A new adapter runs the same
cases.

## Design system

`packages/design-system/ui/` holds the shared components, such as `Button` and
`TextField`, and `theme.css` holds the tokens. See [styling](./styling.md).

## What to read when changing it

- `apps/web/src/app.ts`, `packages/application/ui/routes.ts` and `apps/web/lib/start.ts`
- `packages/application/ui/client.ts` and `features/notes/web/pages.ts`
- `packages/sync/ui/client.ts`
- [Client performance](./client-performance.md)
- [Lint rules for client code](../setup/lint-rules.md#client-code)

## Framework capabilities and ownership

| Capability                         | Use in this repository                                                  |
| ---------------------------------- | ----------------------------------------------------------------------- |
| Schema Models and tagged Messages  | Shared interaction state in `features/notes/model/`                     |
| Commands and execution modes       | Queued edits; switching gates; explicit pending server transactions     |
| Scoped Subscriptions               | Route, appearance and pool watchers end with their owning scope         |
| Stream queries and query lifetimes | Pool snapshots remain reactive without becoming a second durable cache  |
| Headless components and providers  | Shared theme context and platform control wrappers                      |
| Typed routing and lazy components  | Browser route splitting; native stacks and swipe-back                   |
| HTML and native kits               | Accessible buttons, controlled inputs, safe areas and native navigation |
| TestHost, Play and TestDevice      | Real service Layers exercise each platform vocabulary                   |

The framework also provides ordinary and infinite queries, forms, overlays,
virtual lists, animation, SSR/hydration, keep-alive children and development
tools. Use these when a feature needs them. This starter keeps account data
local-first and renders its web routes in the browser.

Read documentation at the installed release. `effect` ships Effect UI as
`effect/ui`, with the HTML host at `effect/ui/html` and the HTML kit at
`effect/ui/kit`; its guide is `node_modules/effect/ai-docs/src/90_ui/`. The
native host is `@effect/ui-native`, documented in
`node_modules/@effect/ui-native/README.md`.
The [Effect documentation](https://effect.website/docs/) covers service Layers,
structured concurrency, resource safety, typed errors, streams and testing.
Check APIs against the pinned Effect 4 types before adopting an example.

## Platform boundaries

Application components and services use Effect on both hosts. The native
composition root injects Expo randomness into pool stamps and SQLite generation
IDs. Shared collection sorting uses Effect Array and Order without changing
contract ordering. Nothing patches global crypto or Array.prototype.

Platform dependencies stay in native integration modules. React is only a peer
of the documented Fabric host. The Metro prebundle and Expo type stripper
follow the pinned upstream setup; neither translates React application views.
