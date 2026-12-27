import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { extractChangelogSection } from './extract-changelog.ts';
import { findPendingChangesets } from './release-prepare.ts';
import { isConfirmedAnswer, runReleaseTag } from './release-tag.ts';
import { DEFAULT_ROOT_DIR, type ExecFn } from './release-utils.ts';

const CHANGELOG = `# Changelog

## 1.3.0

### Minor Changes

- New thing.

## [1.2.0] - 2026-11-21

- Old thing.

[1.2.0]: https://example.com
`;

test('extracts only the section of the requested version', () => {
  assert.equal(extractChangelogSection(CHANGELOG, '1.3.0'), '### Minor Changes\n\n- New thing.\n');
  assert.throws(() => extractChangelogSection(CHANGELOG, '9.9.9'), /was not found/);
});

test('lists pending changesets without the README', (t) => {
  const rootDir = fs.mkdtempSync(path.join(os.tmpdir(), 'drange-'));
  t.after(() => fs.rmSync(rootDir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(rootDir, '.changeset'));

  for (const name of ['README.md', 'config.json', 'b.md', 'a.md']) {
    fs.writeFileSync(path.join(rootDir, '.changeset', name), '');
  }

  assert.deepEqual(findPendingChangesets(rootDir), ['a.md', 'b.md']);
});

test('confirms only on an explicit yes', () => {
  assert.ok(isConfirmedAnswer(' Yes '));
  assert.ok(!isConfirmedAnswer(''));
  assert.ok(!isConfirmedAnswer('yep'));
});

/** A fake git on a clean, up-to-date master. */
function fakeGit(overrides: Record<string, { exitCode?: number; stdout?: string }> = {}) {
  const calls: string[] = [];
  const replies: Record<string, { exitCode?: number; stdout?: string }> = {
    'git symbolic-ref': { stdout: 'master\n' },
    'git rev-parse HEAD': { stdout: 'abc1234def\n' },
    'git rev-parse origin/master': { stdout: 'abc1234def\n' },
    'git rev-parse -q': { exitCode: 1 },
    ...overrides,
  };
  const exec: ExecFn = (command) => {
    const line = command.join(' ');
    calls.push(line);
    const key = Object.keys(replies).find((prefix) => line.startsWith(prefix));

    return { exitCode: 0, stdout: '', stderr: '', ...(key ? replies[key] : {}) };
  };

  return { exec, calls };
}

function tagWith(exec: ExecFn, confirmed = true) {
  return runReleaseTag({
    rootDir: DEFAULT_ROOT_DIR,
    exec,
    confirm: async () => confirmed,
    writeStdout: () => {},
  });
}

test('creates and pushes a signed tag after confirmation', async () => {
  const { exec, calls } = fakeGit();
  await tagWith(exec);
  assert.ok(calls.some((call) => call.startsWith('git tag -s v')));
  assert.ok(calls.some((call) => call.startsWith('git push origin v')));
});

test('creates no tag without confirmation', async () => {
  const { exec, calls } = fakeGit();
  await tagWith(exec, false);
  assert.ok(!calls.some((call) => call.startsWith('git tag')));
});

test('refuses to run off master, on a dirty tree or for an existing tag', async () => {
  const cases = [
    [{ 'git symbolic-ref': { stdout: 'feature\n' } }, /"master" branch/],
    [{ 'git status': { stdout: ' M x\n' } }, /not clean/],
    [{ 'git rev-parse origin/master': { stdout: 'fff\n' } }, /does not match/],
    [{ 'git rev-parse -q': { exitCode: 0 } }, /exists locally/],
    [{ 'git ls-remote': { stdout: 'abc refs/tags/v1.2.0\n' } }, /exists on origin/],
  ] as const;

  for (const [overrides, message] of cases) {
    const { exec, calls } = fakeGit(overrides);
    await assert.rejects(tagWith(exec), message);
    assert.ok(!calls.some((call) => call.startsWith('git tag')));
  }
});
