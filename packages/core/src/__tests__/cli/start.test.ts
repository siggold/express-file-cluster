import { spawn, spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { startCommand } from '../../cli/commands/start.js';

vi.mock('node:child_process', { spy: true });

describe('efc start dev', () => {
  let cwd: string;
  const child = new EventEmitter();

  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(spawn).mockReset();
    vi.unstubAllEnvs();
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it.each(['tsx', 'node'])('loads .env from a project path with spaces via %s', async (runner) => {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'efc dev # '));
    fs.mkdirSync(path.join(cwd, 'src'));
    fs.writeFileSync(path.join(cwd, 'src', 'index.js'), '');
    fs.writeFileSync(path.join(cwd, '.env'), 'EFC_START_TEST_VALUE=loaded\n');
    if (runner === 'tsx') {
      fs.mkdirSync(path.join(cwd, 'node_modules', '.bin'), { recursive: true });
      fs.writeFileSync(path.join(cwd, 'node_modules', '.bin', 'tsx'), '');
    }

    vi.spyOn(process, 'cwd').mockReturnValue(cwd);
    vi.spyOn(process, 'on').mockReturnValue(process);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.stubEnv('NODE_OPTIONS', '--no-warnings');
    vi.stubEnv('EFC_START_TEST_VALUE', undefined);
    const launch = vi.mocked(spawn);
    launch.mockReturnValue(child as ReturnType<typeof spawn>);

    await startCommand().parseAsync(['dev'], { from: 'user' });

    expect(launch).toHaveBeenCalledOnce();
    const [executable, , options] = launch.mock.calls[0]!;
    expect(executable).toBe(
      runner === 'tsx' ? path.join(cwd, 'node_modules', '.bin', 'tsx') : process.execPath,
    );
    expect(options?.env?.['NODE_OPTIONS']).toMatch(/^--no-warnings /);
    // Run Node without a watcher so this checks the real preload on every platform.
    const result = spawnSync(process.execPath, ['-p', 'process.env.EFC_START_TEST_VALUE'], {
      cwd,
      env: options?.env,
      encoding: 'utf8',
      timeout: 5000,
    });
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout.trim()).toBe('loaded');
  });
});
