# Merge queue / merge trains

GitHub merge queues are retired here. `bun run pr merge` runs the judge in the session, merges as the user, then releases and deploys.

## Detection and waiver

Host execution is outside repository detection. Declare this capability `waived` in `clutch.yaml` with the reason. A repository file cannot prove that a T3 schedule exists.
