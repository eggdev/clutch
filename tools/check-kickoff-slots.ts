import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { blankFences, listDocs, maskInlineCode, readDoc } from '@tools/docs-files';
import { Option } from 'effect';

/**
 * A kickoff slot is an HTML comment that starts with `kickoff:`. Kickoff
 * replaces each slot with project content, or defers it to a tracker issue,
 * and then deletes KICKOFF.md. While KICKOFF.md exists, slots are expected.
 * After that, a slot is a gap in the docs, unless it starts with
 * `deferred to <id>:`. A deferred slot to a `.clutch/issues` id needs that
 * issue, not done yet. An id of another tracker, such as a ticket or a GitHub
 * issue, is taken as written.
 */
const slot = /<!--\s*kickoff:\s*(.*?)\s*-->/u;

/** A tracker id: a `.clutch/issues` id, a ticket or Linear id such as `SHOP-1000`, or a GitHub `#12`. */
const trackerId = /^(?:[A-Z][A-Z0-9]*-\d+[a-z]?|#\d+)$/u;
const deferral = /^deferred to (\S+?):\s/u;
const issueId = /^CL-\d{3}[a-z]?$/u;

export type Slot = { file: string; line: number; text: string };

export function findSlots(file: string, content: string): Array<Slot> {
  const slots: Array<Slot> = [];
  for (const [index, line] of blankFences(content).split('\n').entries()) {
    const match = slot.exec(maskInlineCode(line));
    if (match) {
      slots.push({
        file,
        line: index + 1,
        text: Option.getOrThrow(Option.fromUndefinedOr(match[1])),
      });
    }
  }
  return slots;
}

/** The tracker id a slot is deferred to, or null when the slot is open. */
export function deferredTo(text: string): string | null {
  const id = deferral.exec(text)?.[1];
  return id && trackerId.test(id) ? id : null;
}

export async function checkKickoffSlots(
  root: string,
): Promise<{ pending: boolean; slots: Array<Slot> }> {
  const slots: Array<Slot> = [];
  for (const file of await listDocs(root)) {
    slots.push(...findSlots(file, await readDoc(root, file)));
  }
  return { pending: existsSync(path.join(root, 'KICKOFF.md')), slots };
}

/** The status in the frontmatter of `.clutch/issues/<id>.md`, or null when the file is missing. */
function issueStatus(root: string, id: string) {
  const file = path.join(root, '.clutch/issues', `${id}.md`);
  if (!existsSync(file)) {
    return null;
  }
  return /^status:\s*(\S+)/mu.exec(readFileSync(file, 'utf-8'))?.[1] ?? '';
}

/** Why each slot fails once kickoff is done. An open slot fails, and so does one deferred to a done or missing issue. */
export function slotProblems(root: string, slots: Array<Slot>): Array<string> {
  return slots.flatMap((s) => {
    const where = `${s.file}:${s.line}: ${s.text}`;
    const id = deferredTo(s.text);
    if (!id) {
      return [where];
    }
    if (!issueId.test(id)) {
      return [];
    }
    const status = issueStatus(root, id);
    if (status === null) {
      return [`${where} (.clutch/issues/${id}.md does not exist)`];
    }
    return status === 'done' ? [`${where} (${id} is done, so fill the slot)`] : [];
  });
}

/** Defers each open slot in `files`, or in every doc, to `id`. Returns the slots it changed. */
export async function deferSlots(root: string, id: string, files: Array<string> = []) {
  if (!trackerId.test(id)) {
    throw new Error(`--defer takes a tracker id, such as CL-012, SHOP-1000 or #12. Got ${id}.`);
  }
  const { slots } = await checkKickoffSlots(root);
  const open = slots.filter(
    (s) => !deferredTo(s.text) && (files.length === 0 || files.includes(s.file)),
  );
  for (const file of new Set(open.map((s) => s.file))) {
    const content = await readDoc(root, file);
    const lines = content.split('\n');
    for (const s of open.filter((item) => item.file === file)) {
      lines[s.line - 1] = (lines[s.line - 1] ?? '').replace(
        slot,
        `<!-- kickoff: deferred to ${id}: ${s.text} -->`,
      );
    }
    await writeFile(path.join(root, file), lines.join('\n'));
  }
  return open;
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: { list: { type: 'boolean' }, json: { type: 'boolean' }, defer: { type: 'string' } },
  });
  const root = process.cwd();
  if (values.defer) {
    const changed = await deferSlots(root, values.defer, positionals);
    console.log(`Deferred ${changed.length} slots to ${values.defer}.`);
    process.exit(0);
  }
  const { pending, slots } = await checkKickoffSlots(root);
  const problems = pending ? [] : slotProblems(root, slots);
  if (values.json) {
    console.log(JSON.stringify({ schemaVersion: 1, pending, slots, problems }));
  } else if (values.list) {
    console.log(
      slots.map((s) => `${s.file}:${s.line}: ${s.text}`).join('\n') ||
        'Docs have no kickoff slots.',
    );
  } else if (pending) {
    console.log(`Kickoff has not run. ${slots.length} slots wait for it. See KICKOFF.md.`);
  } else if (problems.length) {
    console.error(
      [
        `Kickoff slot check failed (${problems.length}).`,
        'Write the project content in place of each slot, delete the slot when the project has no such content, or defer it to an open issue: `bun tools/check-kickoff-slots.ts --defer <id> <file>`.',
        '',
        ...problems,
      ].join('\n'),
    );
  } else {
    console.log(
      slots.length
        ? `Each of ${slots.length} slots is deferred to an open issue.`
        : 'Docs have no kickoff slots.',
    );
  }
  if (problems.length) {
    process.exitCode = 1;
  }
}
