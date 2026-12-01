---
'clutch': minor
---

A new product no longer carries local CI or the factory tree: the kickoff strip removes `apps/local-ci/` and `factory/`, and the Clutch-only checks pass when their files are absent. `pr merge` trusts an agent review from its comment and its `agent-review` status alone, so it works on any machine. The new observed `check-ticket-ids` keeps ticket ids out of shipped source, and issue ids may take 4 digits.
