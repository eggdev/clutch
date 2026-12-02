# 0015: Standardize on Effect SQL and Effect UI live streams

- **Status:** accepted
- **Date:** 2026-12-02

## Context

The starter previously layered Drizzle ORM (`1.0.0-rc.5`) over `@effect/sql-sqlite-bun` and maintained a ~20k-line custom local-first client pool with hand-rolled IndexedDB, `localStorage` rescue copies, and `op-sqlite` storage. Effect `4.2.0` now ships native SQL tooling (`SqlClient`, `SqlSchema`, `SqlModel`, `SqliteMigrator`, `afterCommit`), live UI data primitives (`Query.Service`, `Query.StreamService`, `QueryPersistence.layerKvs`, `Command.Service` optimistic patches and per-entity queueing), and `effect/eventlog` for apps that genuinely need offline write queuing.

## Decision

Drop Drizzle ORM and Drizzle Kit from the starter and standardize server data access and migrations on native `effect/sql` (`@effect/sql-sqlite-bun`, `SqlClient`, `SqlSchema`, and `SqliteMigrator`) with BetterAuth using its native `bun:sqlite` adapter directly.

Replace the custom client-side local-first pool, IndexedDB store, and `op-sqlite` storage with Effect UI's native server-first live-sync model: `effect/rpc` live streams feeding `Query.StreamService`, `QueryPersistence.layerKvs` for warm cached reads, and `Command.Service` with optimistic patches and per-record queueing. Move offline write queuing across reloads to an opt-in `effect/eventlog` addon for products that need it.

## Consequences

The starter eliminates a pre-release ORM dependency, drops `idb` and `@op-engineering/op-sqlite`, and removes thousands of lines of custom sync plumbing while keeping real-time multi-device sync, optimistic UI updates, authoritative server commands, `/mcp` tool exposure, and `contract.json` compatibility checks.

Package migrations live as ordered SQL files in `repo/migrations/` checked by `check-db` (dry-run apply and idempotency against in-memory SQLite) and protected against edits by `check-migrations`. Products that need offline-first write queuing adopt the `effect/eventlog` addon instead of carrying that complexity in every new project.

**Revisit if:** projects routinely hit schema-migration authoring friction without declarative DDL diffing, or a majority of new starter products require offline write queuing on day one.
