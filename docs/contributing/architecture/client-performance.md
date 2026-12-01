# Client performance

| Budget                                | Limit        | Evidence                            |
| ------------------------------------- | ------------ | ----------------------------------- |
| Input to next paint for a local write | 50 ms at p75 | Journey trace                       |
| Requests for a warm screen's records  | 0            | `withoutNetwork` and warm-view test |
| Longest main-thread task              | 50 ms        | Journey trace                       |
| First-screen modules                  | 391          | `tools/check-bundle.ts`             |
| Removed UI stack in the web entry     | 0 modules    | `tools/check-bundle.ts`             |

## Build

Effect UI is the renderer, so Effect belongs in the initial bundle. The
previous ban on all Effect modules does not apply to this architecture.
The module-count budget is `bundle.max_modules` in `clutch.yaml`. The notes screen uses
`Component.lazy`; no manual vendor chunk pulls its query implementation
back into the home page.

`apps/web/lib/chunk-modules.ts` records the modules in each built chunk.
The check follows the HTML entry and its static imports. It rejects a missing
manifest, a page with no scripts, an excessive count, or the old React/One stack. Native has no web entry and is verified through its own build path.

## Startup and cache

The inline boot script marks `appStart` and applies the scheme before paint.
The composition root loads the existing local database before mounting the
app, then connects the transport after paint. The service worker precaches
the production assets. A warm visit preloads cached transport chunks; a cold
visit does not preload the transport.

The pool keeps IDs and unchanged records stable. Stream queries keep row
subscriptions separate from list subscriptions. A local write never waits
for a request. Server refusals roll back through the same pool and queries.

## Verification

The test host proves behavior and watcher lifetime. The browser journey
proves two-client sync, offline edits, reconnect and server-tool writes.
Trace budgets require measured browser/device traces; a passing typecheck
or bundle count does not establish them.
