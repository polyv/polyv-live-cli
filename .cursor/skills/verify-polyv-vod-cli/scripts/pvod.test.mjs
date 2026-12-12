import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

const repoRoot = join(import.meta.dirname, '..', '..', '..', '..');
const pvod = join(import.meta.dirname, 'pvod.mjs');
const cliEntry = join(repoRoot, 'packages', 'vod-cli', 'dist', 'index.js');
const REQUIRED = ['POLYV_VOD_USER_ID', 'POLYV_VOD_SECRET_KEY', 'POLYV_VOD_WRITE_TOKEN'];

function token(label) {
  return `${label}-${randomBytes(8).toString('hex')}`;
}

function scratch() {
  const root = mkdtempSync(join(tmpdir(), 'pvod-load-'));
  writeFileSync(join(root, 'package.json'), `${JSON.stringify({ name: 'polyv-live' })}\n`);
  return root;
}

function childEnv(root, creds = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('POLYV_VOD_') || key.startsWith('POLYV_VERIFY_')) delete env[key];
  }
  env.POLYV_VERIFY_REPO_ROOT = root;
  env.POLYV_VERIFY_VOD_CLI_ENTRY = cliEntry;
  for (const [key, value] of Object.entries(creds)) env[key] = value;
  return env;
}

function run(root, args, creds = {}) {
  return spawnSync(process.execPath, [pvod, ...args], {
    cwd: repoRoot,
    env: childEnv(root, creds),
    encoding: 'utf8'
  });
}

function creds() {
  return {
    POLYV_VOD_USER_ID: token('user'),
    POLYV_VOD_SECRET_KEY: token('secret'),
    POLYV_VOD_WRITE_TOKEN: token('write')
  };
}

function runId(root) {
  return readFileSync(join(root, '.verify', 'polyv-vod-cli', 'current'), 'utf8').trim();
}

function home(root, id = runId(root)) {
  return join(root, '.verify', 'polyv-vod-cli', 'runs', id, 'home');
}

function accounts(root) {
  return JSON.parse(readFileSync(join(home(root), 'accounts.json'), 'utf8'));
}

function evidence(root) {
  const id = runId(root);
  return readFileSync(join(root, '.verify', 'polyv-vod-cli', 'runs', id, 'commands.jsonl'), 'utf8');
}

function assertHidden(text, secretValues) {
  for (const value of secretValues) {
    assert.equal(text.includes(value), false);
  }
}

function begin(root, creds = {}) {
  const started = run(root, ['start', '--label', 'load-account'], creds);
  assert.equal(started.status, 0);
}

function writeEnvFile(root, relativePath, values) {
  const path = join(root, relativePath);
  mkdirSync(join(path, '..'), { recursive: true });
  const body = Object.entries(values)
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  writeFileSync(path, `${body}\n`, { mode: 0o600 });
}

test('load-account is refused when the three required keys are absent', () => {
  assert.equal(existsSync(cliEntry), true);
  const root = scratch();
  try {
    begin(root);
    const result = run(root, ['load-account']);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ABSENT credentials/);
    for (const key of REQUIRED) assert.match(result.stdout, new RegExp(key));
    assert.equal(existsSync(join(home(root), 'accounts.json')), false);
    assertHidden(`${result.stdout}\n${result.stderr}\n${evidence(root)}`, ['your_secret_key', 'your_write_token']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('example placeholders do not count as credentials', () => {
  const root = scratch();
  try {
    writeEnvFile(root, 'packages/vod-sdk/.env.test', {
      POLYV_VOD_USER_ID: 'your_user_id',
      POLYV_VOD_SECRET_KEY: 'your_secret_key',
      POLYV_VOD_WRITE_TOKEN: 'your_write_token'
    });
    begin(root);
    const result = run(root, ['load-account']);
    assert.equal(result.status, 1);
    assert.match(result.stdout, /ABSENT credentials/);
    assert.equal(existsSync(join(home(root), 'accounts.json')), false);
    assertHidden(`${result.stdout}\n${result.stderr}\n${evidence(root)}`, ['your_secret_key', 'your_write_token', 'your_user_id']);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('environment keys stay out of the CLI until load-account saves the isolated account', () => {
  const root = scratch();
  const values = creds();
  try {
    begin(root, values);
    const blocked = run(root, ['video', 'search', '--source', 'verify-polyv-vod-cli'], values);
    assert.equal(blocked.status, 1);
    assert.equal(blocked.stdout, '');
    assert.match(blocked.stderr, /No VOD credentials configured/);
    assert.equal(existsSync(join(home(root), 'accounts.json')), false);

    const loaded = run(root, ['load-account'], values);
    assert.equal(loaded.status, 0);
    assert.match(loaded.stdout, /Account "verify" saved and set as default/);
    const saved = accounts(root);
    assert.equal(saved.defaultAccount, 'verify');
    assert.equal(saved.accounts.verify.userId, values.POLYV_VOD_USER_ID);
    assert.match(saved.accounts.verify.secretKey, /^enc:v1:/);
    assert.match(saved.accounts.verify.writeToken, /^enc:v1:/);
    assert.equal(Object.hasOwn(saved.accounts.verify, 'appId'), false);

    const status = run(root, ['auth', 'status'], values);
    assert.equal(status.status, 0);
    assert.equal(status.stdout, 'Logged in (verify)\n');

    const leaked = [values.POLYV_VOD_USER_ID, values.POLYV_VOD_SECRET_KEY, values.POLYV_VOD_WRITE_TOKEN];
    assertHidden(`${loaded.stdout}\n${loaded.stderr}\n${status.stdout}\n${status.stderr}\n${evidence(root)}`, leaked);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a gitignored .env.test loads, and the environment wins when both are set', () => {
  const root = scratch();
  const fileValues = creds();
  const envValues = creds();
  try {
    writeEnvFile(root, 'packages/vod-sdk/.env.test', fileValues);
    begin(root);
    const fromFile = run(root, ['load-account']);
    assert.equal(fromFile.status, 0);
    assert.equal(accounts(root).accounts.verify.userId, fileValues.POLYV_VOD_USER_ID);
    assertHidden(`${fromFile.stdout}\n${fromFile.stderr}\n${evidence(root)}`, Object.values(fileValues));

    const overridden = run(root, ['load-account'], envValues);
    assert.equal(overridden.status, 0);
    assert.match(overridden.stdout, /Account "verify" saved and set as default/);
    const saved = accounts(root);
    assert.equal(Object.keys(saved.accounts).length, 1);
    assert.equal(saved.accounts.verify.userId, envValues.POLYV_VOD_USER_ID);
    assertHidden(
      `${overridden.stdout}\n${overridden.stderr}\n${evidence(root)}`,
      [...Object.values(fileValues), ...Object.values(envValues)]
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('optional app credentials are saved only as a pair', () => {
  const root = scratch();
  const values = {
    ...creds(),
    POLYV_VOD_APP_ID: token('app'),
    POLYV_VOD_APP_SECRET: token('appsecret')
  };
  try {
    begin(root);
    const half = { ...creds(), POLYV_VOD_APP_ID: token('app') };
    const halfResult = run(root, ['load-account'], half);
    assert.equal(halfResult.status, 0);
    assert.equal(Object.hasOwn(accounts(root).accounts.verify, 'appId'), false);
    assertHidden(`${halfResult.stdout}\n${halfResult.stderr}\n${evidence(root)}`, Object.values(half));

    const full = run(root, ['load-account'], values);
    assert.equal(full.status, 0);
    const saved = accounts(root).accounts.verify;
    assert.equal(saved.appId, values.POLYV_VOD_APP_ID);
    assert.match(saved.appSecret, /^enc:v1:/);
    assert.equal(saved.appSecret.includes(values.POLYV_VOD_APP_SECRET), false);
    assertHidden(`${full.stdout}\n${full.stderr}\n${evidence(root)}`, [
      values.POLYV_VOD_USER_ID,
      values.POLYV_VOD_SECRET_KEY,
      values.POLYV_VOD_WRITE_TOKEN,
      values.POLYV_VOD_APP_ID,
      values.POLYV_VOD_APP_SECRET
    ]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
