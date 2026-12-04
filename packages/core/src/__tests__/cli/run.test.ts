import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));

import { spawn } from 'node:child_process';
import { runCommand } from '../../cli/commands/run.js';

const mockSpawn = vi.mocked(spawn);

type FakeChild = { emit: (event: string, ...args: unknown[]) => boolean };

function fakeChild(): FakeChild {
  const child = new EventEmitter();
  mockSpawn.mockReturnValue(child as unknown as ReturnType<typeof spawn>);
  return child;
}

async function runTestsCommand(): Promise<FakeChild> {
  const child = fakeChild();
  await runCommand().parseAsync(['tests'], { from: 'user' });
  return child;
}

describe('run tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('exits 1 when Vitest is killed by a signal', async () => {
    const exit = vi.spyOn(process, 'exit');
    exit.mockImplementation(() => undefined as never);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const child = await runTestsCommand();

    expect(mockSpawn).toHaveBeenCalledWith('npx', ['vitest', 'run'], {
      stdio: 'inherit',
    });
    child.emit('exit', null, 'SIGTERM');
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('exits with the Vitest exit code on a normal run', async () => {
    const exit = vi.spyOn(process, 'exit');
    exit.mockImplementation(() => undefined as never);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const child = await runTestsCommand();

    child.emit('exit', 1, null);
    expect(exit).toHaveBeenCalledWith(1);
  });

  it('exits 0 when Vitest passes', async () => {
    const exit = vi.spyOn(process, 'exit');
    exit.mockImplementation(() => undefined as never);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const child = await runTestsCommand();

    child.emit('exit', 0, null);
    expect(exit).toHaveBeenCalledWith(0);
  });
});
