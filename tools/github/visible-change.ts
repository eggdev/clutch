import path from 'node:path';

import { parseProposal } from '@tools/check-proposals';
import type { Proposal } from '@tools/check-proposals';
import type { ChangedFile } from '@tools/github/bot-rule';
import { proposalsConfig, proposalsDecision, readDirection } from '@tools/github/proposals-gate';
import {
  readScreens,
  screensConfig,
  screensDecision,
  visibleFiles,
} from '@tools/github/screens-gate';
import type { Run } from '@tools/github/stack';

/**
 * The gates of a PR that changes a file a user can see, as `pr status` reads
 * them: its screens (tools/github/screens-gate.ts) and its direction
 * (tools/github/proposals-gate.ts). The settings come from this checkout's
 * clutch.yaml, which `pr merge` keeps at the default branch.
 */
const root = path.resolve(import.meta.dir, '../..');

/** The text of this checkout's clutch.yaml: in `pr merge`, the default branch's. Empty without one. */
async function clutchYaml() {
  const config = Bun.file(path.join(root, 'clutch.yaml'));
  return (await config.exists()) ? config.text() : '';
}

/** The proposal record `file` at `ref` on GitHub, parsed. Undefined when it is missing there. */
async function proposalRecord(
  run: Run,
  file: string,
  ref: string,
): Promise<Proposal | string | undefined> {
  const endpoint = `repos/{owner}/{repo}/contents/${file}?ref=${encodeURIComponent(ref)}`;
  const result = await run(['gh', 'api', endpoint, '--jq', '.content | @base64d']);
  if (!result.ok && !/HTTP 404/u.test(result.err)) {
    throw new Error(`gh api ${endpoint} failed: ${result.err || result.out}`);
  }
  return result.ok ? parseProposal(file, result.out) : undefined;
}

/** The cited record on the base branch, and at the head: the same read unless the PR changes it. */
async function proposalRecords(
  run: Run,
  file: string,
  pr: { base: string; head: string; changesRecord: boolean },
) {
  const base = await proposalRecord(run, file, pr.base);
  const head = pr.changesRecord ? await proposalRecord(run, file, pr.head) : base;
  return {
    ...(base === undefined ? {} : { base }),
    ...(head === undefined ? {} : { head }),
  };
}

/**
 * The two gates of a change that a user can see: its screens, and its
 * direction. Both read the changed files that `screens.paths` matches.
 */
export async function visibleChange(
  run: Run,
  pr: { number: number; headRefOid: string; baseRefName: string; body?: string },
  changed: ReadonlyArray<ChangedFile>,
) {
  const yaml = await clutchYaml();
  const settings = screensConfig(yaml);
  const body = pr.body ?? '';
  const visible = visibleFiles(
    changed.flatMap((file) => (file.previous ? [file.filename, file.previous] : [file.filename])),
    settings,
  );
  const { none } = readScreens(body);
  const screens = {
    gate: settings.gate,
    visible: visible.length,
    ...(none === undefined ? {} : { none }),
    ...screensDecision(settings.gate, {
      number: String(pr.number),
      head: pr.headRefOid,
      body,
      visible,
    }),
  };
  const proposalsGate = proposalsConfig(yaml).gate;
  const direction = readDirection(body);
  const cited = direction.proposal?.file;
  const changesRecord = changed.some((file) => file.filename === cited);
  const records =
    cited === undefined || proposalsGate === 'off' || visible.length === 0
      ? {}
      : await proposalRecords(run, cited, {
          base: pr.baseRefName,
          head: pr.headRefOid,
          changesRecord,
        });
  const proposals = {
    gate: proposalsGate,
    visible: visible.length,
    ...direction,
    ...proposalsDecision(proposalsGate, {
      number: String(pr.number),
      body,
      visible,
      noVisibleEffect: none !== undefined,
      changesRecord,
      ...records,
    }),
  };
  return { screens, proposals };
}
