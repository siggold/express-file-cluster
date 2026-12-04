import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ts from 'typescript';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCommand } from '../../cli/commands/generate.js';

describe('efc generate module names', () => {
  let cwd: string;
  let project: string;

  beforeEach(() => {
    cwd = process.cwd();
    project = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-generate-'));
    process.chdir(project);
  });

  afterEach(() => {
    process.chdir(cwd);
    fs.rmSync(project, { recursive: true, force: true });
  });

  function generate(kind: string, name: string) {
    generateCommand().parse([kind, name], { from: 'user' });
    const file = path.join('src', kind === 'task' ? 'tasks' : 'middlewares', `${name}.ts`);
    const source = fs.readFileSync(file, 'utf8');
    const { diagnostics } = ts.transpileModule(source, {
      fileName: file,
      compilerOptions: { target: ts.ScriptTarget.ES2022 },
      reportDiagnostics: true,
    });
    expect(diagnostics).toEqual([]);
    return source;
  }

  it('keeps a kebab-case task filename and produces a valid payload type', () => {
    const source = generate('task', 'send-email');
    expect(source).toContain('interface SendEmailPayload');
    expect(source).toContain('defineTask<SendEmailPayload>');
  });

  it('keeps a kebab-case middleware filename and produces a valid function name', () => {
    expect(generate('middleware', 'rate-limit-by-ip')).toContain('function rateLimitByIp(');
  });

  it('preserves existing TypeScript identifiers', () => {
    expect(generate('task', 'SendEmail')).toContain('interface SendEmailPayload');
    expect(generate('middleware', 'requestLogger')).toContain('function requestLogger(');
  });

  it('rejects names that cannot produce a valid declaration before writing a file', () => {
    const writeErr = vi.fn();
    const command = generateCommand();
    const middleware = command.commands.find((child) => child.name() === 'middleware')!;
    middleware.exitOverride().configureOutput({ writeErr });
    expect(() => command.parse(['middleware', 'class'], { from: 'user' })).toThrow();
    expect(writeErr.mock.calls.flat().join('')).toContain('Choose a different middleware name');
    expect(fs.existsSync('src')).toBe(false);
  });
});
