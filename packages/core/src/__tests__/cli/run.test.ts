import { ChildProcess, spawn } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCommand } from '../../cli/commands/run.js';

vi.mock(import('node:child_process'), async (importOriginal) => ({
  ...(await importOriginal()),
  spawn: vi.fn(),
}));

describe('efc run tests', () => {
  afterEach(() => vi.restoreAllMocks());

  it.each([
    { code: 0, signal: null, expected: 0 },
    { code: 2, signal: null, expected: 2 },
    { code: null, signal: 'SIGTERM', expected: 1 },
  ] as const)(
    'exits with $expected when Vitest exits with $code and $signal',
    ({ code, signal, expected }) => {
      const child = new ChildProcess();
      vi.mocked(spawn).mockReturnValue(child);
      vi.spyOn(console, 'log').mockImplementation(() => {});
      const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('process.exit called');
      });

      runCommand().parse(['tests'], { from: 'user' });

      expect(() => child.emit('exit', code, signal)).toThrow('process.exit called');
      expect(exit).toHaveBeenCalledWith(expected);
    },
  );
});
