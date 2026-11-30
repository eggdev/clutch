# Review tooling and runtime

Clutch is the maintained source of shared review tooling. Repositories
choose a reviewed template revision for initial installation, then setup-verification
authors their own committed verify skill and journey map. The template's own
verify is excluded from distribution because it proves the template, not its consumer.

## Ownership

- deliver owns an authorized task through its destination.
- setup-verification authors or maintains the project's single verify executor.
- verify calls actual project commands, fixtures and assertions.
- The receiving team owns installed files and applies upgrades through ordinary reviewed changes.
- The central review runtime owns machine-wide resource admission and cleanup.

The durable queue library lives in packages/runtime. It is not in either
installer's exported paths: consumers do not receive independent schedulers.
Its SQLite tests prove FIFO transactions, leases and cleanup quarantine. An
installed machine service, CLI session driving, owned-resource cleanup and common
T3/Appium/Maestro enforcement are still integration work. No advisory local lock
is claimed to enforce those driver boundaries.

The Python fallback under tools/verification runs existing project commands,
retains receipts, bounds collection and cleans proven owned command groups.
It refuses native-labelled execution until a managed driver path exists. It is
not a sandbox or a resident machine supervisor. Source/build/fixture identity
and visible product assertions remain project responsibilities.

## Installation and updates

The initial installer can bring tooling into a committed target checkout. It
hands off to kickoff and setup-verification. Inspect the proposed diff and keep
project-specific verification and product configuration under project ownership.

There is no update synchronization engine, managed-file lineage, review-only
sync command or scheduled upgrade PR. For an upgrade, select a reviewed upstream
revision, compare the relevant capabilities and apply changes in the receiving
project's normal branch and review process. Run that project's own verification.

`clutch.files.yaml` is the initial install recipe. Its path classifications do
not grant continuing ownership of a receiving project's files. Reusable doctor
workflows take the explicit Clutch revision chosen by the receiving team rather
than finding a new release automatically.
