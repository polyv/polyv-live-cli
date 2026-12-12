#!/usr/bin/env node
// Verification harness for the polyv-live-cli CLI (skill: verify-polyv-live-cli).
//
// Runs the built CLI the way packages/cli/tests/helpers/cli-runner.ts runs it:
// credentials come from packages/cli/.env.test, the interactive session
// account and config path are dropped, HOME is a scratch directory so no
// profile under the real ~/.polyv is read, and every live-API command carries
// --source. Each invocation is appended to the run's evidence log. Only
// read-only commands are retried on transient failures.
//
//   plv start [--label <text>]       begin a run and make it the current one
//   plv status                       show the current run and its evidence dir
//   plv doctor                       check build, credentials, auth source, API
//   plv default-pass                 drive every mapped feature in index order, judge each step
//                                    against its recipe, clean up, write verdicts.json
//   plv <cli args...>                run the CLI, e.g. plv channel list --limit 1 --output json
//   plv raw <cli args...>            the same in the isolated environment, but without adding --source
//   plv create-channel [--label <t>] [--scene <s>] [--template <t>] [-- <channel create options>]
//                                    create a scratch channel this run will delete
//   plv create-label [--name <text>]  create a scratch account label this run will delete
//   plv cleanup                      delete this run's channels and labels, drop its scratch
//                                    HOME and downloads, keep evidence
//   plv --run <id> <subcommand>      act on one run instead of the current one

import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE = process.env.POLYV_VERIFY_SOURCE || 'verify-polyv-live-cli';
const DEFAULT_TIMEOUT_MS = Number(process.env.POLYV_VERIFY_TIMEOUT_MS || 60000);
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 1000;

const RESERVED = new Set([
  'start', 'status', 'doctor', 'default-pass', 'create-channel', 'create-label', 'cleanup', 'run', 'raw', '--run', '--help', '-h',
]);
// Same set as SOURCE_EXEMPT_COMMANDS in packages/cli/src/utils/source-context.ts.
const SOURCE_EXEMPT = new Set(['auth', 'account', 'use', 'config']);
// Command paths that only read. Only these are retried on a transient failure.
const READ_ONLY = new Set([
  'channel list',
  'channel get',
  'channel viewer list',
  'channel viewer group list',
  'channel viewer group-setting get',
  'account list',
  'account current',
]);
// Same patterns as cli-runner.ts. PolyV business errors come back as HTTP 200,
// so a timeout or a 5xx is always transient.
const TRANSIENT = [
  /No response from server/i,
  /Request timeout/i,
  /timeout of \d+ms exceeded/i,
  /\bECONNRESET\b/i,
  /\bETIMEDOUT\b/i,
  /\bECONNABORTED\b/i,
  /socket hang up/i,
  /Request failed with status code 5\d\d/i,
  /\bHTTP 5\d\d\b/i,
  /\bBad Gateway\b/i,
  /\bService Unavailable\b/i,
];

function fail(message, code = 2) {
  console.error(`plv: ${message}`);
  process.exit(code);
}

function usage() {
  const lines = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('//   plv'))
    .map((line) => line.slice(3));
  console.log(lines.join('\n'));
}

function findRepoRoot() {
  const override = process.env.POLYV_VERIFY_REPO_ROOT;
  if (override) {
    return override;
  }
  let dir = SCRIPT_DIR;
  for (;;) {
    if (existsSync(join(dir, 'packages', 'cli', 'package.json'))) {
      return dir;
    }
    const parent = dirname(dir);
    if (parent === dir) {
      break;
    }
    dir = parent;
  }
  return fail(`cannot find the polyv-live-cli repo from ${SCRIPT_DIR}; set POLYV_VERIFY_REPO_ROOT`);
}

const REPO_ROOT = findRepoRoot();
const CLI_PACKAGE = join(REPO_ROOT, 'packages', 'cli');
// The entry the run drives. POLYV_VERIFY_CLI_ENTRY points it at another build of the
// CLI, for example the package installed from npm, so the published artifact can be verified.
const CLI_ENTRY = process.env.POLYV_VERIFY_CLI_ENTRY || join(CLI_PACKAGE, 'dist', 'index.js');
const ENV_FILE = join(CLI_PACKAGE, '.env.test');
const EVIDENCE_ROOT =
  process.env.POLYV_VERIFY_EVIDENCE_DIR || join(REPO_ROOT, '.verify', 'polyv-live-cli');
const CURRENT = join(EVIDENCE_ROOT, 'CURRENT');

// Same parser as loadIntegrationEnvFile in tests/helpers/integration-config.ts.
function readEnvFile(file) {
  if (!existsSync(file)) {
    return {};
  }
  const env = {};
  for (const raw of readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq <= 0) {
      continue;
    }
    env[line.slice(0, eq).trim()] = line.slice(eq + 1).trim().replace(/^['"]|['"]$/g, '');
  }
  return env;
}

const FILE_ENV = readEnvFile(ENV_FILE);
const SECRETS = [FILE_ENV.POLYV_APP_SECRET, FILE_ENV.POLYV_APP_ID].filter(
  (value) => value && value.length >= 8,
);

// Evidence must never hold a credential. The user ID is short and can be a
// substring of other IDs, so it is left alone.
function redact(text) {
  let out = text;
  for (const secret of SECRETS) {
    out = out.split(secret).join('<redacted>');
  }
  return out;
}

// Same environment as getCliTestEnv in cli-runner.ts.
function buildCliEnv(homeDir) {
  const env = { ...FILE_ENV, ...process.env };
  for (const name of ['APP_ID', 'APP_SECRET', 'USER_ID', 'BASE_URL']) {
    if (!env[`POLYV_${name}`] && env[`POLYV_TEST_${name}`]) {
      env[`POLYV_${name}`] = env[`POLYV_TEST_${name}`];
    }
  }
  delete env.POLYV_SESSION_ACCOUNT;
  delete env.POLYV_CLI_SESSION_ACCOUNT;
  delete env.POLYV_CONFIG_PATH;
  env.HOME = homeDir;
  return env;
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function newRunId() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${stamp}-${randomBytes(2).toString('hex')}`;
}

function runDir(runId) {
  return join(EVIDENCE_ROOT, 'runs', runId);
}

function startRun(label) {
  const runId = newRunId();
  mkdirSync(join(runDir(runId), 'home'), { recursive: true });
  writeFileSync(CURRENT, `${runId}\n`);
  if (label) {
    writeFileSync(join(runDir(runId), 'label.txt'), `${label}\n`);
  }
  return runId;
}

function readCurrentRun() {
  if (!existsSync(CURRENT)) {
    return undefined;
  }
  const runId = readFileSync(CURRENT, 'utf8').trim();
  return runId && existsSync(runDir(runId)) ? runId : undefined;
}

function resolveRun(explicit) {
  const runId = explicit || readCurrentRun() || startRun();
  if (explicit && !existsSync(runDir(runId))) {
    fail(`unknown run ${runId}; evidence runs live under ${join(EVIDENCE_ROOT, 'runs')}`);
  }
  return runId;
}

// Scratch resources are tracked in one JSON list per kind, so cleanup removes
// only what this run created.
const CHANNELS = 'created-channels.json';
const LABELS = 'created-labels.json';

function readList(runId, name) {
  const file = join(runDir(runId), name);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
}

function appendList(runId, name, entry) {
  const entries = readList(runId, name);
  entries.push(entry);
  writeFileSync(join(runDir(runId), name), `${JSON.stringify(entries, null, 2)}\n`);
}

function readManifest(runId) {
  return readList(runId, CHANNELS);
}

function appendManifest(runId, entry) {
  appendList(runId, CHANNELS, entry);
}

function isTransient(text) {
  return TRANSIENT.some((pattern) => pattern.test(text));
}

// The command path is the leading words up to the first option, with the
// global flags that may precede the command removed.
function commandPath(args) {
  const words = [...args];
  while (words.length && (words[0] === '--verbose' || words[0] === '-v')) {
    words.shift();
  }
  if (words[0] === '--account' || words[0] === '-a') {
    words.splice(0, 2);
  }
  const path = [];
  for (const arg of words) {
    if (arg.startsWith('-')) {
      break;
    }
    path.push(arg);
  }
  return path.slice(0, 3).join(' ');
}

function withSource(args) {
  if (args.some((arg) => arg === '--source' || arg === '-h' || arg === '--help' || arg === '-V' || arg === '--version')) {
    return args;
  }
  if (SOURCE_EXEMPT.has(args[0])) {
    return args;
  }
  return ['--source', SOURCE, ...args];
}

// Runs the CLI once per attempt and appends one evidence record per attempt.
// `addSource: false` is for proving what the CLI does without a caller
// declaration; it exists for that one check.
function runCli(runId, args, { addSource = true } = {}) {
  const homeDir = join(runDir(runId), 'home');
  mkdirSync(homeDir, { recursive: true });
  const fullArgs = addSource ? withSource(args) : args;
  const attempts = READ_ONLY.has(commandPath(args)) ? MAX_ATTEMPTS : 1;
  let last;

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const startedAt = new Date().toISOString();
    const started = Date.now();
    const result = spawnSync(process.execPath, [CLI_ENTRY, ...fullArgs], {
      cwd: CLI_PACKAGE,
      encoding: 'utf8',
      env: buildCliEnv(homeDir),
      timeout: DEFAULT_TIMEOUT_MS,
    });
    const stdout = result.stdout || '';
    const stderr = result.stderr || '';
    const exitCode = result.status ?? (result.error ? 124 : 0);
    last = {
      stdout,
      stderr,
      exitCode,
      signal: result.signal,
      error: result.error ? result.error.message : undefined,
    };
    appendFileSync(
      join(runDir(runId), 'commands.jsonl'),
      `${JSON.stringify({
        at: startedAt,
        runId,
        attempt,
        argv: ['polyv-live-cli', ...fullArgs],
        exitCode: last.exitCode,
        signal: last.signal,
        error: last.error,
        durationMs: Date.now() - started,
        stdout: redact(stdout),
        stderr: redact(stderr),
      })}\n`,
    );

    const transient = exitCode !== 0 && isTransient(`${stdout}${stderr}${last.error || ''}`);
    if (!transient || attempt === attempts) {
      break;
    }
    sleep(RETRY_DELAY_MS * attempt);
  }

  return last;
}

function printResult(result) {
  if (result.stdout) {
    process.stdout.write(result.stdout);
  }
  if (result.stderr) {
    process.stderr.write(result.stderr);
  }
}

// Same extraction as parseJsonValue in channel-fixture.ts: the CLI can print
// text around the JSON.
function extractJson(text) {
  const starts = [text.indexOf('{'), text.indexOf('[')].filter((index) => index !== -1);
  const start = Math.min(...starts);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (!Number.isFinite(start) || end < start) {
    throw new Error(`no JSON found in CLI output:\n${text}`);
  }
  return JSON.parse(text.slice(start, end + 1));
}

// `channel list --output json` prints "ℹ️  No channels found" instead of JSON
// when the page is empty. Call it only after checking the exit code.
function parseChannelList(result) {
  try {
    const parsed = extractJson(result.stdout + result.stderr);
    return Array.isArray(parsed.channels) ? parsed.channels : [];
  } catch {
    return [];
  }
}

function requireCredentials() {
  if (!FILE_ENV.POLYV_APP_ID || !FILE_ENV.POLYV_APP_SECRET) {
    fail(`${ENV_FILE} must define POLYV_APP_ID and POLYV_APP_SECRET (the integration-test credentials)`);
  }
  if (SECRETS.length !== 2) {
    fail('POLYV_APP_ID and POLYV_APP_SECRET in .env.test must each be at least 8 characters');
  }
}

function cmdStart(args) {
  const labelIndex = args.indexOf('--label');
  const runId = startRun(labelIndex === -1 ? undefined : args[labelIndex + 1]);
  console.log(`run ${runId}`);
  console.log(`evidence ${runDir(runId)}`);
}

function cmdStatus(runId) {
  console.log(`run ${runId}`);
  console.log(`evidence ${runDir(runId)}`);
  console.log(`scratch channels ${readManifest(runId).length}`);
  console.log(`scratch labels ${readList(runId, LABELS).length}`);
  console.log(`scratch HOME present ${existsSync(join(runDir(runId), 'home'))}`);
}

function doctorChecks(runId) {
  const checks = [];
  const check = (name, ok, detail) => checks.push({ name, ok, detail });
  const entryExists = existsSync(CLI_ENTRY);
  check('CLI entry', entryExists, entryExists ? CLI_ENTRY : 'missing; run: pnpm --filter polyv-live-cli build, or set POLYV_VERIFY_CLI_ENTRY');
  if (!entryExists) {
    return checks;
  }

  // The expected version is the repo's, which the release commit carries. A control run
  // against an older package on purpose names it with POLYV_VERIFY_EXPECT_VERSION.
  const expectedVersion = process.env.POLYV_VERIFY_EXPECT_VERSION || JSON.parse(readFileSync(join(CLI_PACKAGE, 'package.json'), 'utf8')).version;
  const version = runCli(runId, ['--version']);
  const printed = (version.stdout || version.stderr).trim();
  check('version', version.exitCode === 0 && printed.includes(expectedVersion), `repo ${expectedVersion}; CLI printed ${printed}`);

  const credentials = SECRETS.length === 2;
  check('test credentials', credentials, credentials ? `${ENV_FILE} has POLYV_APP_ID and POLYV_APP_SECRET` : `${ENV_FILE} must define POLYV_APP_ID and POLYV_APP_SECRET, each at least 8 characters`);
  if (!credentials) {
    return checks;
  }

  // --verbose names the auth source the CLI picked. Environment variables must
  // win: anything else means a session account or a profile leaked in.
  const probe = runCli(runId, ['--verbose', 'channel', 'list', '--limit', '1', '--output', 'json']);
  const probeText = `${probe.stdout}${probe.stderr}`;
  const fromEnv = probeText.includes('Authentication Source: 环境变量');
  check('auth source is the test credentials', probe.exitCode === 0 && fromEnv, fromEnv ? 'Authentication Source: 环境变量' : `exit ${probe.exitCode}: ${probeText.trim().split('\n').slice(-3).join(' | ')}`);

  if (probe.exitCode === 0) {
    const channels = parseChannelList(probe);
    const leftovers = channels.filter((channel) => String(channel.name || '').includes('Test')).length;
    check('API reachable', true, `channel list returned ${channels.length} on the first page; ${leftovers} named *Test* on it`);
  } else {
    check('API reachable', false, 'channel list failed; see the evidence record');
  }
  return checks;
}

function report(runId, checks) {
  for (const item of checks) {
    console.log(`${item.ok ? 'PASS' : 'FAIL'}  ${item.name}  (${item.detail})`);
  }
  console.log(`evidence ${runDir(runId)}`);
  process.exit(checks.every((item) => item.ok) ? 0 : 1);
}

function cmdDoctor(runId) {
  report(runId, doctorChecks(runId));
}

// Creates a scratch channel and records it. When the create gives no numeric channel
// ID nothing is recorded, and the sweep still finds the channel by the run ID in its name.
// `extra` holds further options of `channel create`, passed through after the ones set here.
function makeChannel(runId, { label = 'scratch', scene = 'topclass', template = 'ppt', extra = [] } = {}) {
  const name = `CLI Verify Test ${label} ${runId}`;
  const result = runCli(runId, ['channel', 'create', '--name', name, '--scene', scene, '--template', template, ...extra, '--output', 'json']);
  if (result.exitCode !== 0) {
    return { ok: false, result, problem: `channel create exited ${result.exitCode}` };
  }
  let created;
  try {
    created = extractJson(result.stdout + result.stderr);
  } catch (error) {
    return { ok: false, result, problem: `channel create exited 0 but ${error.message}; look for a channel named ${name} before retrying` };
  }
  const channelId = String(created.channelId || '');
  if (!/^\d+$/.test(channelId)) {
    return { ok: false, result, problem: `channel create exited 0 but printed no numeric channelId; look for a channel named ${name} before retrying` };
  }
  appendManifest(runId, { channelId, name, createdAt: new Date().toISOString() });
  return { ok: true, channelId, name, result };
}

// Options after `--` go to `channel create` as they are, so a parameter that only takes
// effect at creation can be verified on a scratch channel. The name, the scene, the template
// and the output format stay under plv: the name carries the run ID that cleanup searches for.
const CREATE_CHANNEL_RESERVED = new Set(['--name', '-n', '--scene', '--template', '--output', '-o']);

function parseCreateChannelArgs(args) {
  const split = args.indexOf('--');
  const own = split === -1 ? args : args.slice(0, split);
  const extra = split === -1 ? [] : args.slice(split + 1);
  if (split === -1) return { own, extra };

  for (let index = 0; index < extra.length; index += 1) {
    const word = extra[index];
    if (!word.startsWith('-')) {
      return { problem: `after -- every word must be an option of channel create; got the bare word "${word}"` };
    }
    if (CREATE_CHANNEL_RESERVED.has(word)) {
      return { problem: `${word} is set by plv create-channel and cannot follow --; the channel name carries the run ID that cleanup searches for` };
    }
    const next = extra[index + 1];
    if (next === undefined || (next.startsWith('-') && !/^-\d+$/.test(next))) {
      return { problem: `${word} needs a value after it` };
    }
    index += 1;
  }
  return { own, extra };
}

function cmdCreateChannel(runId, args) {
  const parsed = parseCreateChannelArgs(args);
  if (parsed.problem) return fail(parsed.problem);
  const { own, extra } = parsed;
  const option = (flag, fallback) => {
    const index = own.indexOf(flag);
    return index === -1 ? fallback : own[index + 1];
  };
  const scene = option('--scene', 'topclass');
  if (scene === 'smallclass') {
    // A paid path on the account, kept off the unattended runs.
    return fail('scene smallclass is not allowed for plv create-channel');
  }
  const made = makeChannel(runId, { label: option('--label', 'scratch'), scene, template: option('--template', 'ppt'), extra });
  if (!made.ok) {
    printResult(made.result);
    return fail(made.problem);
  }
  console.log(JSON.stringify({ channelId: made.channelId, name: made.name, extra }, null, 2));
}

// Account labels are account-wide, so a label the run creates is recorded and
// deleted by cleanup. The API allows at most 8 characters in a label name.
function makeLabel(runId, name) {
  const result = runCli(runId, ['viewer', 'label', 'create', '--label-name', name, '--force', '--output', 'json']);
  if (result.exitCode !== 0) {
    return { ok: false, result, problem: `viewer label create exited ${result.exitCode}` };
  }
  let created;
  try {
    created = extractJson(result.stdout + result.stderr);
  } catch (error) {
    return { ok: false, result, problem: `viewer label create exited 0 but ${error.message}; look for a label named ${name} before retrying` };
  }
  const labelId = String((created.data && created.data.id) || created.id || '');
  if (!labelId) {
    return { ok: false, result, problem: `viewer label create exited 0 but printed no label id; look for a label named ${name} before retrying` };
  }
  appendList(runId, LABELS, { labelId, name, createdAt: new Date().toISOString() });
  return { ok: true, labelId, name, result };
}

function cmdCreateLabel(runId, args) {
  const index = args.indexOf('--name');
  const name = index === -1 ? `验${randomBytes(2).toString('hex')}` : args[index + 1];
  const made = makeLabel(runId, name);
  if (!made.ok) {
    printResult(made.result);
    return fail(made.problem);
  }
  console.log(JSON.stringify({ labelId: made.labelId, name: made.name }, null, 2));
}

function deleteChannel(runId, channelId) {
  return runCli(runId, ['channel', 'delete', '--channelId', channelId, '--force', '--output', 'json']);
}

function performCleanup(runId) {
  const deleted = [];
  const labelsDeleted = [];
  const alreadyGone = [];
  const swept = [];
  const failed = [];
  const handled = new Set();

  for (const entry of readList(runId, LABELS)) {
    const result = runCli(runId, ['viewer', 'label', 'delete', '--label-id', entry.labelId, '--force', '--output', 'json']);
    if (result.exitCode === 0) {
      labelsDeleted.push(entry.labelId);
    } else {
      failed.push(`label ${entry.labelId}`);
    }
  }

  for (const entry of readManifest(runId)) {
    handled.add(entry.channelId);
    // Cleanup must be safe to rerun. Only a channel the API says it cannot
    // find is skipped; any other failed read still leads to a delete attempt.
    const probe = runCli(runId, ['channel', 'get', '--channelId', entry.channelId, '--output', 'json']);
    if (probe.exitCode !== 0 && /找不到频道/.test(probe.stderr)) {
      alreadyGone.push(entry.channelId);
      continue;
    }
    const result = deleteChannel(runId, entry.channelId);
    if (result.exitCode === 0) {
      deleted.push(entry.channelId);
    } else {
      failed.push(entry.channelId);
    }
  }

  // A create whose response was lost leaves a channel that never reached the
  // manifest. The run ID in its name identifies it, and only it.
  const sweep = runCli(runId, ['channel', 'list', '--keyword', runId, '--limit', '100', '--output', 'json']);
  if (sweep.exitCode === 0) {
    const strays = parseChannelList(sweep).filter((channel) => String(channel.name || '').includes(runId));
    for (const channel of strays) {
      const channelId = String(channel.channelId);
      if (handled.has(channelId)) {
        continue;
      }
      handled.add(channelId);
      const result = deleteChannel(runId, channelId);
      if (result.exitCode === 0) {
        swept.push(channelId);
      } else {
        failed.push(channelId);
      }
    }
  } else {
    failed.push(`sweep: channel list exited ${sweep.exitCode}`);
  }

  rmSync(join(runDir(runId), 'home'), { recursive: true, force: true });
  rmSync(join(runDir(runId), 'downloads'), { recursive: true, force: true });
  const summary = { runId, deleted, labelsDeleted, alreadyGone, swept, failed, finishedAt: new Date().toISOString() };
  writeFileSync(join(runDir(runId), 'cleanup.json'), `${JSON.stringify(summary, null, 2)}\n`);
  if (readCurrentRun() === runId) {
    rmSync(CURRENT, { force: true });
  }
  return summary;
}

function cmdCleanup(runId) {
  const summary = performCleanup(runId);
  console.log(JSON.stringify(summary, null, 2));
  console.log(`evidence kept in ${runDir(runId)}`);
  process.exit(summary.failed.length === 0 ? 0 : 1);
}

const EMPTY_LIST = /^\u2139\ufe0f?  No channels found\n$/;
const NON_TTY_REFUSAL = 'Unexpected error: Interactive confirmation not available in non-TTY environment. Use --force flag (or the global --yes) to bypass confirmation.\n';
const NOT_FOUND = 'Error: 找不到频道\n';

// Drives every feature the index marks as driven, in index order, judges each
// step against the result its recipe names, cleans up, and writes verdicts.json.
// A step is PASS, FAIL, or SKIPPED with the precondition it lacked.
function defaultPass(runId) {
  const verdicts = [];
  const rawArgv = new Set();
  const judge = (feature, step, state, detail = '') => verdicts.push({ feature, step, state, detail: String(detail).slice(0, 240) });
  // `expect` returns true, or a string that says what was wrong.
  const step = (feature, name, args, expect, options) => {
    const result = runCli(runId, args, options);
    let verdict;
    try {
      verdict = expect(result);
    } catch (error) {
      verdict = `output did not parse: ${error.message}`;
    }
    if (verdict === true) {
      judge(feature, name, 'PASS');
    } else {
      judge(feature, name, 'FAIL', verdict || `exit ${result.exitCode}; stdout ${result.stdout.slice(0, 80)}; stderr ${result.stderr.slice(0, 120)}`);
    }
    return result;
  };
  const raw = (feature, name, args, expect) => {
    rawArgv.add(JSON.stringify(args));
    return step(feature, name, args, expect, { addSource: false });
  };
  const looseJson = (result) => extractJson(result.stdout + result.stderr);
  const strictJson = (result) => JSON.parse(result.stdout);
  const exitIs = (result, code) => (result.exitCode === code ? true : `exit ${result.exitCode}; stderr ${result.stderr.slice(0, 160)}`);
  const finish = () => {
    const file = join(runDir(runId), 'verdicts.json');
    writeFileSync(file, `${JSON.stringify({ runId, at: new Date().toISOString(), entry: CLI_ENTRY, verdicts }, null, 2)}\n`);
    const features = [...new Set(verdicts.map((item) => item.feature))];
    for (const feature of features) {
      const items = verdicts.filter((item) => item.feature === feature);
      const count = (state) => items.filter((item) => item.state === state).length;
      console.log(`${feature}: ${count('PASS')} pass, ${count('FAIL')} fail, ${count('SKIPPED')} skipped`);
    }
    for (const item of verdicts.filter((v) => v.state !== 'PASS')) {
      console.log(`${item.state}  ${item.feature} / ${item.step}  ${item.detail}`);
    }
    const totals = ['PASS', 'FAIL', 'SKIPPED'].map((state) => `${verdicts.filter((item) => item.state === state).length} ${state.toLowerCase()}`).join(', ');
    console.log(`total: ${totals}`);
    console.log(`evidence ${runDir(runId)}`);
    process.exit(verdicts.some((item) => item.state === 'FAIL') ? 1 : 0);
  };

  const checks = doctorChecks(runId);
  for (const item of checks) {
    judge('doctor', item.name, item.ok ? 'PASS' : 'FAIL', item.ok ? '' : item.detail);
  }
  if (!checks.every((item) => item.ok)) {
    return finish();
  }

  // channel-lifecycle
  const life = makeChannel(runId, { label: 'lifecycle' });
  judge('channel-lifecycle', 'create', life.ok ? 'PASS' : 'FAIL', life.problem || '');
  if (!life.ok) {
    return finish();
  }
  const L = life.channelId;
  const lifeBase = life.name;
  const getL = ['channel', 'get', '--channelId', L, '--output', 'json'];
  step('channel-lifecycle', 'read', getL, (r) => {
    const o = looseJson(r);
    return r.exitCode === 0 && o.name === lifeBase && o.newScene === 'topclass' && o.template === 'ppt' && o.watchStatus === 'unStart' ? true : `exit ${r.exitCode}; name ${o && o.name}; newScene ${o && o.newScene}`;
  });
  step('channel-lifecycle', 'rename', ['channel', 'update', '--channelId', L, '--name', `${lifeBase} renamed`, '--output', 'json'], (r) =>
    r.exitCode === 0 && r.stdout.includes(`✅ Channel ${L} updated successfully`) && !r.stdout.includes('{') ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`);
  step('channel-lifecycle', 'read-again', getL, (r) => {
    const o = looseJson(r);
    return r.exitCode === 0 && o.name === `${lifeBase} renamed` ? true : `exit ${r.exitCode}; name ${o && o.name}`;
  });
  step('channel-lifecycle', 'find', ['channel', 'list', '--keyword', runId, '--limit', '100', '--output', 'json'], (r) => {
    const o = looseJson(r);
    return r.exitCode === 0 && o.channels.length === 1 && o.channels[0].channelId === L && o.pagination.total === 1 ? true : `exit ${r.exitCode}; ${o && o.channels && o.channels.length} channels`;
  });
  step('channel-lifecycle', 'delete', ['channel', 'delete', '--channelId', L, '--force', '--output', 'json'], (r) =>
    r.exitCode === 0 && r.stdout.includes(`✅ Successfully deleted channel ${L}`) && looseJson(r).deleted === true ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`);
  step('channel-lifecycle', 'read-after-delete', getL, (r) =>
    r.exitCode === 1 && r.stdout === '' && r.stderr === NOT_FOUND ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 120)}`);
  step('channel-lifecycle', 'empty-list', ['channel', 'list', '--keyword', runId, '--limit', '100', '--output', 'json'], (r) =>
    r.exitCode === 0 && EMPTY_LIST.test(r.stdout) ? true : `exit ${r.exitCode}; stdout ${JSON.stringify(r.stdout.slice(0, 80))}`);

  // account-config (local only)
  const cfgFile = `${runDir(runId)}/home/.polyv/accounts.json`;
  step('account-config', 'add', ['account', 'add', 'verify-dummy', '--app-id', 'localappid123', '--app-secret', 'localappsecret123456', '--user-id', 'local-user-id'], (r) =>
    r.exitCode === 0 && r.stdout.includes(`✅ Account 'verify-dummy' added successfully.`) && r.stdout.includes(`Config file: ${cfgFile}`) ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 120)}`);
  step('account-config', 'list', ['account', 'list', '--output', 'json'], (r) => {
    const o = strictJson(r);
    return r.exitCode === 0 && o.length === 1 && o[0].name === 'verify-dummy' && !Object.keys(o[0]).some((k) => /secret/i.test(k)) ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 120)}`;
  });
  step('account-config', 'set-default', ['account', 'set-default', 'verify-dummy'], (r) =>
    r.exitCode === 0 && r.stdout === `✅ 已将账号 'verify-dummy' 设置为默认账号。\n` ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 80)}`);
  step('account-config', 'current', ['account', 'current'], (r) =>
    r.exitCode === 0 && r.stdout.includes('来源: 环境变量') && r.stdout.includes('账号名称: verify-dummy') && r.stdout.includes(`会话目录: ${runDir(runId)}/home/`) ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 120)}`);
  step('account-config', 'env-wins', ['--verbose', 'channel', 'list', '--limit', '1', '--output', 'json'], (r) =>
    r.exitCode === 0 && r.stdout.split('\n')[0] === '🔐 Authentication Source: 环境变量' ? true : `exit ${r.exitCode}; first line ${r.stdout.split('\n')[0]}`);
  step('account-config', 'remove', ['account', 'remove', 'verify-dummy', '--force'], (r) =>
    r.exitCode === 0 && r.stdout === `✅ Account 'verify-dummy' removed successfully.\n` ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 80)}`);

  // cli-conventions
  const conv = makeChannel(runId, { label: 'conventions' });
  judge('cli-conventions', 'create', conv.ok ? 'PASS' : 'FAIL', conv.problem || '');
  const copies = [];
  if (conv.ok) {
    const C = conv.channelId;
    const getC = ['channel', 'get', '--channel-id', C, '--output', 'json'];
    step('cli-conventions', 'kebab spelling', getC, (r) => (r.exitCode === 0 && String(looseJson(r).channelId) === C ? true : `exit ${r.exitCode}`));
    for (const [name, args] of [['kebab on card-push', ['card-push', 'list', '--channel-id', C, '--output', 'json']], ['kebab on promotion', ['promotion', 'list', '--channel-id', C, '--output', 'json']]]) {
      step('cli-conventions', name, args, (r) => (r.exitCode === 0 && r.stdout.trim() === '[]' ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 60)}`));
    }
    step('cli-conventions', 'camel still works', ['channel', 'get', '--channelId', C, '--output', 'json'], (r) => (r.exitCode === 0 && String(looseJson(r).channelId) === C ? true : `exit ${r.exitCode}`));
    step('cli-conventions', 'short still works', ['channel', 'get', '-c', C, '--output', 'json'], (r) => (r.exitCode === 0 && String(looseJson(r).channelId) === C ? true : `exit ${r.exitCode}`));
    raw('cli-conventions', 'refused without --source', ['channel', 'list', '--limit', '1', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stdout === '' && r.stderr.startsWith('缺少调用方来源标识') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 100)}`);
    step('cli-conventions', 'a confirmation blocks a copy', ['channel', 'copy', '--channel-id', C, '--name', `CLI Verify Test copy ${runId}`, '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stdout === '' && r.stderr === NON_TTY_REFUSAL ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
    const isCopy = (r) => {
      const o = looseJson(r);
      return r.exitCode === 0 && typeof o.channelId === 'number' && o.channelId !== Number(C) ? (copies.push(String(o.channelId)), true) : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 80)}`;
    };
    step('cli-conventions', 'yes before the subcommand', ['--yes', 'channel', 'copy', '--channel-id', C, '--name', `CLI Verify Test copyA ${runId}`, '--output', 'json'], isCopy);
    step('cli-conventions', 'yes after the subcommand', ['channel', 'copy', '--channel-id', C, '--name', `CLI Verify Test copyB ${runId}`, '--yes', '--output', 'json'], isCopy);
  }

  // channel-labels
  const lab = makeLabel(runId, `验${randomBytes(2).toString('hex')}`);
  judge('channel-labels', 'create-label', lab.ok ? 'PASS' : 'FAIL', lab.problem || '');
  if (lab.ok) {
    const B = lab.labelId;
    step('channel-labels', 'label-list', ['viewer', 'label', 'list', '--size', '50', '--output', 'json'], (r) =>
      r.exitCode === 0 && strictJson(r).contents.some((l) => l.id === B) ? true : `exit ${r.exitCode}`);
    const labelled = makeChannel(runId, { label: 'labelled' });
    judge('channel-labels', 'create a channel to label', labelled.ok ? 'PASS' : 'FAIL', labelled.problem || '');
    if (labelled.ok) {
      const K = labelled.channelId;
      step('channel-labels', 'attach through the alias', ['channel', 'label', 'add', '-c', K, '-l', B, '--yes', '--output', 'json'], (r) => {
        const o = looseJson(r);
        return r.exitCode === 0 && o.success === true && o.data.channelIds.includes(K) ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`;
      });
      step('channel-labels', 'filter by label', ['account', 'api', 'channels', '--label-id', B, '--output', 'json'], (r) =>
        r.exitCode === 0 && strictJson(r).channels.includes(Number(K)) ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`);
      step('channel-labels', 'the original path does the same', ['viewer', 'label', 'channel-ref', 'add', '-c', K, '-l', B, '--force', '--output', 'json'], (r) =>
        r.exitCode === 0 && looseJson(r).success === true ? true : `exit ${r.exitCode}`);
    }
  }

  // watch-condition
  const watch = makeChannel(runId, { label: 'watch' });
  judge('watch-condition', 'create', watch.ok ? 'PASS' : 'FAIL', watch.problem || '');
  if (watch.ok) {
    const W = watch.channelId;
    step('watch-condition', 'set password viewing', ['watch-condition', 'set', '--channel-id', W, '--rank', '1', '--auth-type', 'code', '--enabled', 'Y', '--auth-code', 'abc123', '--output', 'json'], (r) => {
      const o = strictJson(r);
      return r.exitCode === 0 && o.success === true && o.channelId === W ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`;
    });
    step('watch-condition', 'read it back', ['watch-condition', 'get', '--channel-id', W, '--output', 'json'], (r) => {
      const o = strictJson(r).find((e) => e.rank === 1);
      return r.exitCode === 0 && o && o.authType === 'code' && o.authCode === 'abc123' && o.enabled === 'Y' ? true : `exit ${r.exitCode}; rank 1 is ${JSON.stringify(o).slice(0, 100)}`;
    });
    step('watch-condition', 'the help names it', ['watch-condition', 'set', '--help'], (r) => (r.exitCode === 0 && r.stdout.includes('为密码观看') ? true : `exit ${r.exitCode}`));
    step('watch-condition', 'missing options are named together', ['watch-condition', 'set', '--channel-id', W, '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('watch-condition set is missing required options: --rank, --enabled.') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    step('watch-condition', 'three missing at once', ['watch-condition', 'set', '--channel-id', W, '--auth-type', 'pay', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('watch-condition set is missing required options: --rank, --enabled, --price.') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
  }

  // channel-booking
  const book = makeChannel(runId, { label: 'booking' });
  judge('channel-booking', 'create', book.ok ? 'PASS' : 'FAIL', book.problem || '');
  if (book.ok) {
    const K = book.channelId;
    const keys = ['bookingEnabled', 'smsRemindEnabled', 'smsRemindSendTimePoint', 'bookingTips', 'displayBookingNumberEnabled', 'customBookingEnabled', 'customBookingCallbackUrl'];
    const getK = ['channel', 'booking', 'get', '--channel-id', K, '--output', 'json'];
    step('channel-booking', 'read', getK, (r) => (r.exitCode === 0 && keys.every((k) => k in strictJson(r)) && strictJson(r).bookingTips === '' ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`));
    step('channel-booking', 'refuse an empty update', ['channel', 'booking', 'update', '--channel-id', K, '--yes', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.startsWith('Error: At least one booking switch option is required') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 120)}`);
    const updateOk = (r) => (r.exitCode === 0 && strictJson(r).success === true ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 120)}`);
    step('channel-booking', 'change one switch (tip)', ['channel', 'booking', 'update', '--channel-id', K, '--booking-tips', '开播前十分钟入场', '--yes', '--output', 'json'], updateOk);
    step('channel-booking', 'change one switch (number)', ['channel', 'booking', 'update', '--channel-id', K, '--display-booking-number-enabled', 'N', '--yes', '--output', 'json'], updateOk);
    step('channel-booking', 'read again', getK, (r) => {
      const o = strictJson(r);
      return r.exitCode === 0 && o.bookingTips === '开播前十分钟入场' && o.displayBookingNumberEnabled === 'N' && o.bookingEnabled === 'Y' && o.smsRemindEnabled === 'N' && o.smsRemindSendTimePoint === 'living' && o.customBookingEnabled === 'N' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
    });
    step('channel-booking', 'reject a bad value', ['channel', 'booking', 'update', '--channel-id', K, '--booking-enabled', 'X', '--yes', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('Invalid value. Must be Y or N') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 120)}`);
  }

  // session-statistics. A fresh channel has no sessions, so the default window answers an empty list.
  const stats = makeChannel(runId, { label: 'stats' });
  judge('session-statistics', 'create', stats.ok ? 'PASS' : 'FAIL', stats.problem || '');
  if (stats.ok) {
    const S = stats.channelId;
    const noSessions = (r) => {
      const o = strictJson(r);
      return r.exitCode === 0 && o && Array.isArray(o.list) && o.list.length === 0 ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`;
    };
    step('session-statistics', 'only the channel ID gives the last 30 days', ['statistics', 'channel-session-stats', '--channel-id', S, '--output', 'json'], noSessions);
    step('session-statistics', 'session IDs alone', ['statistics', 'channel-session-stats', '--channel-id', S, '--session-ids', 'none,such', '--output', 'json'], noSessions);
    step('session-statistics', 'the help names the default', ['statistics', 'channel-session-stats', '--help'], (r) => (r.exitCode === 0 && r.stdout.includes('defaults to 30 days') ? true : `exit ${r.exitCode}`));
  }

  // channel-create-init. The channel it creates is recorded, so cleanup deletes it.
  {
    const F = 'channel-create-init';
    const INIT_NAME = `CLI Verify Test init ${runId}`;
    step(F, 'nothing given names all three', ['channel', 'create-init', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('channel create-init is missing required settings: --name, --scene, --template.') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    step(F, 'only a name names the other two', ['channel', 'create-init', '--name', INIT_NAME, '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('channel create-init is missing required settings: --scene, --template.') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    let initId;
    step(F, 'flat options create the channel', ['channel', 'create-init', '--name', INIT_NAME, '--scene', 'topclass', '--template', 'ppt', '--description', 'created by the verification skill', '--password', 'abc123', '--force', '--output', 'json'], (r) => {
      const o = looseJson(r);
      const id = o && o.result && o.result.channelId;
      return r.exitCode === 0 && o.success === true && /^\d+$/.test(String(id)) ? ((initId = String(id)), true) : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 120)}`;
    });
    if (initId) {
      appendManifest(runId, { channelId: initId, name: INIT_NAME, createdAt: new Date().toISOString() });
      step(F, 'read back the stored settings', ['channel', 'get', '--channelId', initId, '--output', 'json'], (r) => {
        const o = looseJson(r);
        return r.exitCode === 0 && o.name === INIT_NAME && o.newScene === 'topclass' && o.template === 'ppt' && o.desc === 'created by the verification skill' && o.channelPasswd === '***masked***' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
      });
    } else {
      judge(F, 'read back the stored settings', 'SKIPPED', 'the create step gave no channel ID');
    }
  }

  // channel-create-options. Every option of channel create reaches the API: the
  // description is stored while the channel is created, the viewer limit follows right
  // after, and each recording option belongs to one scene. The channels carry the run ID,
  // and are recorded, so cleanup deletes them. Creating a small class needs account
  // balance, so that path runs only with POLYV_VERIFY_SMALL_CLASS=1.
  {
    const F = 'channel-create-options';
    const NAME = `CLI Verify Test options ${runId}`;
    step(F, 'the removed --auto-record is named', ['channel', 'create', '--name', NAME, '--auto-record', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('--auto-record has no effect') && r.stderr.includes('--record-mode <auto|manual>') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    step(F, '--record-mode on another scene is refused', ['channel', 'create', '--name', NAME, '--record-mode', 'manual', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('--record-mode applies only to --scene seminar') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    step(F, 'a small class needs its class size', ['channel', 'create', '--name', NAME, '--scene', 'smallclass', '--is-record', 'Y', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes('--small-class-size-limit is required for --scene smallclass') ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 160)}`);
    let id;
    step(F, 'description and viewer limit are stored', ['channel', 'create', '--name', NAME, '--password', 'abc123', '--description', 'created with a description', '--max-viewers', '500', '--output', 'json'], (r) => {
      const o = looseJson(r);
      const c = o && o.channelId;
      return r.exitCode === 0 && /^\d+$/.test(String(c)) && o.description === 'created with a description' && o.maxViewers === 500 ? ((id = String(c)), true) : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 140)}`;
    });
    const LIMIT_STEPS = ['read back the description and the limit', 'channel update switches the limit on', 'read back the new limit'];
    if (id) {
      appendManifest(runId, { channelId: id, name: NAME, createdAt: new Date().toISOString() });
      step(F, LIMIT_STEPS[0], ['channel', 'get', '--channelId', id, '--output', 'json'], (r) => {
        const o = strictJson(r);
        return r.exitCode === 0 && o.desc === 'created with a description' && o.maxViewer === 500 && o.maxViewerRestrict === 'Y' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
      });
      step(F, LIMIT_STEPS[1], ['channel', 'update', '--channelId', id, '--max-viewers', '300', '--output', 'json'], (r) =>
        r.exitCode === 0 ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
      step(F, LIMIT_STEPS[2], ['channel', 'get', '--channelId', id, '--output', 'json'], (r) => {
        const o = strictJson(r);
        return r.exitCode === 0 && o.maxViewer === 300 && o.maxViewerRestrict === 'Y' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
      });
    } else {
      for (const s of LIMIT_STEPS) judge(F, s, 'SKIPPED', 'the create step gave no channel ID');
    }
    const SEM_NAME = `CLI Verify Test seminar ${runId}`;
    let sid;
    step(F, 'a seminar takes its recording mode at creation', ['channel', 'create', '--name', SEM_NAME, '--scene', 'seminar', '--template', 'seminar', '--record-mode', 'manual', '--output', 'json'], (r) => {
      const o = looseJson(r);
      const c = o && o.channelId;
      return r.exitCode === 0 && /^\d+$/.test(String(c)) && o.recordMode === 'manual' ? ((sid = String(c)), true) : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 140)}`;
    });
    const SEM_STEPS = ['the stored recording mode is manual', 'the recording is switched off', 'read back the switched-off recording'];
    if (sid) {
      appendManifest(runId, { channelId: sid, name: SEM_NAME, createdAt: new Date().toISOString() });
      step(F, SEM_STEPS[0], ['channel', 'seminar-record', 'get', '--channel-id', sid, '--output', 'json'], (r) => {
        const o = strictJson(r);
        return r.exitCode === 0 && o.enabled === 'Y' && o.mode === 'manual' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
      });
      step(F, SEM_STEPS[1], ['channel', 'seminar-record', 'update', '--channel-id', sid, '--enabled', 'N', '--record-mode', 'auto', '--force', '--output', 'json'], (r) =>
        r.exitCode === 0 ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
      step(F, SEM_STEPS[2], ['channel', 'seminar-record', 'get', '--channel-id', sid, '--output', 'json'], (r) => {
        const o = strictJson(r);
        return r.exitCode === 0 && o.enabled === 'N' && o.mode === 'auto' ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
      });
    } else {
      for (const s of SEM_STEPS) judge(F, s, 'SKIPPED', 'the seminar create step gave no channel ID');
    }
    // Creating a small class sits on the paid path: the API checks the account
    // balance before it creates one. The step runs only when POLYV_VERIFY_SMALL_CLASS=1
    // says so. The public reads do not return the class size or the record switch;
    // the backend writes the class size into the link mic limit, so that is the proof.
    const SC_STEPS = ['a small class is created with its class size', 'read back the small class'];
    if (process.env.POLYV_VERIFY_SMALL_CLASS === '1') {
      const SC_NAME = `CLI Verify Test smallclass ${runId}`;
      let scid;
      step(F, SC_STEPS[0], ['channel', 'create', '--name', SC_NAME, '--scene', 'smallclass', '--small-class-size-limit', '1', '--is-record', 'Y', '--output', 'json'], (r) => {
        const o = looseJson(r);
        const c = o && o.channelId;
        return r.exitCode === 0 && /^\d+$/.test(String(c)) && o.scene === 'smallclass' && o.isRecord === 'Y' ? ((scid = String(c)), true) : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 140)}`;
      });
      if (scid) {
        appendManifest(runId, { channelId: scid, name: SC_NAME, createdAt: new Date().toISOString() });
        step(F, SC_STEPS[1], ['channel', 'get', '--channelId', scid, '--output', 'json'], (r) => {
          const o = strictJson(r);
          return r.exitCode === 0 && o.newScene === 'smallclass' && o.linkMicLimit === 1 ? true : `exit ${r.exitCode}; ${JSON.stringify(o).slice(0, 160)}`;
        });
      } else {
        judge(F, SC_STEPS[1], 'SKIPPED', 'the small-class create step gave no channel ID');
      }
    } else {
      for (const s of SC_STEPS) judge(F, s, 'SKIPPED', 'creating a small-class channel is on the paid path; set POLYV_VERIFY_SMALL_CLASS=1 to drive it');
    }
  }

  // chat-badwords
  const uid = FILE_ENV.POLYV_USER_ID;
  const word = `cli验收词${runId}`;
  const before = step('chat-badwords', 'list', ['chat', 'badword', 'list', '--output', 'json'], (r) => (r.exitCode === 0 && Array.isArray(strictJson(r)) ? true : `exit ${r.exitCode}`));
  if (!uid) {
    judge('chat-badwords', 'add', 'SKIPPED', 'POLYV_USER_ID is not in .env.test');
  } else if (before.exitCode === 0) {
    const count = JSON.parse(before.stdout).length;
    step('chat-badwords', 'refuse an add without the account', ['chat', 'badword', 'add', '--words', word, '--yes', '--output', 'json'], (r) =>
      r.exitCode === 1 && r.stderr.includes(`required option '--user-id <id>' not specified`) ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 120)}`);
    step('chat-badwords', 'add', ['chat', 'badword', 'add', '--user-id', uid, '--words', word, '--yes', '--output', 'json'], (r) =>
      r.exitCode === 0 && strictJson(r).count === count + 1 ? true : `exit ${r.exitCode}; stdout ${r.stdout.replace(uid, '<uid>').slice(0, 100)}`);
    step('chat-badwords', 'read back', ['chat', 'badword', 'list', '--output', 'json'], (r) => (r.exitCode === 0 && strictJson(r).includes(word) ? true : `exit ${r.exitCode}; the word is not in the list`));
    step('chat-badwords', 'delete', ['chat', 'badword', 'delete', '--words', word, '--yes', '--output', 'json'], (r) =>
      r.exitCode === 0 && Array.isArray(strictJson(r)) && !strictJson(r).includes(word) ? true : `exit ${r.exitCode}; stdout ${r.stdout.slice(0, 100)}`);
  }

  // chat-day-range. chat list defaults to "today". The day must be the local one: up to
  // CLI 1.9.0 it was the UTC date, so between midnight and 08:00 in UTC+8 a message sent
  // minutes ago was outside the default range. The step proves the default range on every
  // run, and spells out the window when the run happens outside it.
  {
    const F = 'chat-day-range';
    const LISTED = 'the default range lists a message sent just now';
    const chat = makeChannel(runId, { label: 'chat' });
    judge(F, 'create', chat.ok ? 'PASS' : 'FAIL', chat.problem || '');
    const text = `day-range ${runId}`;
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const localDay = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const utcDay = today.toISOString().slice(0, 10);
    // chat list prints "ℹ️  No chat messages found" instead of JSON when the range is empty,
    // which is exactly what a wrong default range produces. extractJson throws then, so
    // an empty listing is judged, never crashed on.
    const listed = (r) => {
      if (r.exitCode !== 0) return `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`;
      let items;
      try {
        items = looseJson(r);
      } catch {
        items = null;
      }
      if (!Array.isArray(items)) return r.stdout.includes('No chat messages found') ? 'the listing is empty: the default range does not cover the message' : `stdout ${r.stdout.slice(0, 140)}`;
      return items.some((m) => m && m.content === text) ? true : `the message is not among the ${items.length} listed`;
    };
    if (!chat.ok) {
      judge(F, 'send a message', 'SKIPPED', 'the channel was not created');
      judge(F, LISTED, 'SKIPPED', 'the channel was not created');
    } else {
      const sent = step(F, 'send a message', ['chat', 'send', '--channel-id', chat.channelId, '--msg', text, '--nickname', 'VerifyBot', '--output', 'json'], (r) =>
        r.exitCode === 0 ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
      if (sent.exitCode !== 0) {
        judge(F, LISTED, 'SKIPPED', 'the message was not sent');
      } else {
        // The chat read is eventually consistent; list again briefly until the message shows.
        let r;
        let found = false;
        for (let attempt = 0; attempt < 4 && !found; attempt += 1) {
          sleep(3000);
          r = runCli(runId, ['chat', 'list', '--channel-id', chat.channelId, '--page', '1', '--size', '50', '--output', 'json']);
          found = listed(r) === true;
        }
        // Only inside the window (local day and UTC day differ) would a UTC default fail;
        // outside it the step passes on any build, so say when the proof is not a proof.
        const note = utcDay === localDay ? '' : `local ${localDay} vs UTC ${utcDay}: inside the window where a UTC default fails`;
        verdicts.push({ feature: F, step: LISTED, state: found ? 'PASS' : 'FAIL', detail: found ? note : String(listed(r)) });
      }
    }
  }

  // ai-video-download: the refusals. Saving needs a task in status 20.
  const tasks = step('ai-video-download', 'list tasks', ['ai', 'video-produce', 'list', '--size', '50', '--output', 'json'], (r) =>
    r.exitCode === 0 && Array.isArray(strictJson(r).contents) ? true : `exit ${r.exitCode}`);
  const downloads = join(runDir(runId), 'downloads');
  if (tasks.exitCode === 0) {
    const list = JSON.parse(tasks.stdout).contents;
    const expired = list.find((t) => t.status === 50);
    const draft = list.find((t) => t.status === 5);
    if (expired) {
      step('ai-video-download', 'refuse an expired task', ['ai', 'video-produce', 'download', '--id', String(expired.id), '--type', 'all', '--dir', downloads, '--output', 'json'], (r) =>
        r.exitCode === 1 && r.stdout === '' && r.stderr === `Unexpected error: Task ${expired.id} expired (status 50): its files are no longer available\n` ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
    } else {
      judge('ai-video-download', 'refuse an expired task', 'SKIPPED', 'no task with status 50 on the account');
    }
    if (draft) {
      step('ai-video-download', 'refuse a draft', ['ai', 'video-produce', 'download', '--id', String(draft.id), '--type', 'video', '--dir', downloads, '--output', 'json'], (r) =>
        r.exitCode === 1 && r.stderr === `Unexpected error: Task ${draft.id} has no video to download (status 5)\n` ? true : `exit ${r.exitCode}; stderr ${r.stderr.slice(0, 140)}`);
    } else {
      judge('ai-video-download', 'refuse a draft', 'SKIPPED', 'no task with status 5 on the account');
    }
    judge('ai-video-download', 'nothing half-written', !existsSync(downloads) || readdirSync(downloads).length === 0 ? 'PASS' : 'FAIL', existsSync(downloads) ? readdirSync(downloads).join(', ') : '');
    judge('ai-video-download', 'save everything', list.some((t) => t.status === 20) ? 'FAIL' : 'SKIPPED', list.some((t) => t.status === 20) ? 'a status 20 task exists: drive the saving step by its recipe' : 'no task in status 20 on the test account');
  }

  // skill-command-index: the committed index matches the command tree of the repo's own build.
  // This one check reads packages/cli/dist, whatever POLYV_VERIFY_CLI_ENTRY points at.
  {
    const check = spawnSync(process.execPath, [join(REPO_ROOT, 'scripts', 'generate-skill-command-index.mjs'), '--check', 'polyv-live-cli'], { cwd: REPO_ROOT, encoding: 'utf8', timeout: 60000 });
    const out = check.error ? check.error.message : `${check.stdout || ''}${check.stderr || ''}`.trim().split('\n').filter(Boolean).join(' | ');
    judge('skill-command-index', 'the committed index matches the command tree', check.status === 0 ? 'PASS' : 'FAIL', check.status === 0 ? '' : out);
  }

  // cross-cutting, read back from the evidence of this run
  const records = readFileSync(join(runDir(runId), 'commands.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const carried = records.every((r) => {
    if (rawArgv.has(JSON.stringify(r.argv.slice(1).filter((a, i, all) => !(all[i - 1] === '--source') && a !== '--source')))) return true;
    return r.argv.includes('--source') || r.argv.includes('--help') || r.argv.includes('--version') || SOURCE_EXEMPT.has(r.argv[1]);
  });
  judge('cross-cutting', 'every API command carries --source', carried ? 'PASS' : 'FAIL');
  const evidence = JSON.stringify(records);
  const clean = SECRETS.length === 2 && SECRETS.every((value) => !evidence.includes(value));
  judge('cross-cutting', 'no app id or secret in the evidence', clean ? 'PASS' : 'FAIL');

  // cleanup
  const expectedChannels = readManifest(runId).map((c) => c.channelId);
  const expectedLabels = readList(runId, LABELS).map((l) => l.labelId);
  const summary = performCleanup(runId);
  const gone = new Set([...summary.deleted, ...summary.alreadyGone, ...summary.swept]);
  const channelsOk = expectedChannels.every((id) => gone.has(id)) && copies.every((id) => gone.has(id));
  judge('cleanup', 'scratch channels, copies and labels removed', channelsOk && expectedLabels.every((id) => summary.labelsDeleted.includes(id)) && summary.failed.length === 0 ? 'PASS' : 'FAIL', `deleted ${summary.deleted.length}, already gone ${summary.alreadyGone.length}, swept ${summary.swept.length}, labels ${summary.labelsDeleted.length}, failed ${JSON.stringify(summary.failed)}`);
  return finish();
}

function cmdDefaultPass(runId) {
  requireCredentials();
  if (!existsSync(CLI_ENTRY)) {
    fail(`CLI entry not found: ${CLI_ENTRY}. Run: pnpm --filter polyv-live-cli build, or set POLYV_VERIFY_CLI_ENTRY`);
  }
  return defaultPass(runId);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === '--help' || argv[0] === '-h') {
    return usage();
  }

  let explicitRun;
  if (argv[0] === '--run') {
    explicitRun = argv[1];
    argv.splice(0, 2);
  }
  let args = argv;
  // `plv run ...` always passes its arguments to the CLI, even when the first
  // one spells a reserved word. `plv raw ...` does the same without --source.
  const forcedPassthrough = args[0] === 'run' || args[0] === 'raw';
  const addSource = args[0] !== 'raw';
  if (forcedPassthrough) {
    args = args.slice(1);
  }

  const runId = resolveRun(explicitRun);
  const sub = args[0];
  if (!forcedPassthrough && RESERVED.has(sub)) {
    if (sub === 'start') return cmdStart(args.slice(1));
    if (sub === 'status') return cmdStatus(runId);
    if (sub === 'doctor') return cmdDoctor(runId);
    if (sub === 'default-pass') return cmdDefaultPass(runId);
    if (sub === 'create-channel') return cmdCreateChannel(runId, args.slice(1));
    if (sub === 'create-label') return cmdCreateLabel(runId, args.slice(1));
    if (sub === 'cleanup') return cmdCleanup(runId);
  }

  if (args.length === 0) {
    return usage();
  }
  requireCredentials();
  if (!existsSync(CLI_ENTRY)) {
    fail(`CLI entry not found: ${CLI_ENTRY}. Run: pnpm --filter polyv-live-cli build`);
  }
  const result = runCli(runId, args, { addSource });
  printResult(result);
  process.exit(result.exitCode);
}

main();
