import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scanTasks } from '../../tasks/scanner.js';
import { taskRegistry } from '../../tasks/index.js';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

describe('scanTasks', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-test-'));
    taskRegistry.clear();
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns silently when directory does not exist', async () => {
    await expect(scanTasks('/nonexistent/path/xyz')).resolves.toBeUndefined();
    expect(taskRegistry.size).toBe(0);
  });

  it('returns silently for an empty directory', async () => {
    await scanTasks(tmpDir);
    expect(taskRegistry.size).toBe(0);
  });

  it('registers a valid task from a .js file', async () => {
    const taskFile = path.join(tmpDir, 'MyTask.js');
    fs.writeFileSync(
      taskFile,
      `export default { handler: async (p) => {}, options: {}, name: '' };`,
    );

    await scanTasks(tmpDir);
    expect(taskRegistry.has('MyTask')).toBe(true);
    const def = taskRegistry.get('MyTask');
    expect(typeof def?.handler).toBe('function');
  });

  it('skips files with no valid default export and logs a warning', async () => {
    const taskFile = path.join(tmpDir, 'BadTask.js');
    fs.writeFileSync(taskFile, `export const foo = 42;`);

    await scanTasks(tmpDir);
    expect(taskRegistry.has('BadTask')).toBe(false);
  });

  it('skips unimportable files gracefully', async () => {
    const taskFile = path.join(tmpDir, 'BrokenTask.js');
    fs.writeFileSync(taskFile, `this is not valid javascript !!!`);

    await expect(scanTasks(tmpDir)).resolves.toBeUndefined();
    expect(taskRegistry.has('BrokenTask')).toBe(false);
  });

    it.skipIf(!fs.existsSync(path.resolve(import.meta.dirname, '../../../dist/index.js')))(
    'registers a task from a directory whose name contains # and spaces',
    () => {
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-tasks #2-'));
      const tasksDir = path.join(root, 'tasks');
      fs.mkdirSync(tasksDir, { recursive: true });
      fs.writeFileSync(
        path.join(tasksDir, 'HashTask.mjs'),
        `export default { handler: async () => {}, options: {}, name: '' };`,
      );

      try {
        const indexUrl = pathToFileURL(
          path.resolve(import.meta.dirname, '../../../dist/index.js'),
        ).href;
        const tasksUrl = pathToFileURL(
          path.resolve(import.meta.dirname, '../../../dist/tasks/index.js'),
        ).href;
        const script = `
          import { ignite } from ${JSON.stringify(indexUrl)};
          import { taskRegistry } from ${JSON.stringify(tasksUrl)};
          process.chdir(${JSON.stringify(root)});
          const handle = await ignite({ port: 0, cluster: false, logging: false });
          try {
            console.log(JSON.stringify({ registered: taskRegistry.has('HashTask') }));
          } finally {
            await handle?.close();
          }
        `;
        const out = execFileSync(process.execPath, ['--input-type=module'], {
          input: script,
          encoding: 'utf8',
        });
        expect(JSON.parse(out.trim())).toEqual({ registered: true });
      } finally {
        fs.rmSync(root, { recursive: true, force: true });
      }
    },
  );
});
