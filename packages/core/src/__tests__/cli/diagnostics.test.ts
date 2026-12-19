import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { diagnosticsCommands } from '../../cli/commands/diagnostics.js';

describe('efc tasks', () => {
  let cwd: string;
  let tasksDir: string;

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-diagnostics-'));
    tasksDir = path.join(cwd, 'src', 'tasks');
    fs.mkdirSync(tasksDir, { recursive: true });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  async function listTasks(): Promise<string[]> {
    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    await diagnosticsCommands()
      .find((command) => command.name() === 'tasks')!
      .parseAsync([], {
        from: 'user',
      });
    return log.mock.calls.map(([line]) => stripVTControlCharacters(String(line ?? '')).trim()).filter(Boolean);
  }

  it('finds a project with only an .mjs task without importing it', async () => {
    const sideEffect = path.join(cwd, 'executed');
    fs.writeFileSync(
      path.join(tasksDir, 'SendEmail.mjs'),
      `import fs from 'node:fs'; fs.writeFileSync(${JSON.stringify(sideEffect)}, 'ran');`,
    );

    expect(await listTasks()).toEqual(['Background Tasks', 'SendEmail']);
    expect(fs.existsSync(sideEffect)).toBe(false);
  });

  it('lists all supported extensions and excludes directories and unrelated files', async () => {
    for (const filename of ['TsTask.ts', 'JsTask.js', 'MtsTask.mts', 'MjsTask.mjs', 'notes.txt']) {
      fs.writeFileSync(path.join(tasksDir, filename), '');
    }
    fs.mkdirSync(path.join(tasksDir, 'nested.js'));
    fs.writeFileSync(path.join(tasksDir, 'nested.js', 'Hidden.ts'), '');

    const [heading, ...names] = await listTasks();
    expect(heading).toBe('Background Tasks');
    expect(names.sort()).toEqual(['JsTask', 'MjsTask', 'MtsTask', 'TsTask']);
  });

  it('leaves out declaration and test files (#68)', async () => {
    for (const filename of [
      'SendEmail.ts',
      'types.d.ts',
      'more.d.mts',
      'SendEmail.test.ts',
      'SendEmail.spec.mjs',
    ]) {
      fs.writeFileSync(path.join(tasksDir, filename), '');
    }

    expect(await listTasks()).toEqual(['Background Tasks', 'SendEmail']);
  });
});

describe('efc doctor', () => {
  let cwd: string;
  const invalidProject = new Error('invalid project');

  beforeEach(() => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-doctor-'));
    fs.mkdirSync(path.join(cwd, 'src', 'api'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'package.json'), '{"type":"module"}');
    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    vi.stubEnv('DATABASE_URL', undefined);
    vi.stubEnv('JWT_SECRET', undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  function runDoctor() {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw invalidProject;
    });
    const command = diagnosticsCommands().find((candidate) => candidate.name() === 'doctor')!;
    return {
      exit,
      run: () => command.parseAsync([], { from: 'user' }),
      output: () =>
        log.mock.calls.map(([line]) => stripVTControlCharacters(String(line))).join('\n'),
    };
  }

  it('allows JavaScript without a tsconfig, auth, or database', async () => {
    fs.writeFileSync(path.join(cwd, 'src', 'index.js'), '');
    fs.writeFileSync(path.join(cwd, 'src', 'types.d.ts'), '');
    const doctor = runDoctor();

    await doctor.run();

    expect(doctor.exit).not.toHaveBeenCalled();
    expect(doctor.output()).not.toContain('tsconfig.json');
    expect(doctor.output()).toContain('!  DATABASE_URL set');
    expect(doctor.output()).toContain('!  JWT_SECRET set');
    expect(doctor.output()).toContain('Required checks passed');
  });

  it.each(['src/api/route.ts', 'src/api/route.mts', 'src/api/route.cts', 'index.ts'])(
    'requires a tsconfig when %s is present',
    async (source) => {
      fs.writeFileSync(path.join(cwd, source), '');
      const doctor = runDoctor();

      await expect(doctor.run()).rejects.toBe(invalidProject);

      expect(doctor.exit).toHaveBeenCalledWith(1);
      expect(doctor.output()).toContain('✗  tsconfig.json exists');
    },
  );

  it('accepts a TypeScript project and still reads config from .env', async () => {
    fs.writeFileSync(path.join(cwd, 'src', 'index.ts'), '');
    fs.writeFileSync(path.join(cwd, 'tsconfig.json'), '{}');
    fs.writeFileSync(path.join(cwd, '.env'), 'DATABASE_URL=example\nJWT_SECRET=example\n');
    const doctor = runDoctor();

    await doctor.run();

    expect(doctor.exit).not.toHaveBeenCalled();
    expect(doctor.output()).toContain('✓  DATABASE_URL set');
    expect(doctor.output()).toContain('✓  JWT_SECRET set');
    expect(doctor.output()).toContain('All checks passed!');
  });

  it('fails when the package manifest or route directory is missing', async () => {
    fs.rmSync(path.join(cwd, 'package.json'));
    fs.rmSync(path.join(cwd, 'src'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'src'), 'not a directory');
    const doctor = runDoctor();

    await expect(doctor.run()).rejects.toBe(invalidProject);

    expect(doctor.exit).toHaveBeenCalledWith(1);
    expect(doctor.output()).toContain('✗  package.json exists');
    expect(doctor.output()).toContain('✗  src/api directory exists');
  });
});
