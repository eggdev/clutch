---
'clutch': patch
---

Fix native `swipeRow` unmounting its `Pan` surface when the swipe tray mounts by keying `'tray'`, `'badge'`, and `'surface'`, driving armed badge opacity/scale through `Animation.style` so crisp white text stays at full opacity on armed fills, and hiding the tray from accessibility trees.
