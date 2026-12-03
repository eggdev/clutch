---
'clutch': minor
---

Ship Phases 1–5 of the software factory architecture (`CL-1002`–`CL-1009`), switch TypeScript compilation to `tsrs`, and accelerate local CI and `validate`:

- Add LemmaScript-verified factory workflows (`plan`, `implement`, `review`), Effect workflow runner/CLI, and `@tools/generators:workflow` / `workflow-step`.
- Remove hardcoded Clutch branch/ticket leakage from downstream projects, harden validation flakes, and codify native/EAS/SimLock preflight checks.
- Switch storage to native Effect SQL + SQLite with BetterAuth and replace the custom client DB stack with Effect `KeyValueStore`.
- Port curated `effectcn` core web/native adapters (split per component) with automated adapter parity checks.
- Add LemmaScript-verified application workflows over SQLite and Outbox (`@repo/sync`).
- Replace `tsgo` and Vite's tsc checker with `tsrs`, add sticky local-CI caches and proof receipt caching, shard CLI/tools/lint-policy tests, parallelize skill tests and web journeys, and cap task/browser concurrency by CPU cores and system RAM.
