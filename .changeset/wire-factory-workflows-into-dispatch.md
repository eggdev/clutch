---
'clutch': patch
---

Wire verified factory workflows (`plan`, `implement`, `review`) into `.clutch/phases.yaml`, `clutch tickets dispatch`, `clutch workflow run --ticket`, and the `deliver` skill, and isolate BetterAuth into `<name>-auth<ext>` to prevent `SQLITE_BUSY_SNAPSHOT` under concurrent writes.
