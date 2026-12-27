import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_ROOT_DIR = path.resolve(import.meta.dirname, '..');

export interface ExecOptions {
  cwd?: string;
  env?: Record<string, string | undefined>;
  /** Stream stdin/stdout/stderr directly to the user's terminal. */
  inheritStdio?: boolean;
}

export interface ExecResult {
  exitCode: number;
  stdout: string;
  stderr: string;
}

/** Injectable command runner, so tests can replace git, gh and pnpm. */
export type ExecFn = (command: string[], options?: ExecOptions) => ExecResult;

export const defaultExec: ExecFn = ([binary, ...args], options) => {
  const result = spawnSync(binary, args, {
    cwd: options?.cwd,
    env: { ...process.env, ...options?.env },
    stdio: options?.inheritStdio ? 'inherit' : ['ignore', 'pipe', 'pipe'],
    encoding: 'utf8',
  });

  return {
    exitCode: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.error?.message ?? result.stderr ?? '',
  };
};

/** Runs a command and throws if it exits with a non-zero status. */
export function runChecked(exec: ExecFn, command: string[], options?: ExecOptions): ExecResult {
  const result = exec(command, options);

  if (result.exitCode !== 0) {
    const detail = result.stderr.trim() || result.stdout.trim();
    const suffix = detail === '' ? '' : `: ${detail}`;

    throw new Error(`Command "${command.join(' ')}" failed with exit code ${result.exitCode}${suffix}`);
  }

  return result;
}

/** Reads the `version` field from `<rootDir>/package.json`. */
export function readPackageVersion(rootDir: string): string {
  const packagePath = path.join(rootDir, 'package.json');
  const { version } = JSON.parse(fs.readFileSync(packagePath, 'utf8')) as { version?: unknown };

  if (typeof version !== 'string' || version === '') {
    throw new Error(`Could not read a valid "version" from ${packagePath}.`);
  }

  return version;
}

/**
 * Verifies the repository is on `master`, has a clean working tree and matches
 * `origin/master`. Returns the `HEAD` commit SHA.
 */
export function verifyCleanUpToDateMaster(exec: ExecFn, rootDir: string, scriptLabel: string): string {
  const options = { cwd: rootDir };
  const branch = exec(['git', 'symbolic-ref', '--quiet', '--short', 'HEAD'], options).stdout.trim();

  if (branch !== 'master') {
    throw new Error(`${scriptLabel} must be run on the "master" branch (current: "${branch || 'detached HEAD'}").`);
  }

  if (runChecked(exec, ['git', 'status', '--porcelain'], options).stdout.trim() !== '') {
    throw new Error(`Working tree is not clean. Commit or stash changes before running ${scriptLabel}.`);
  }

  runChecked(exec, ['git', 'fetch', 'origin', 'master'], options);

  const head = runChecked(exec, ['git', 'rev-parse', 'HEAD'], options).stdout.trim();
  const originMaster = runChecked(exec, ['git', 'rev-parse', 'origin/master'], options).stdout.trim();

  if (head !== originMaster) {
    throw new Error(`Local "master" does not match "origin/master". Sync "master" before running ${scriptLabel}.`);
  }

  return head;
}

export function failWithError(error: unknown): never {
  process.stderr.write(`Error: ${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
