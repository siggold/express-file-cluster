import fs from 'node:fs';
import path from 'node:path';

/**
 * Parses one `.env` line into `[key, value]`, or `undefined` for blank lines, comments and lines
 * without `=`. Follows the dotenv conventions people rely on:
 * - a leading `export ` is dropped from the key, so the file can also be sourced by a shell;
 * - a quoted value keeps only the text inside the matching quotes, anything after them is ignored;
 * - in an unquoted value, a `#` after whitespace starts a comment (`a#b` stays as it is);
 * - `=` inside a value is kept.
 *
 * It must stay self-contained (no imports, no helpers): `efc start dev` embeds its source in the
 * generated preload, so both `.env` readers parse a file the same way.
 */
export function parseEnvLine(line: string): [string, string] | undefined {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith('#')) return undefined;
  const eq = trimmed.indexOf('=');
  if (eq === -1) return undefined;
  const key = trimmed
    .slice(0, eq)
    .trim()
    .replace(/^export\s+/, '');
  if (!key) return undefined;
  const rest = trimmed.slice(eq + 1);
  const raw = rest.trim();
  const quote = raw[0];
  if (quote === '"' || quote === "'") {
    const end = raw.indexOf(quote, 1);
    if (end !== -1) return [key, raw.slice(1, end)];
  }
  // Search before trimming, so `KEY= # note` reads as an empty value with a comment.
  const comment = rest.search(/\s#/);
  return [key, (comment === -1 ? rest : rest.slice(0, comment)).trim()];
}

// Standalone CLI invocations (`efc doctor`, `efc tasks failed`, `efc db ...`) run before
// anything has loaded .env into process.env — that only happens inside `efc start dev`'s
// spawned child. Parse .env directly so vars that only live there are still seen.
export function readEnvFile(cwd: string = process.cwd()): Record<string, string> {
  const envPath = path.join(cwd, '.env');
  if (!fs.existsSync(envPath)) return {};

  const vars: Record<string, string> = {};
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const entry = parseEnvLine(line);
    if (entry) vars[entry[0]] = entry[1];
  }
  return vars;
}

/** process.env wins over .env, matching how the dev server resolves them. */
export function envVar(key: string, cwd: string = process.cwd()): string | undefined {
  return process.env[key] || readEnvFile(cwd)[key] || undefined;
}
