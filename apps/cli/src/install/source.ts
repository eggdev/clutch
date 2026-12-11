import { Result, Schema } from 'effect';
import { parse } from 'yaml';

import { gitProgram } from '@/git';
import { pinFile, setPin } from '@/install/pin';
import { releaseAt } from '@/release';
import { fingerprint, gitBytes, safeRelative, tree } from '@/review-source';
import type { ReviewFile } from '@/review-source';
import { schemaErrors } from '@/schema-errors';

const filesList = 'clutch.files.yaml';
const Entry = Schema.Struct({
  path: Schema.String,
  rule: Schema.Literals(['managed', 'merge', 'seed']),
});
const FilesList = Schema.Struct({
  version: Schema.Literal(1),
  files: Schema.Array(Entry),
  exclude: Schema.optional(Schema.Array(Schema.String)),
});
type FilesList = typeof FilesList.Type;

/** Files copied by a fresh install, classified by their merge and owner-decision rules. */
export type TemplateSource = {
  managed: Map<string, ReviewFile>;
  merge: Map<string, ReviewFile>;
  seed: Map<string, ReviewFile>;
};

function pinned(file: ReviewFile, release: string): ReviewFile {
  const text = setPin(file.content.toString(), release.replace(/^v/u, ''));
  if (text === null) {
    return file;
  }
  const content = Buffer.from(text);
  return { mode: file.mode, content, hash: fingerprint(file.mode, content) };
}

const covers = (entry: string, file: string) =>
  entry.endsWith('/') ? file.startsWith(entry) : file === entry;

function readList(data: unknown): FilesList {
  const decoded = Schema.decodeUnknownResult(FilesList, { errors: 'all' })(data);
  if (Result.isFailure(decoded)) {
    throw new Error(
      `${filesList}: ${schemaErrors(decoded.failure)
        .map((error) => `${error.path}: ${error.message}`)
        .join('; ')}`,
    );
  }
  const list = decoded.success;
  for (const entry of list.files) {
    safeRelative(entry.path);
  }
  for (const item of list.exclude ?? []) {
    safeRelative(item);
  }
  return list;
}

/** The entry that decides `file`: the one with the longest path that covers it. */
function entryFor(list: FilesList, file: string) {
  return list.files
    .filter((entry) => covers(entry.path, file))
    .toSorted((a, b) => b.path.length - a.path.length)[0];
}

const projectVerify = (file: string) =>
  file.startsWith('.agents/skills/verify/') || file === '.claude/skills/verify';

/** Reads the committed template copy list and the files needed for fresh installation. */
export async function loadTemplateSource(
  template: string,
  revision: string,
): Promise<TemplateSource> {
  const commitBytes = await gitBytes(template, ['rev-parse', '--verify', `${revision}^{commit}`]);
  const commit = commitBytes.toString().trim();
  const exists = Bun.spawnSync([gitProgram, 'cat-file', '-e', `${commit}:${filesList}`], {
    cwd: template,
  });
  if (exists.exitCode !== 0) {
    throw new Error(
      `Clutch ${commit.slice(0, 12)} has no ${filesList}, so it cannot be installed.`,
    );
  }
  const listBytes = await gitBytes(template, ['show', `${commit}:${filesList}`]);
  const list = readList(parse(listBytes.toString()));
  const excluded = list.exclude ?? [];
  const all = await tree(
    template,
    commit,
    list.files.map((entry) => entry.path),
  );
  const managed = new Map<string, ReviewFile>();
  const merge = new Map<string, ReviewFile>();
  const seed = new Map<string, ReviewFile>();
  const byRule = { managed, merge, seed };
  for (const [file, content] of all) {
    const entry = entryFor(list, file);
    if (!excluded.some((item) => covers(item, file))) {
      if (projectVerify(file)) {
        throw new Error(
          'Project-specific verify must be generated, never copied from the template.',
        );
      }
      byRule[entry?.rule ?? 'seed'].set(file, content);
    }
  }
  for (const entry of list.files) {
    if (![...all.keys()].some((file) => covers(entry.path, file))) {
      throw new Error(`${filesList}: ${entry.path} matches no committed file.`);
    }
  }
  const release = await releaseAt(template, commit);
  const pin = managed.get(pinFile);
  if (pin && release) {
    managed.set(pinFile, pinned(pin, release));
  }
  return { managed, merge, seed };
}
