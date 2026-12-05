# bd-components

A separate design-system project inside the Clutch repository. It is exempt
from Clutch's checks: lint, format, CSS lint, the contributor-doc checks and
the verification flows skip it, and no Clutch tool removes it. Only the
secret scan still runs here.

- `effect-app/`: the design system ported to Effect UI (effect 4.2), with a
  gallery of every component and block and a compare harness. Start with
  `effect-app/CONVENTIONS.md`; the Linear block backlog is
  `effect-app/BACKLOG.md` and the known differences are `effect-app/GAPS.md`.
- `next-app/`: the original Next.js and React gallery, kept only as the
  baseline that `effect-app/scripts/compare.mjs` checks against.
