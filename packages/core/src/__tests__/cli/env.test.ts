import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { envVar, parseEnvLine, readEnvFile } from '../../cli/env.js';

describe('readEnvFile', () => {
  let cwd: string | undefined;

  afterEach(() => {
    vi.unstubAllEnvs();
    if (cwd) fs.rmSync(cwd, { recursive: true, force: true });
    cwd = undefined;
  });

  function withEnvFile(content: string): string {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'efc-env-'));
    fs.writeFileSync(path.join(cwd, '.env'), content);
    return cwd;
  }

  it('strips export prefixes, inline comments and quotes, and keeps = in values', () => {
    const dir = withEnvFile(
      ['export KEY1=hello', 'KEY2=value # trailing comment', 'KEY3="quoted" # c', 'KEY4=a=b'].join(
        '\n',
      ),
    );

    expect(readEnvFile(dir)).toEqual({ KEY1: 'hello', KEY2: 'value', KEY3: 'quoted', KEY4: 'a=b' });
  });

  it('reads CRLF line endings and empty values', () => {
    const dir = withEnvFile(
      'A=1\r\nEMPTY=\r\nQUOTED_EMPTY=""\r\nCOMMENT_ONLY= # nothing\r\nB="two"\r\n',
    );

    expect(readEnvFile(dir)).toEqual({
      A: '1',
      EMPTY: '',
      QUOTED_EMPTY: '',
      COMMENT_ONLY: '',
      B: 'two',
    });
  });

  it('lets process.env win over .env', () => {
    const dir = withEnvFile('EFC_ENV_TEST_KEY=from-file\n');
    vi.stubEnv('EFC_ENV_TEST_KEY', 'from-env');

    expect(envVar('EFC_ENV_TEST_KEY', dir)).toBe('from-env');
  });
});

describe('parseEnvLine', () => {
  it.each([
    ['KEY=a#b', ['KEY', 'a#b']],
    ['KEY=#not-a-comment', ['KEY', '#not-a-comment']],
    ['KEY=a #b', ['KEY', 'a']],
    ['KEY=a\t# tab comment', ['KEY', 'a']],
    ["KEY='single # not a comment' # comment", ['KEY', 'single # not a comment']],
    ['KEY="a"b', ['KEY', 'a']],
    ['KEY="unterminated # c', ['KEY', '"unterminated']],
    ['export   SPACED = value ', ['SPACED', 'value']],
    ['exported=1', ['exported', '1']],
    [
      'DATABASE_URL=postgres://u:p@h:5432/db?ssl=true # local',
      ['DATABASE_URL', 'postgres://u:p@h:5432/db?ssl=true'],
    ],
  ] as const)('%s', (line, expected) => {
    expect(parseEnvLine(line)).toEqual(expected);
  });

  it.each(['', '   ', '# comment', '  # indented comment', 'NO_EQUALS', '=value'])(
    'skips %j',
    (line) => {
      expect(parseEnvLine(line)).toBeUndefined();
    },
  );
});
