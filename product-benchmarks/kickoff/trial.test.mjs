import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

const { rate, report } = await import(new URL('trial.mjs', import.meta.url));
const { digest, record, verify } = await import(new URL('evaluate.mjs', import.meta.url));

function fixture(t) {
  const run = mkdtempSync(path.join(tmpdir(), 'trial-test-'));
  t.after(() => rmSync(run, { recursive: true, force: true }));
  mkdirSync(path.join(run, 'base'));
  mkdirSync(path.join(run, 'private'));
  const files = {};
  for (const file of ['brief.md', 'spec.json', 'extension.md', 'journey.mjs']) {
    const target = path.join(run, 'private', file);
    writeFileSync(target, file);
    files[file] = digest(target);
  }
  writeFileSync(path.join(run, 'brief.md'), 'brief.md');
  record(path.join(run, 'manifest.json'), { files });
  const html = path.join(run, 'base/review.html');
  writeFileSync(html, 'first attempt');
  record(path.join(run, 'base/result.json'), { files, passed: true, artifact: digest(html) });
  return run;
}
test('human judgments stay separate from a passing technical check and cannot be overwritten', (t) => {
  const run = fixture(t);
  assert.equal(report([run])[0].owner, 'unrated');
  assert.throws(() => rate(run, 'base', 'ship', '0', '1', 'test'), /Provide/u);
  assert.throws(() => rate(run, '../', 'ship', '4', '4', 'test'), /Expected/u);
  rate(run, 'base', 'reject', '2', '3', 'Too much chrome');
  assert.throws(() => rate(run, 'base', 'ship', '5', '5', 'test'), /EEXIST/u);
  const [result] = report([run]);
  assert.equal(result.passed, true);
  assert.equal(result.owner.verdict, 'reject');
  assert.equal(result.owner.feedback, 'Too much chrome');
});
test('detects changes to evidence or private cases', (t) => {
  const run = fixture(t);
  verify(run);
  writeFileSync(path.join(run, 'private/journey.mjs'), 'replacement');
  assert.throws(() => verify(run), /Suite changed/u);
  writeFileSync(path.join(run, 'base/review.html'), 'replacement');
  assert.throws(() => rate(run, 'base', 'ship', '5', '5', 'test'), /artifact changed/u);
});
