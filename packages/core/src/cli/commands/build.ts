import { Command } from 'commander';
import { spawn } from 'node:child_process';
import path from 'node:path';
import fs from 'node:fs';
import pc from 'picocolors';

export function buildCommand(): Command {
  const cmd = new Command('build');

  cmd
    .argument('<mode>', 'prod')
    .description('Build the application for production')
    .action((mode: string) => {
      if (mode !== 'prod') {
        console.error(pc.red(`Unknown build mode: ${mode}. Use 'prod'.`));
        process.exit(1);
      }
      buildProd();
    });

  return cmd;
}

function findBin(name: string): string {
  let dir = process.cwd();
  while (true) {
    const candidate = path.join(dir, 'node_modules', '.bin', name);
    if (fs.existsSync(candidate)) return candidate;
    const parent = path.dirname(dir);
    if (parent === dir) return name; // fell off root, hope it's on PATH
    dir = parent;
  }
}

// Routes and tasks are discovered by scanning the filesystem at runtime, so bundling
// from src/index.ts would leave them out of dist/ entirely (and bundling each file would
// duplicate shared modules like models). Instead every source file is transpiled 1:1:
// src/api/users.ts → dist/src/api/users.js, with efc.config.ts → dist/efc.config.js.
// tsup's CLI can't turn bundling off, so the config is generated per build.
function hasCjsSources(dir: string): boolean {
  if (!fs.existsSync(dir)) return false;
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    if (item.isDirectory()) {
      if (item.name !== '__tests__' && hasCjsSources(path.join(dir, item.name))) return true;
    } else if (
      /\.(cts|cjs)$/.test(item.name) &&
      !/\.d\.cts$/.test(item.name) &&
      !/\.test\./.test(item.name)
    ) {
      return true;
    }
  }
  return false;
}

function writeAppTsupConfigs(cwd: string): string[] {
  const pkgPath = path.join(cwd, 'package.json');
  const isEsm =
    fs.existsSync(pkgPath) &&
    (JSON.parse(fs.readFileSync(pkgPath, 'utf8')) as { type?: string }).type === 'module';
  const exclusions = ['!src/**/*.d.{ts,mts,cts}', '!src/**/*.test.*', '!src/**/__tests__/**'];
  const render = (entry: string[], format: string, clean: boolean, cjsExtension = false) =>
    `export default {
  entry: ${JSON.stringify(entry)},
  outDir: 'dist',
  format: ['${format}'],
  bundle: false,
  splitting: false,
  clean: ${clean},
  sourcemap: true,
  platform: 'node',
  target: 'node18',${cjsExtension ? "\n  outExtension: () => ({ js: '.cjs' })," : ''}
  esbuildOptions(options) {
    options.outbase = '.';
  },
};
`;
  const cacheDir = path.join(cwd, 'node_modules', '.cache', 'efc');
  fs.mkdirSync(cacheDir, { recursive: true });
  const mainEntry = [
    'src/**/*.{ts,mts,js,mjs}',
    ...['efc.config.ts', 'efc.config.js'].filter((f) => fs.existsSync(path.join(cwd, f))),
    ...exclusions,
  ];
  const mainPath = path.join(cacheDir, 'tsup.config.mjs');
  fs.writeFileSync(mainPath, render(mainEntry, isEsm ? 'esm' : 'cjs', true));
  const configs = [mainPath];
  // .cts/.cjs sources are emitted as .cjs in a second, sequential pass: the
  // scanner accepts them, and require('./helper.cjs') keeps resolving because
  // the helper keeps its .cjs name instead of becoming .js.
  if (hasCjsSources(path.join(cwd, 'src'))) {
    const cjsPath = path.join(cacheDir, 'tsup.cjs.config.mjs');
    fs.writeFileSync(cjsPath, render(['src/**/*.{cts,cjs}', ...exclusions], 'cjs', false, true));
    configs.push(cjsPath);
  }
  return configs;
}

function hasTsupConfig(): boolean {
  const cwd = process.cwd();
  return ['tsup.config.ts', 'tsup.config.js', 'tsup.config.mjs', 'tsup.config.cjs'].some((f) =>
    fs.existsSync(path.join(cwd, f)),
  );
}

function findTsConfig(): string | null {
  const cwd = process.cwd();
  const tsconfig = path.join(cwd, 'tsconfig.json');
  return fs.existsSync(tsconfig) ? tsconfig : null;
}

function buildProd(): void {
  console.log(pc.cyan('[EFC] Building for production…'));

  const tsconfig = findTsConfig();
  if (!tsconfig) {
    // JavaScript project — nothing to typecheck, but routes/tasks still need to land in dist/.
    transpile();
    return;
  }

  const tsc = spawn(findBin('tsc'), ['--noEmit', '--project', tsconfig], { stdio: 'inherit' });

  tsc.on('exit', (code) => {
    if (code !== 0) {
      console.error(pc.red('[EFC] TypeScript errors found. Fix them before building.'));
      process.exit(1);
    }
    transpile();
  });
}

// JavaScript projects need no transpiling (tsup can't even load without typescript
// installed): mirror src/ and efc.config.js into dist/ with the same layout tsup
// would produce, so `efc start prod` and `efc db --dist` find the same paths.
function copyJsProject(cwd: string): void {
  const dist = path.join(cwd, 'dist');
  fs.rmSync(dist, { recursive: true, force: true });
  fs.cpSync(path.join(cwd, 'src'), path.join(dist, 'src'), {
    recursive: true,
    filter: (src) => !/(\.test\.[cm]?js$|[\\/]__tests__([\\/]|$))/.test(src),
  });
  for (const f of ['efc.config.js', 'efc.config.mjs']) {
    if (fs.existsSync(path.join(cwd, f))) fs.copyFileSync(path.join(cwd, f), path.join(dist, f));
  }
  console.log(pc.green('[EFC] Build complete → dist/ (JavaScript copied as-is)'));
}

function transpile(): void {
  let tsupArgSets: string[][];
  const cwd = process.cwd();
  if (hasTsupConfig()) {
    tsupArgSets = [[]];
  } else {
    const hasTs = fs.existsSync(path.join(cwd, 'src', 'index.ts'));
    if (!hasTs && !fs.existsSync(path.join(cwd, 'src', 'index.js'))) {
      console.error(pc.red('[EFC] Could not find entry point. Expected src/index.ts'));
      process.exit(1);
      return;
    }
    if (!hasTs && !findTsConfig()) {
      copyJsProject(cwd);
      return;
    }
    tsupArgSets = writeAppTsupConfigs(cwd).map((config) => ['--config', config]);
  }

  const runTsup = (index: number): void => {
    const tsup = spawn(findBin('tsup'), tsupArgSets[index]!, { stdio: 'inherit' });
    tsup.on('exit', (tsupCode) => {
      if (tsupCode !== 0) {
        process.exit(tsupCode ?? 1);
      } else if (index + 1 < tsupArgSets.length) {
        runTsup(index + 1);
      } else {
        console.log(pc.green('[EFC] Build complete → dist/'));
      }
    });
  };
  runTsup(0);
}
