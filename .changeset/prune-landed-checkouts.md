---
'clutch': patch
---

`clutch worktree prune` also removes a clean checkout whose changes are all in the base once it has gone unused for 24 hours, such as a lane merged through an integration PR or a review checkout, and deletes its branch.
