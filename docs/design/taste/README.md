# Taste ledger

The taste ledger turns design judgment into permanent, searchable evidence.
When a proposal retires, an owner chooses a craft tweak, or gardening promotes
recurring UX friction, record the decision as one numbered entry here.

`clutch design context` ranks active entries and injects up to five matching
pairs into each agent brief. `tools/check-design-context.ts` checks frontmatter
and required sections.

## Entry schema

Name files `NNN-short-slug.md` with YAML frontmatter:

```md
---
id: T-001
title: Short descriptive title
surfaces: [collection, row]
archetypes: [triage-stream]
platforms: [web, native]
status: active # active | superseded
source: docs/design/proposals/notes-list.md
date: 2026-12-21
---

## Before

Concrete failure or awkward state that was rejected.

## After

Concrete decision that replaced it.

## Principle

One durable rule an agent can apply to a new screen.
```

Keep entries brief and specific. Mark a replaced entry `status: superseded`
instead of deleting it. One weak entry misleads every future screen that pulls
it into context.
