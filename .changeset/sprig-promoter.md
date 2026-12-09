---
'clutch': minor
---

Add the Sprig promoter: `bun run sprig tick | watch | status` moves the verified branch to each commit that local CI passed, deploys it, releases on quiet green, and reruns, bisects and reverts a red commit. `clutch metrics` gains a Sprig row.
