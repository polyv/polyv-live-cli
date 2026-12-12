#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SECRET_FLAGS = new Set([
  '--user-id',
  '--secret-key',
  '--write-token',
  '--read-token',
  '--app-id',
  '--app-secret'
]);
const VERIFY_ACCOUNT = 'verify';
const REQUIRED_KEYS = ['POLYV_VOD_USER_ID', 'POLYV_VOD_SECRET_KEY', 'POLYV_VOD_WRITE_TOKEN'];
const API_KEYS = ['POLYV_VOD_APP_ID', 'POLYV_VOD_APP_SECRET'];
const PLACEHOLDERS = new Set([
  'your_user_id',
  'your_secret_key',
  'your_write_token',
  'your_app_id',
  'your_app_secret'
]);

function repoRootFrom(start) {
  const override = process.env.POLYV_VERIFY_REPO_ROOT;
  if (override && override.trim()) return resolve(override);
  let dir = start;
  for (let i = 0; i < 8; i += 1) {
    const pkgPath = join(dir, 'package.json');
    if (existsSync(pkgPath)) {
      const json = JSON.parse(readFileSync(pkgPath, 'utf8'));
      if (json.name === 'polyv-live') return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  throw new Error('Cannot find the polyv-live repo root. Set POLYV_VERIFY_REPO_ROOT.');
}

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = repoRootFrom(here);

function verifyRoot() {
  return join(repoRoot, '.verify', 'polyv-vod-cli');
}

function runsRoot() {
  return join(verifyRoot(), 'runs');
}

function currentPath() {
  return join(verifyRoot(), 'current');
}

function runDir(id) {
  return join(runsRoot(), id);
}

function homeDir(id) {
  return join(runDir(id), 'home');
}

function readCurrent() {
  const path = currentPath();
  if (!existsSync(path)) return null;
  const id = readFileSync(path, 'utf8').trim();
  return id || null;
}

function newId() {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  return `${stamp}-${randomBytes(2).toString('hex')}`;
}

function inside(parent, child) {
  const rel = relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function startRun(label) {
  const id = newId();
  mkdirSync(homeDir(id), { recursive: true });
  writeFileSync(join(runDir(id), 'label.txt'), `${label}\n`);
  mkdirSync(verifyRoot(), { recursive: true });
  writeFileSync(currentPath(), `${id}\n`);
  console.log(id);
  console.log(runDir(id));
  return id;
}

function redactArgv(argv) {
  const secrets = [];
  const out = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    let flagged = false;
    for (const flag of SECRET_FLAGS) {
      if (token === flag) {
        const value = argv[i + 1];
        if (value !== undefined) secrets.push(value);
        out.push(flag, '<redacted>');
        i += 1;
        flagged = true;
        break;
      }
      const prefix = `${flag}=`;
      if (token.startsWith(prefix)) {
        secrets.push(token.slice(prefix.length));
        out.push(`${prefix}<redacted>`);
        flagged = true;
        break;
      }
    }
    if (!flagged) out.push(token);
  }
  return { argv: out, secrets };
}

function redactText(text, secrets) {
  let out = text ?? '';
  for (const secret of secrets) {
    if (secret && secret.length >= 4) out = out.split(secret).join('<redacted>');
  }
  return out;
}

function record(id, entry) {
  appendFileSync(join(runDir(id), 'commands.jsonl'), `${JSON.stringify(entry)}\n`);
}

function cliEntry() {
  const override = process.env.POLYV_VERIFY_VOD_CLI_ENTRY;
  if (override && override.trim()) return resolve(override);
  return join(repoRoot, 'packages', 'vod-cli', 'dist', 'index.js');
}

function timeoutMs() {
  const raw = process.env.POLYV_VERIFY_TIMEOUT_MS;
  const parsed = raw ? Number(raw) : 60000;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60000;
}

function childEnv(home) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value !== undefined && !key.startsWith('POLYV_')) env[key] = value;
  }
  env.POLYV_VOD_HOME = home;
  env.HOME = home;
  return env;
}

function runCli(id, argv) {
  const entry = cliEntry();
  const home = homeDir(id);
  mkdirSync(home, { recursive: true });
  const { argv: safeArgv, secrets } = redactArgv(argv);
  const started = Date.now();
  let result;
  if (!existsSync(entry)) {
    result = {
      status: 1,
      stdout: '',
      stderr: '',
      signal: null,
      error: new Error(`CLI entry missing: ${entry}`)
    };
  } else {
    result = spawnSync(process.execPath, [entry, ...argv], {
      cwd: home,
      env: childEnv(home),
      encoding: 'utf8',
      input: '',
      timeout: timeoutMs(),
      maxBuffer: 32 * 1024 * 1024
    });
  }
  const stdout = redactText(result.stdout, secrets);
  const stderr = redactText(result.stderr, secrets);
  const errorText = result.error ? redactText(result.error.message, secrets) : null;
  const exitCode = result.status === null || result.status === undefined ? 1 : result.status;
  record(id, {
    at: new Date().toISOString(),
    runId: id,
    argv: safeArgv,
    exitCode,
    signal: result.signal ?? null,
    error: errorText,
    durationMs: Date.now() - started,
    stdout,
    stderr
  });
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
  if (errorText && !stderr.includes(errorText)) console.error(errorText);
  return exitCode;
}

function parseEnvFile(path) {
  if (!existsSync(path)) return null;
  const map = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    map[key] = value;
  }
  return map;
}

function filled(value) {
  if (value === undefined || value === null) return false;
  const text = String(value).trim();
  return text.length > 0 && !PLACEHOLDERS.has(text);
}

function credentialValue(values, key) {
  if (!filled(values[key])) return undefined;
  return String(values[key]).trim();
}

function credentialSources() {
  const files = [
    join(repoRoot, 'packages', 'vod-cli', '.env.test'),
    join(repoRoot, 'packages', 'vod-sdk', '.env.test')
  ];
  const values = {};
  const sources = {};
  for (const file of files) {
    const parsed = parseEnvFile(file);
    if (!parsed) continue;
    const label = file.startsWith(`${repoRoot}/`) ? file.slice(repoRoot.length + 1) : file;
    for (const [key, value] of Object.entries(parsed)) {
      if (values[key] === undefined) {
        values[key] = value;
        sources[key] = label;
      }
    }
  }
  for (const key of [...REQUIRED_KEYS, ...API_KEYS]) {
    if (filled(process.env[key])) {
      values[key] = process.env[key];
      sources[key] = 'environment';
    }
  }
  return { values, sources };
}

function sourceLabel(keys, sources, values) {
  return keys
    .map((key) => (filled(values[key]) ? `${key} from ${sources[key]}` : `${key} missing`))
    .join(', ');
}

function loadAccount(id) {
  const { values } = credentialSources();
  const missing = REQUIRED_KEYS.filter((key) => credentialValue(values, key) === undefined);
  if (missing.length > 0) {
    const started = Date.now();
    const stdout = `ABSENT credentials ${missing.join(' ')}\n`;
    record(id, {
      at: new Date().toISOString(),
      runId: id,
      argv: ['load-account'],
      exitCode: 1,
      signal: null,
      error: null,
      durationMs: Date.now() - started,
      stdout,
      stderr: ''
    });
    process.stdout.write(stdout);
    return 1;
  }
  const argv = [
    'account',
    'add',
    VERIFY_ACCOUNT,
    '--user-id',
    credentialValue(values, 'POLYV_VOD_USER_ID'),
    '--secret-key',
    credentialValue(values, 'POLYV_VOD_SECRET_KEY'),
    '--write-token',
    credentialValue(values, 'POLYV_VOD_WRITE_TOKEN'),
    '--default',
    '--replace'
  ];
  const appId = credentialValue(values, 'POLYV_VOD_APP_ID');
  const appSecret = credentialValue(values, 'POLYV_VOD_APP_SECRET');
  if (appId && appSecret) argv.push('--app-id', appId, '--app-secret', appSecret);
  return runCli(id, argv);
}

function doctor(id) {
  const started = Date.now();
  const lines = [];
  let ok = true;
  const fail = (line) => {
    ok = false;
    lines.push(line);
  };
  const entry = cliEntry();
  const home = homeDir(id);
  mkdirSync(home, { recursive: true });

  if (existsSync(entry)) lines.push(`PASS cli-entry ${entry}`);
  else fail(`FAIL cli-entry missing ${entry}`);

  if (existsSync(entry)) {
    const pkg = JSON.parse(readFileSync(join(repoRoot, 'packages', 'vod-cli', 'package.json'), 'utf8'));
    const version = spawnSync(process.execPath, [entry, '--version'], {
      cwd: home,
      env: childEnv(home),
      encoding: 'utf8',
      timeout: timeoutMs()
    });
    const printed = (version.stdout || '').trim();
    if (version.status === 0 && printed === pkg.version) lines.push(`PASS version ${printed}`);
    else {
      const detail = printed || (version.stderr || '').trim() || version.error?.message || 'no output';
      fail(`FAIL version expected ${pkg.version} got ${detail}`);
    }
  }

  try {
    const req = createRequire(join(repoRoot, 'packages', 'vod-cli', 'package.json'));
    const resolved = req.resolve('polyv-vod-api-sdk');
    const sdkRoot = join(repoRoot, 'packages', 'vod-sdk');
    if (inside(sdkRoot, resolved) && existsSync(resolved)) lines.push(`PASS sdk-dist ${resolved}`);
    else fail(`FAIL sdk-dist resolved outside packages/vod-sdk: ${resolved}`);
  } catch (error) {
    fail(`FAIL sdk-dist ${error instanceof Error ? error.message : String(error)}`);
  }

  const realHome = join(homedir(), '.polyv-vod');
  if (inside(runDir(id), home) && resolve(home) !== resolve(realHome)) lines.push(`PASS scratch-home ${home}`);
  else fail(`FAIL scratch-home ${home}`);

  const { values, sources } = credentialSources();
  const missing = REQUIRED_KEYS.filter((key) => !filled(values[key]));
  if (missing.length === 0) lines.push(`PASS credentials ${sourceLabel(REQUIRED_KEYS, sources, values)}`);
  else lines.push(`ABSENT credentials ${missing.join(' ')}`);

  const apiMissing = API_KEYS.filter((key) => !filled(values[key]));
  if (apiMissing.length === 0) lines.push(`PASS api-credentials ${sourceLabel(API_KEYS, sources, values)}`);
  else lines.push(`ABSENT api-credentials ${apiMissing.join(' ')}`);

  const stdout = `${lines.join('\n')}\n`;
  writeFileSync(join(runDir(id), 'doctor.txt'), stdout);
  record(id, {
    at: new Date().toISOString(),
    runId: id,
    argv: ['doctor'],
    exitCode: ok ? 0 : 1,
    signal: null,
    error: null,
    durationMs: Date.now() - started,
    stdout,
    stderr: ''
  });
  process.stdout.write(stdout);
  return ok ? 0 : 1;
}

function cleanup(id) {
  const home = homeDir(id);
  const dir = runDir(id);
  if (!inside(dir, home)) {
    console.error(`Refusing to remove ${home}`);
    return 1;
  }
  rmSync(home, { recursive: true, force: true });
  const summary = {
    runId: id,
    removedHome: true,
    evidenceKept: ['commands.jsonl', 'doctor.txt', 'label.txt', 'cleanup.json']
  };
  writeFileSync(join(dir, 'cleanup.json'), `${JSON.stringify(summary, null, 2)}\n`);
  if (readCurrent() === id) rmSync(currentPath(), { force: true });
  console.log(JSON.stringify(summary));
  return 0;
}

function status(id) {
  console.log(id);
  console.log(runDir(id));
  console.log(existsSync(homeDir(id)) ? 'home present' : 'home removed');
}

function help() {
  console.log(`pvod start [--label <text>]
pvod status
pvod doctor
pvod load-account
pvod cleanup
pvod <cli arguments>
pvod run <cli arguments>
pvod --run <id> <command>
pvod help`);
}

function parseLabel(argv) {
  let label = 'run';
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--label' && argv[i + 1]) label = argv[i + 1];
  }
  return label;
}

function resolveRun(explicit) {
  if (explicit) {
    if (!existsSync(runDir(explicit))) {
      console.error(`No run ${explicit}`);
      process.exit(1);
    }
    return explicit;
  }
  return readCurrent() || startRun('auto');
}

function main() {
  let argv = process.argv.slice(2);
  let explicit = null;
  if (argv[0] === '--run') {
    explicit = argv[1];
    if (!explicit) {
      console.error('pvod --run needs an id');
      process.exit(1);
    }
    argv = argv.slice(2);
  }
  if (argv.length === 0 || argv[0] === 'help' || argv[0] === '--help') {
    help();
    return;
  }
  const cmd = argv[0];
  if (cmd === 'start') {
    startRun(parseLabel(argv.slice(1)));
    return;
  }
  const id = resolveRun(explicit);
  if (cmd === 'status') {
    status(id);
    return;
  }
  if (cmd === 'doctor') {
    process.exitCode = doctor(id);
    return;
  }
  if (cmd === 'load-account') {
    process.exitCode = loadAccount(id);
    return;
  }
  if (cmd === 'cleanup') {
    process.exitCode = cleanup(id);
    return;
  }
  const cliArgv = cmd === 'run' ? argv.slice(1) : argv;
  if (cliArgv[0] === '--') cliArgv.shift();
  process.exitCode = runCli(id, cliArgv);
}

main();
