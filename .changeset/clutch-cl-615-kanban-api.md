---
'clutch': minor
---

feat(design-system): give Kanban the component contract

Kanban callers change: `onColumnsChange(columns)` becomes
`onMove(move, columns)`, where `move` (`KanbanMove`, formerly `KanbanMoveInfo`)
names the card, its column and index before and after. `label` is
required and names the board. A board without `onMove` is read-only. New props:
`status`, `errorMessage` and `onRetry` for loading and error, `pending` for
cards whose move waits for an answer, and `labels` for the generic words.
