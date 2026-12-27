import fs from 'node:fs';
import path from 'node:path';
import { extractChangelogSection } from './extract-changelog.ts';
import {
  DEFAULT_ROOT_DIR,
  defaultExec,
  failWithError,
  readPackageVersion,
  runChecked,
  verifyCleanUpToDateMaster,
  type ExecFn,
} from './release-utils.ts';

export interface ReleasePrepareDeps {
  rootDir: string;
  env: Record<string, string | undefined>;
  exec: ExecFn;
  writeStdout: (text: string) => void;
}

/** Lists pending changeset files in `<rootDir>/.changeset`, excluding `README.md`. */
export function findPendingChangesets(rootDir: string): string[] {
  const changesetDir = path.join(rootDir, '.changeset');

  if (!fs.existsSync(changesetDir)) {
    return [];
  }

  return fs
    .readdirSync(changesetDir)
    .filter((name) => name.endsWith('.md') && name !== 'README.md')
    .sort();
}

/** `GITHUB_TOKEN`, or the token of the signed-in GitHub CLI. */
function resolveGithubToken({ env, exec, rootDir }: ReleasePrepareDeps): string {
  const existing = env['GITHUB_TOKEN']?.trim();

  if (existing) {
    return existing;
  }

  const result = exec(['gh', 'auth', 'token'], { cwd: rootDir, env });
  const token = result.exitCode === 0 ? result.stdout.trim() : '';

  if (token === '') {
    throw new Error('GITHUB_TOKEN is unset and GitHub CLI is not authenticated. Run "gh auth login" or set GITHUB_TOKEN.');
  }

  return token;
}

/**
 * Phase 1 of a release: versions `package.json` and `CHANGELOG.md` from the
 * pending changesets, runs the tests, pushes `release/vX.Y.Z` and opens the
 * Release PR.
 */
export function runReleasePrepare(deps: ReleasePrepareDeps): void {
  const { rootDir, exec, writeStdout } = deps;

  verifyCleanUpToDateMaster(exec, rootDir, 'release:prepare');

  if (findPendingChangesets(rootDir).length === 0) {
    throw new Error('No pending changesets found in .changeset/. Add one with "pnpm changeset" first.');
  }

  const previousVersion = readPackageVersion(rootDir);
  const env = { ...deps.env, GITHUB_TOKEN: resolveGithubToken(deps) };
  const run = (...command: string[]) => runChecked(exec, command, { cwd: rootDir, env, inheritStdio: true });

  run('pnpm', 'changeset', 'version');
  run('composer', 'test');
  run('pnpm', 'test');

  const version = readPackageVersion(rootDir);

  if (version === previousVersion) {
    throw new Error(`package.json version remained "${version}" after running "changeset version".`);
  }

  const branch = `release/v${version}`;
  const title = `chore(release): v${version}`;
  const changelog = fs.readFileSync(path.join(rootDir, 'CHANGELOG.md'), 'utf8');
  const body = [
    `## Release v${version}`,
    '',
    extractChangelogSection(changelog, version).trim(),
    '',
    '---',
    '',
    'After CI passes and this Release PR is merged into `master`, tag and publish the release:',
    '',
    '```sh',
    'git checkout master && git pull --ff-only',
    'pnpm run release:tag',
    '```',
    '',
  ].join('\n');

  run('git', 'checkout', '-b', branch);
  run('git', 'add', '-A');
  run('git', 'commit', '-m', title);
  run('git', 'push', '-u', 'origin', branch);
  run('gh', 'pr', 'create', '--base', 'master', '--head', branch, '--title', title, '--body', body);

  writeStdout('\nPhase 2: after CI is green, merge the Release PR into master, then run:\n  git checkout master && git pull --ff-only\n  pnpm run release:tag\n');
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  try {
    runReleasePrepare({
      rootDir: DEFAULT_ROOT_DIR,
      env: process.env,
      exec: defaultExec,
      writeStdout: (text) => process.stdout.write(text),
    });
  } catch (error) {
    failWithError(error);
  }
}
