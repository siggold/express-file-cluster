import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildCommand } from '../../cli/commands/build.js';

describe('efc build prod', () => {
  let cwd: string;
  const originalCwd = process.cwd();

  afterEach(() => {
    vi.restoreAllMocks();
    process.chdir(originalCwd);
    fs.rmSync(cwd, { recursive: true, force: true });
  });

  it('emits .cjs/.cts routes and their CommonJS helper, skipping declarations and tests', async () => {
    // Inside the repo so findBin() walks up to the workspace node_modules.
    cwd = fs.mkdtempSync(path.join(process.cwd(), '.tmp-efc-build-'));
    fs.mkdirSync(path.join(cwd, 'src', 'api'), { recursive: true });
    fs.writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ type: 'commonjs' }));
    fs.writeFileSync(
      path.join(cwd, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { strict: true }, include: ['src/index.ts'] }),
    );
    fs.writeFileSync(path.join(cwd, 'src', 'index.ts'), 'export {};\n');
    fs.writeFileSync(path.join(cwd, 'src', 'api', 'helper.cjs'), "exports.message = () => 'ok';\n");
    fs.writeFileSync(
      path.join(cwd, 'src', 'api', 'health.cjs'),
      "const { message } = require('./helper.cjs');\n" +
        'exports.GET = (req, res) => res.json({ ok: message() });\n',
    );
    fs.writeFileSync(
      path.join(cwd, 'src', 'api', 'users.cts'),
      'export const GET = (req: unknown, res: { json: (body: unknown) => void }) =>\n' +
        '  res.json({ users: [] });\n',
    );
    for (const name of [
      'types.d.ts',
      'types.d.mts',
      'types.d.cts',
      'health.test.cjs',
      'users.test.cts',
    ]) {
      fs.writeFileSync(path.join(cwd, 'src', 'api', name), 'export {};\n');
    }

    process.chdir(cwd);
    vi.spyOn(console, 'log').mockImplementation(() => {});
    await buildCommand().parseAsync(['prod'], { from: 'user' });

    const distApi = path.join(cwd, 'dist', 'src', 'api');
    await vi.waitFor(
      () => {
        expect(fs.existsSync(path.join(cwd, 'dist', 'src', 'index.js'))).toBe(true);
        expect(fs.existsSync(path.join(distApi, 'health.cjs'))).toBe(true);
        expect(fs.existsSync(path.join(distApi, 'users.cjs'))).toBe(true);
        expect(fs.existsSync(path.join(distApi, 'helper.cjs'))).toBe(true);
      },
      { timeout: 30_000, interval: 100 },
    );

    // Emitted routes must actually load and serve, not just exist.
    const requireFromDist = createRequire(path.join(distApi, 'health.cjs'));
    const health = requireFromDist('./health.cjs') as {
      GET: (req: unknown, res: { json: (body: unknown) => void }) => void;
    };
    let body: unknown;
    health.GET(null, {
      json: (value: unknown) => {
        body = value;
      },
    });
    expect(body).toEqual({ ok: 'ok' });

    const users = requireFromDist('./users.cjs') as {
      GET: (req: unknown, res: { json: (body: unknown) => void }) => void;
    };
    users.GET(null, {
      json: (value: unknown) => {
        body = value;
      },
    });
    expect(body).toEqual({ users: [] });

    const emitted = fs.readdirSync(distApi);
    expect(emitted.filter((name) => name.includes('.d.') || name.includes('.test.'))).toEqual([]);
  }, 60_000);
});
