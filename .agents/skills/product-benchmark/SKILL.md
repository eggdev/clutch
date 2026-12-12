---
name: product-benchmark
description: Compare first attempts at product decisions or rendered experiences when asked to benchmark agent output, calibrate a design rubric or rerun a product benchmark. Skip routine delivery and PR review.
---

# Product benchmark

Measure what a fresh builder produces without hints or corrections. Keep the
project’s cases and results in the receiving project. This is an opt-in exercise.
Use `clutch bench` for automated implementation checks on pinned issues and
[system review](../system-review/SKILL.md) for delivery process scores.

## Freeze the comparison

Copy the [run sheet](references/run-sheet.md) outside the builder’s workspace.
Keep each version immutable. Record what changes between control and candidate,
typically one instruction, component or model. Pin the source revisions, tools,
effort, time limit and inputs. Keep everything except the variable under test
equal. Use only authorized resources.

- Choose a real task. Include one different task that tests the same principle
  without repeating the guidance’s example. Freeze this transfer case before
  inspecting answers. Replace it if its solution enters the guidance.
- Write the expected behavior from the shipped workflow, tests and product
  guarantees. Specify what earns each point, what fails the case outright
  and which evidence proves it. A pending indicator alone cannot prove that
  the second tap creates no duplicate.
- Separate planning from implementation. Plans can earn decision points only.
  For UI builds, specify the states, platforms, viewport sizes, fixtures and
  interactions to capture. Record the owner’s acceptance standard if provided.

## Collect first attempts

For each case run at least three independent attempts per side, interleaving
the two sides. Use a fresh context and separate source snapshot for each.
Give the builder only the task brief and the snapshot. Keep ordinary project
guidance available. Exclude the benchmark, scoring key, prior answers, hidden
tests and revision history. For suites stored in `product-benchmarks/`, run
from the repository root with a pinned `revision` and an empty destination
outside the checkout. Add exclusions for any other paths holding answers.

```sh
destination=$(mktemp -d) &&
  git archive -o "$destination/source.tar" "$revision" -- . ':!product-benchmarks/' ':!factory/benchmarks/' &&
  tar -xf "$destination/source.tar" -C "$destination" &&
  rm "$destination/source.tar"
```

Verify exclusions before sharing and restrict access to the snapshot. If an
attempt sees the key, label it contaminated and replace it. Save the original
answer or diff before critique. For builds, keep an untouched copy of each
snapshot outside the builder’s reach. Compare it with the result using
`git diff --no-index -- "$original" "$destination"` before running checks.
Exit code 1 means the files differ. Run the frozen checks against that
output and retain sanitized results, screenshots and interaction evidence.
Record blocked runs and timeouts separately. Preserve failures and avoid
selecting only the best attempt.

## Score and repeat

When comparing models, prefer a judge from a different model family than either
builder. Record any overlap. Shuffle anonymous outputs and evidence.
Give one fresh judge only the cases,
rubric and anonymized batch. Withhold repository access, revision, model,
previous scores and the key linking attempts to sides. Require evidence per
point. Mark absent proof and hard failures explicitly. Record visual judgment
from actual renders separately from behavior and the owner’s own rating.

Reveal the sides after scoring. Report each case’s score distribution, hard
failures and missing evidence. Keep disagreements and original scores. When
criteria change, version the rubric and rescore the entire blind batch.
Compare only scores from the same rubric and equivalent inputs.

Fix a recurring miss at its source. Rerun both sides with fresh builders.
Stop when the owner’s stated standard holds across cases, including transfer,
or when the authorized budget ends or no new fix is supported by the evidence.
Report remaining misses. Only the owner can rate an example as meeting their taste.
