import readline from 'node:readline/promises';
import {
  DEFAULT_ROOT_DIR,
  defaultExec,
  failWithError,
  readPackageVersion,
  runChecked,
  verifyCleanUpToDateMaster,
  type ExecFn,
} from './release-utils.ts';

export interface ReleaseTagDeps {
  rootDir: string;
  exec: ExecFn;
  confirm: (promptText: string) => Promise<boolean>;
  writeStdout: (text: string) => void;
}

/** Only an explicit `y` or `yes` confirms. */
export function isConfirmedAnswer(answer: string): boolean {
  return /^y(?:es)?$/i.test(answer.trim());
}

async function defaultConfirm(promptText: string): Promise<boolean> {
  if (process.stdin.isTTY !== true) {
    throw new Error(`Input required but stdin is not a terminal: ${promptText}`);
  }

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    return isConfirmedAnswer(await rl.question(`${promptText} `));
  } finally {
    rl.close();
  }
}

/**
 * Phase 2 of a release: from a clean, up-to-date `master`, creates and pushes
 * the signed tag `vX.Y.Z` after confirmation.
 */
export async function runReleaseTag({ rootDir, exec, confirm, writeStdout }: ReleaseTagDeps): Promise<void> {
  const head = verifyCleanUpToDateMaster(exec, rootDir, 'release:tag');
  const tag = `v${readPackageVersion(rootDir)}`;
  const ref = `refs/tags/${tag}`;

  if (exec(['git', 'rev-parse', '-q', '--verify', ref], { cwd: rootDir }).exitCode === 0) {
    throw new Error(`Tag "${tag}" already exists locally. Released tags are never moved or reused.`);
  }

  if (runChecked(exec, ['git', 'ls-remote', '--tags', 'origin', ref], { cwd: rootDir }).stdout.trim() !== '') {
    throw new Error(`Tag "${tag}" already exists on origin. Released tags are never moved or reused.`);
  }

  if (!(await confirm(`Create and push signed tag ${tag} on master (${head.slice(0, 7)})? [y/N]`))) {
    writeStdout('Aborted. No tag was created or pushed.\n');

    return;
  }

  runChecked(exec, ['git', 'tag', '-s', tag, '-m', tag], { cwd: rootDir, inheritStdio: true });
  runChecked(exec, ['git', 'push', 'origin', tag], { cwd: rootDir, inheritStdio: true });
  writeStdout(`Signed tag ${tag} pushed to origin.\n`);
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  try {
    await runReleaseTag({
      rootDir: DEFAULT_ROOT_DIR,
      exec: defaultExec,
      confirm: defaultConfirm,
      writeStdout: (text) => process.stdout.write(text),
    });
  } catch (error) {
    failWithError(error);
  }
}
