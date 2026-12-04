
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { generateCommand } from '../../cli/commands/generate.js';

describe('efc generate', () => {
  let cwd: string;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-generate-'));
    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  async function generate(...args: string[]) {
    await generateCommand().parseAsync(args, { from: 'user' });
  }

  it('generates valid JavaScript route, task and middleware files without TypeScript syntax', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    await generate('route', 'users');
    await generate('task', 'SendEmail');
    await generate('middleware', 'authorize');

    const routePath = path.join(cwd, 'src/api/users.js');
    const taskPath = path.join(cwd, 'src/tasks/SendEmail.js');
    const middlewarePath = path.join(cwd, 'src/middlewares/authorize.js');

    const route = fs.readFileSync(routePath, 'utf8');
    const task = fs.readFileSync(taskPath, 'utf8');
    const middleware = fs.readFileSync(middlewarePath, 'utf8');

    expect(route).not.toContain('import type');
    expect(route).not.toContain(': Request');
    expect(route).not.toContain('RouteMeta');

    expect(task).not.toContain('interface');
    expect(task).not.toContain('defineTask<');

    expect(middleware).not.toContain('import type');
    expect(middleware).not.toContain(': Request');
    expect(middleware).not.toContain(': void');

    for (const filePath of [routePath, taskPath, middlewarePath]) {
      execFileSync(process.execPath, ['--check', filePath]);
    }

    expect(log).toHaveBeenCalled();
  });

  it('keeps TypeScript output when tsconfig.json exists', async () => {
    fs.writeFileSync(path.join(cwd, 'tsconfig.json'), '{}');
    vi.spyOn(console, 'log').mockImplementation(() => {});

    await generate('route', 'users');
    await generate('task', 'SendEmail');
    await generate('middleware', 'authorize');

    expect(fs.existsSync(path.join(cwd, 'src/api/users.ts'))).toBe(true);
    expect(fs.existsSync(path.join(cwd, 'src/tasks/SendEmail.ts'))).toBe(true);
    expect(fs.existsSync(path.join(cwd, 'src/middlewares/authorize.ts'))).toBe(true);

    const route = fs.readFileSync(path.join(cwd, 'src/api/users.ts'), 'utf8');
    const task = fs.readFileSync(path.join(cwd, 'src/tasks/SendEmail.ts'), 'utf8');
    const middleware = fs.readFileSync(path.join(cwd, 'src/middlewares/authorize.ts'), 'utf8');

    expect(route).toContain('import type');
    expect(route).toContain('RouteMeta');

    expect(task).toContain('interface SendEmailPayload');
    expect(task).toContain('defineTask<SendEmailPayload>');

    expect(middleware).toContain('import type');
    expect(middleware).toContain(': Request');
  });
});
