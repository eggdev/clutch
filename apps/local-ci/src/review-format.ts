type Finding = {
  level: 'blocking' | 'owner' | 'note';
  path: string;
  line: number;
  rule: string;
  message: string;
};
export type Review = { summary: string; findings: Finding[] };
const reviewMarker = '<!-- clutch-agent-review -->';

function validateFinding(finding: Finding) {
  if (
    !finding ||
    !['blocking', 'owner', 'note'].includes(finding.level) ||
    typeof finding.path !== 'string' ||
    !finding.path ||
    /[\n\r`]/u.test(finding.path) ||
    !Number.isInteger(finding.line) ||
    finding.line < 1 ||
    typeof finding.rule !== 'string' ||
    !finding.rule.trim() ||
    typeof finding.message !== 'string' ||
    !finding.message.trim()
  ) {
    throw new Error('Agent review returned a malformed finding');
  }
  if (finding.level === 'owner' && !/^(?:hard core|weaker check): /u.test(finding.message)) {
    throw new Error('Agent review owner finding lacks a hard core or weaker check cause');
  }
}

/** Reject malformed responses rather than reporting an incomplete review as green. */
export function parseReview(text: string): Review {
  const envelope: unknown = JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/u, '')
      .replace(/\s*```$/u, ''),
  );
  const value =
    typeof envelope === 'object' && envelope !== null && 'structured_output' in envelope
      ? envelope.structured_output
      : envelope;
  if (
    !value ||
    typeof value !== 'object' ||
    !('summary' in value) ||
    typeof value.summary !== 'string' ||
    !('findings' in value) ||
    !globalThis.Array.isArray(value.findings)
  ) {
    throw new Error('Agent review returned no structured summary/findings');
  }
  for (const finding of value.findings) {
    validateFinding(finding);
  }
  return value as Review;
}

const oneLine = (text: string) =>
  text
    .replaceAll(/[\p{Cc}\p{Cf}]/gu, ' ')
    .replaceAll(/\s+/gu, ' ')
    .trim();
function escaped(text: string, code = false) {
  const unsafe = code ? /[^\p{L}\p{N} /._-]/gu : /[^\p{L}\p{N} ]/gu;
  return oneLine(text).replaceAll(unsafe, (character) => `&#${character.codePointAt(0)};`);
}
export function renderReview(sha: string, review: Review) {
  return [
    '## Agent review',
    reviewMarker,
    `Head: ${sha}`,
    '',
    escaped(review.summary),
    '',
    ...(review.findings.length
      ? review.findings.map(
          (f) =>
            `- ${f.level} \`${escaped(f.path, true)}:${f.line}\`: ${escaped(f.rule)}: ${escaped(f.message)}`,
        )
      : ['No findings.']),
  ].join('\n');
}
