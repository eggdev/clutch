import type { Proposal } from '@tools/check-proposals';

/**
 * The direction of a PR. A change to a file that a user can see names, in its
 * `## Intent` section, the adopted design proposal that it builds, or a
 * `routine: <reason>` line. `pr merge` holds it otherwise, so the direction
 * comes before the code. Pure, so `pr status` and its tests read the same
 * decision. See .agents/skills/deliver/references/pull-requests.md#direction.
 */

/** What the gate does with a PR that names no direction, from the weakest to the strictest. */
const gateModes = ['off', 'observe', 'enforce'] as const;
type GateMode = (typeof gateModes)[number];

export type ProposalsConfig = { gate: GateMode };

export const defaultProposals: ProposalsConfig = { gate: 'enforce' };

/** `proposals` in the text of a clutch.yaml, with the default gate when it leaves the key out. A bad value throws. */
export function proposalsConfig(yaml: string): ProposalsConfig {
  const parsed = (yaml.trim() ? Bun.YAML.parse(yaml) : null) as { proposals?: unknown } | null;
  const proposals = (parsed?.proposals ?? {}) as Record<string, unknown>;
  const gate = proposals['gate'] ?? defaultProposals.gate;
  const mode = gateModes.find((each) => each === gate);
  if (!mode) {
    throw new Error(
      `proposals.gate in clutch.yaml is ${JSON.stringify(gate)}. Use ${gateModes.join(', ')}.`,
    );
  }
  return { gate: mode };
}

/** A proposal record that a PR names: `docs/design/proposals/<slug>.md`. */
const recordPath = /docs\/design\/proposals\/[\w.-]+\.md/u;
/** The direction that a PR builds: `adopted <letter>` after the record, on the same line. */
const adoptedLetter = /\badopted\s+([a-z])\b/iu;
/** A routine line with its reason, such as `routine: copy fix inside the adopted settings spec`. */
const routineLine = /^(?:[-*]\s+)?routine:\s*(\S.*)$/iu;

/** The lines of the `## Intent` section of `body`, without its heading or HTML comments. */
function intentOf(body: string) {
  const lines = body
    .replaceAll('\r\n', '\n')
    .replaceAll(/<!--[\s\S]*?-->/gu, '')
    .split('\n');
  const start = lines.findIndex((line) => line.trim() === '## Intent');
  if (start === -1) {
    return [];
  }
  const end = lines.findIndex((line, index) => index > start && line.startsWith('## '));
  return lines.slice(start + 1, end === -1 ? lines.length : end).map((line) => line.trim());
}

export type Direction = {
  /** The record that the PR names, and the adopted direction it builds, in lower case. */
  proposal?: { file: string; letter?: string };
  /** The reason of a `routine:` line. */
  routine?: string;
};

/** What the `## Intent` section of a PR body names as its direction. A placeholder such as `<reason>` names none. */
export function readDirection(body: string): Direction {
  const lines = intentOf(body);
  // A line that names a record and an adopted letter comes before one that names only the record.
  const named = lines.flatMap((line) => {
    const found = recordPath.exec(line);
    if (!found) {
      return [];
    }
    const letter = adoptedLetter.exec(line.slice(found.index))?.[1]?.toLowerCase();
    return [{ file: found[0], ...(letter ? { letter } : {}) }];
  });
  const proposal = named.find((each) => each.letter) ?? named[0];
  const routine = lines
    .map((line) => routineLine.exec(line)?.[1]?.trim())
    .find((reason) => reason !== undefined && !/^<[^>]*>$/u.test(reason));
  return {
    ...(proposal === undefined ? {} : { proposal }),
    ...(routine === undefined ? {} : { routine }),
  };
}

const fix =
  'Name the adopted proposal it builds, such as `Design: docs/design/proposals/<slug>.md (adopted B)`, or write `routine: <reason>` for a routine change, such as a copy fix inside an adopted spec. See .agents/skills/design-proposal/SKILL.md.';

/**
 * Why the cited record does not back the PR, or null when it does: the owner
 * adopted the named direction, or the PR is the proposal itself, which
 * changes a record that is still proposed.
 */
function recordProblem(
  direction: { file: string; letter?: string },
  found: { record?: Proposal | string; changesRecord?: boolean },
) {
  const { file, letter } = direction;
  const { record } = found;
  if (record === undefined) {
    return `it names ${file}, which does not exist on the default branch or at its head. ${fix}`;
  }
  if (typeof record === 'string') {
    return `it names ${file}, and the record does not parse: ${record}`;
  }
  if (found.changesRecord && record.status === 'proposed') {
    return null;
  }
  if (letter === undefined) {
    return `it names ${file} with no adopted direction. Write the letter that the owner chose, such as \`Design: ${file} (adopted B)\`. A PR that opens or changes a proposal changes its record, which stays proposed.`;
  }
  if (record.status !== 'adopted' && record.status !== 'current') {
    return `it builds ${file}, whose status is ${record.status ?? 'missing'}. Build only a direction that the owner adopted: ask the owner to pick one first, as the design-proposal skill says.`;
  }
  if (record.adopted?.toLowerCase() !== letter) {
    return `it builds direction ${letter.toUpperCase()} of ${file}, and the owner adopted ${record.adopted?.toUpperCase() ?? 'none'}. Build the adopted direction, or take the change back to the owner as a new direction.`;
  }
  return null;
}

/**
 * What the gate does with PR `number`, whose changed files include `visible`.
 * A PR with no visible file, a `Screens: none` line (`noVisibleEffect`), a
 * routine line, a proposal whose record shows the named direction adopted, or
 * the proposal PR itself passes. `record` is the cited record, parsed from the
 * PR head when the PR changes it (`changesRecord`), else from the default
 * branch, and undefined when it is missing. Otherwise `observe` gives a notice
 * and `enforce` refuses.
 */
export function proposalsDecision(
  gate: GateMode,
  pr: {
    number: string;
    body: string;
    visible: ReadonlyArray<string>;
    noVisibleEffect?: boolean;
    record?: Proposal | string;
    changesRecord?: boolean;
  },
): { refuse?: string; notice?: string } {
  if (gate === 'off' || pr.visible.length === 0 || pr.noVisibleEffect) {
    return {};
  }
  const direction = readDirection(pr.body);
  let problem: string | null = null;
  if (direction.routine === undefined) {
    problem = direction.proposal
      ? recordProblem(direction.proposal, pr)
      : `its ## Intent section names no direction. ${fix}`;
  }
  if (problem === null) {
    return {};
  }
  const shown = pr.visible.slice(0, 3).join(', ') + (pr.visible.length > 3 ? ', …' : '');
  const text = `#${pr.number} changes files that a user can see (${shown}), and ${problem}`;
  return gate === 'observe'
    ? {
        notice: `The proposals gate would block this merge: ${text} The gate is in observe mode, so the merge goes on.`,
      }
    : { refuse: text };
}
