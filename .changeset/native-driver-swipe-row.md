---
'clutch': patch
---

Upgrade `swipeRow` to React Native's native UI-thread driver (`Animation.set` + critically-damped velocity-carrying springs), eliminating per-frame JS re-renders and adding directional lock cone, iOS edge-back guard, hysteresis, reverse-flick cancellation, and detent scale feedback.
