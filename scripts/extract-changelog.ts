import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_ROOT_DIR, failWithError } from './release-utils.ts';

/**
 * Returns the body under `## <version>` in `CHANGELOG.md` content, up to the
 * next `## ` heading or the link definitions at the end of the file.
 *
 * @throws {Error} When the heading is missing or its body is empty.
 */
export function extractChangelogSection(content: string, version: string): string {
  const heading = `## ${version}`;
  const lines = content.replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((line) => line.trimEnd() === heading);

  if (start === -1) {
    throw new Error(`Changelog section "${heading}" was not found in CHANGELOG.md.`);
  }

  const rest = lines.slice(start + 1);
  const end = rest.findIndex((line) => line.startsWith('## ') || /^\[[^\]]+\]: /.test(line));
  const body = rest.slice(0, end === -1 ? rest.length : end).join('\n').trim();

  if (body === '') {
    throw new Error(`Changelog section "${heading}" in CHANGELOG.md is empty.`);
  }

  return `${body}\n`;
}

if (import.meta.main ?? process.argv[1] === import.meta.filename) {
  const [tagOrVersion = '', output] = process.argv.slice(2);

  try {
    const content = fs.readFileSync(path.join(DEFAULT_ROOT_DIR, 'CHANGELOG.md'), 'utf8');
    const notes = extractChangelogSection(content, tagOrVersion.replace(/^v/, ''));

    if (output) {
      fs.writeFileSync(output, notes);
    } else {
      process.stdout.write(notes);
    }
  } catch (error) {
    failWithError(error);
  }
}
