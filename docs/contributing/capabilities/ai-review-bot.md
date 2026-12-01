# AI review bot configured in repo

An AI review bot is an agent that reviews each pull request against the review rules of the repository.

## Why

Rank 18 of the researched practices. About three in five of the leading repositories use it (59%). Agents open more pull requests than people can read line by line. An agent review applies the written rules to each one, and a person reads the findings.

## Detection

`clutch doctor` recognizes the host review implementation, its repository config
and its scheduler dispatch. This proves that the integration exists, not that
the machine's agent is logged in or its service is running. The live service
journal and a marked review comment provide runtime proof. Existing Bugbot,
CodeRabbit and Claude Action integrations remain detectable. See the
`ai_review_bot` entry in [the registry](./registry.yaml).

## Adopt

1. Write the review rules in one page. This repository uses [review](../review.md).
2. Enable the host `agent-review` check in [local-ci](../../../apps/local-ci/README.md).
3. Log in to the chosen CLI as the service user; no API token is needed.
4. Confirm a real run and its `## Agent review` comment. See [the format](../agent-review.md#output-contract).
5. Set `ai_review_bot` to `adopted` in `clutch.yaml`.

## Waive

Set `ai_review_bot` to `waived` in `clutch.yaml` with a reason. A waiver is reasonable when a person reviews each pull request and no agent opens them.
