/**
 * Test and declaration files that sit next to routes or tasks are not modules to load:
 * `*.test.*`, `*.spec.*` and `*.d.ts` / `*.d.mts` / `*.d.cts`. `efc build prod` leaves the
 * same files out (with `__tests__/` directories), so dev and production agree on what counts.
 */
const IGNORED_FILE_RE = /\.(test|spec)\.[^.]+$|\.d\.[cm]?ts$/;

/** Directories whose contents are never routes or tasks. */
export const IGNORED_DIR = '__tests__';

export function isIgnoredSourceFile(name: string): boolean {
  return IGNORED_FILE_RE.test(name);
}
