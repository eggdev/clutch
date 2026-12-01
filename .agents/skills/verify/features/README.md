# Verification journeys

- [Note CRUD](../../../../features/notes/journeys/notes-crud.journey.ts): create/read/edit/delete and preserve another note, with server confirmation. Run notes-crud or notes-crud-native.

- [App opens](../../../../features/notes/journeys/app-open.journey.ts): landing heading and Open notes button appear. Run app-open for web or app-open-native with a matching installed iOS build and the owned AGENT_DEVICE command.
- Health: GET /health returns exactly 200 from a disposable real API server. Run health.

- [Session ownership](./session-ownership.md): FIFO admission, stale-lease rejection,
  quarantine and recovery through the public SQLite API. Run session-queue once.
- [Review helpers](./review-helpers.md): command cleanup, receipts, source drift,
  resource bounds and validated Linear intake. Run review-tools once.

- [Tooling installation](./tooling-installation.md): committed-source propagation,
  safe updates, custom-file conflicts and project verify preservation. Run installer once.

- [Notes sync](../../../../features/notes/journeys/notes-sync.journey.ts): a note
  that one device adds, renames, and renames offline reaches a second device
  with no reload. Run notes-sync for web, notes-sync-native for development iOS, and notes-sync-native-release for embedded iOS with Metro stopped.

`paths` in `verification.json` holds the same map in a form that tools read.
`bun run pr open` reads it for the verification record.

The features deliberately share suites instead of repeating the same expensive
setup for each assertion. Each platform has its own receipt; a browser receipt never satisfies native
coverage. Native flows build and install on an opened pool device before driving.
