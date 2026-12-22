# 0017: Design context and craft architecture

- **Status:** accepted
- **Date:** 2026-12-21

## Context

Clutch's earlier design docs focused on preventing mistakes: tokens, contrast,
honest states, and accessibility checks. That establishes a clean baseline,
but five structural gaps limit craft across future projects:

1. Agents pull from many prose docs while review drops taste findings.
2. Static screenshots and five flat CSS durations cannot express spring physics,
   velocity handoff, or haptic cadence.
3. Starter dark-mode colors and layout defaults blend into universal ergonomics
   instead of letting each project define its own aesthetic identity.
4. Web-native parity encourages literal clones instead of idiomatic native feel.
5. Choosing controls before defining domain presentation turns screens into
   generic widget assemblies.

## Decision

Clutch adopts four complementary design-context layers while keeping every
existing floor check intact:

1. **Taste-compiled context.** Active decisions persist in
   `docs/design/taste/` (`T-NNN`). `clutch design context` compiles a tight,
   surface-scoped brief for `edit`, `propose`, or `review` tasks. Proposal
   reviews run Stage 1 Floor checks and Stage 2 Art-director critique.
2. **Executable feel specs.** `packages/design-system/ui/motion.ts` defines
   shared spring presets, haptic cadence, and a deterministic solver alongside
   `--ease-spring-*` tokens. Permanent feel specimens in `docs/design/specimens/`
   bind gestures to invariants, and `packages/journeys/testing/filmstrip.ts`
   captures timed frames and optical metrics.
3. **Product genome and platform idioms.** `docs/design/genome.md` separates
   each project's art direction, materials, typography, and signature moments
   from the template ergonomics kernel. Optional `platformIdioms` metadata
   documents deliberate web and native divergence.
4. **Domain grammars.** `docs/design/archetypes.md` defines six canonical
   spatial archetypes with measurable chrome budgets. Co-located
   `packages/*/contract/presentation.ts` modules declare each record's
   archetype, leading facts, direct edits, and deleted chrome without altering
   `contract.json`.

`tools/check-design-context.ts` validates these files as an observed check in
`tools/validate.ts`. Edit hooks inject context before UI edits, validate
design-context files after edits, and factory prompts attach compiled briefs
for UI work. Web journeys record `auditOptics` findings under `screen.optics`,
and the record generator scaffolds `contract/presentation.ts`.

## Consequences

- Agents receive positive craft context scoped to the surface they touch
  instead of scanning twenty defensive markdown files.
- Accepted visual judgments compound in `docs/design/taste/` instead of
  disappearing when proposal prototypes retire.
- Teams spend editorial discipline curating the genome, taste entries, and
  specimens; weak entries propagate to future screens.
- Existing wire contracts, `contract.json`, and rendered screens stay
  compatible during adoption.

**Revisit if:** `check-design-context` produces noisy false positives after
two weeks of observation, or `clutch design context` briefs grow too large to
improve first-attempt UI quality in product benchmarks.
