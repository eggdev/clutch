# <!-- kickoff: product name --> agent instructions

<!-- kickoff: One sentence: what the product is and who it is for. -->

- While [KICKOFF.md](./KICKOFF.md) exists, work on the template is fine. In a new project, ask before doing product work outside kickoff.
- Resolve product tradeoffs against [project intent](./docs/contributing/project-intent.md).
- For any UI change, follow [DESIGN.md](./DESIGN.md) and compose from `packages/design-system`.
- "Log this" means [capture the owner's words](./.clutch/README.md#capture) without starting work.
- Record friction that costs more than five minutes with `mise exec -- bun run clutch friction add`.
- Before handing back local changes, run `mise exec -- bun run validate`.
