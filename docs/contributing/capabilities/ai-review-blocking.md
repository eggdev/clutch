# AI review findings gate merge (severity / triage)

AI review gating lets a blocking finding from the review agent stop the merge.

## Why

Rank 62 of the researched practices. About one in seven of the leading repositories use it (15%). It lets a team trust a green pull request without a full human read. A finding level separates a blocking finding from a note.

## Detection

`clutch doctor` recognizes a configured host review whose blocking count selects
a failure status, or an existing review workflow that reads `.blocking`. See
`ai_review_blocking` in [the registry](./registry.yaml). Files prove integration;
a live blocking finding and its failed status prove execution.

## Adopt

1. Define the finding levels in the review rules. See [finding levels](../review.md#finding-levels).
2. Enable the host check in [local-ci](../../../apps/local-ci/README.md).
3. Confirm the review posts its findings and fails for a blocking finding.
4. Read and answer findings before merging. See [the review format](../agent-review.md#output-contract).
5. Set `ai_review_blocking` to `adopted` in `clutch.yaml`.

## Waive

Set `ai_review_blocking` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when a person approves each merge and reads the agent review as advice.
