---
'clutch': patch
---

Expose `revision` on `GET /health` when `APP_REVISION` is set, and upgrade `tools/deploy.ts` and the `clutch.yaml` `deploy:` schema with JSON `/health` revision parsing, bounded rollout polling (`waitSeconds`), custom post-deploy `verify` commands (`DEPLOY_URL`, `DEPLOY_SHA`), and standalone `bun tools/deploy.ts verify`.
