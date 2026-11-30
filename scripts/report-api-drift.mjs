#!/usr/bin/env node
// Prints what changed in the API docs between the committed inventory and the regenerated one.
// The committed docs/api-reference/api-inventory.json is the baseline:
//   pnpm api:inventory && pnpm cli:inventory && pnpm api:drift
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const inventoryPath = 'docs/api-reference/api-inventory.json';
const cliInventoryPath = 'docs/api-reference/cli-inventory.json';
const descWidth = 110;

const paramKey = (param) => (param.group ? `${param.group}.${param.name}` : param.name);
// One endpoint can have several records, one per source doc, so a record is matched by both.
const recordKey = (api) => `${api.id} ${api.sourceDoc}`;
const REQUIRED_SPELLINGS = new Set(['是', 'true', 'yes', 'y', 'required', '必填']);
const OPTIONAL_SPELLINGS = new Set(['否', 'false', 'no', 'n', '可选']);

function normalizeRequired(value) {
  const text = String(value ?? '').trim().toLowerCase();
  if (REQUIRED_SPELLINGS.has(text)) return 'true';
  if (OPTIONAL_SPELLINGS.has(text)) return 'false';
  return text;
}

function normalizeType(value) {
  const text = String(value ?? '').trim().toLowerCase();
  return text === 'int' ? 'integer' : text === 'bool' ? 'boolean' : text;
}

export function diffParams(before, after) {
  const beforeByKey = new Map(before.map((param) => [paramKey(param), param]));
  const afterByKey = new Map(after.map((param) => [paramKey(param), param]));
  const changes = [];

  for (const [key, param] of afterByKey) {
    const previous = beforeByKey.get(key);
    if (!previous) {
      changes.push({ kind: 'added', key, param });
      continue;
    }
    if (normalizeRequired(previous.required) !== normalizeRequired(param.required)) {
      changes.push({ kind: 'required', key, param, from: previous.required });
    }
    if (normalizeType(previous.type) !== normalizeType(param.type)) {
      changes.push({ kind: 'type', key, param, from: previous.type });
    }
    if (previous.desc !== param.desc) changes.push({ kind: 'desc', key, param, from: previous.desc });
  }

  for (const [key, param] of beforeByKey) {
    if (!afterByKey.has(key)) changes.push({ kind: 'removed', key, param });
  }
  return changes;
}

export function diffInventories(base, current, cliInventory) {
  const baseByKey = new Map(base.apis.map((api) => [recordKey(api), api]));
  const currentKeys = new Set(current.apis.map(recordKey));
  const cliById = new Map((cliInventory?.apis || []).map((api) => [api.id, api]));
  const coverage = (api) => ({ sdk: api.sdk?.implemented === true, cli: cliById.get(api.id)?.cli || null });
  const withCoverage = (api) => ({ api, ...coverage(api) });

  const added = current.apis.filter((api) => !baseByKey.has(recordKey(api))).map(withCoverage);
  const removed = base.apis.filter((api) => !currentKeys.has(recordKey(api)));
  const changed = [];
  const descOnly = [];
  let withoutBaselineParams = 0;

  for (const api of current.apis) {
    const before = baseByKey.get(recordKey(api));
    if (!before) continue;
    if (!Array.isArray(before.requestParams)) {
      withoutBaselineParams += 1;
      continue;
    }
    const changes = diffParams(before.requestParams, api.requestParams || []);
    if (changes.length === 0) continue;
    const entry = { ...withCoverage(api), changes };
    (changes.every((change) => change.kind === 'desc') ? descOnly : changed).push(entry);
  }

  return { added, removed, changed, descOnly, withoutBaselineParams };
}

const truncate = (value) => {
  const text = String(value ?? '');
  return text.length > descWidth ? `${text.slice(0, descWidth - 1)}…` : text;
};

function formatParam(param) {
  return [param.type || '-', param.required ? `required=${param.required}` : '', truncate(param.desc)]
    .filter(Boolean)
    .join('  ');
}

function formatChange(change) {
  const { kind, key, param } = change;
  if (kind === 'added' || kind === 'removed') return `  ${kind === 'added' ? '+' : '-'} ${key}  ${formatParam(param)}`;
  if (kind === 'desc') return `  ~ ${key}  ${truncate(change.from)}  =>  ${truncate(param.desc)}`;
  return `  ! ${key}  ${kind} ${change.from || '-'} => ${kind === 'required' ? param.required : param.type}`;
}

function formatCoverage({ sdk, cli }) {
  if (!cli) return `coverage unknown (no CLI inventory)`;
  if (cli.used) return `CLI: ${cli.usages.map((usage) => `${usage.file}:${usage.line}`).join(', ')}`;
  return sdk ? 'SDK: implemented. CLI: no command uses it' : 'SDK: missing. CLI: missing';
}

function formatEndpointTable(entries) {
  return entries.map(({ api, sdk, cli }) => `${sdk ? 'Y' : 'N'}    ${cli?.used ? 'Y' : 'N'}    ${api.id}  ${api.sourceDoc}`);
}

export function buildReport({ base, baseLabel, current, currentLabel, drift, cliInventory }) {
  const lines = [
    'API doc drift',
    `base:    ${baseLabel}, generated ${base.generatedAt || '?'}, ${base.apis.length} APIs`,
    `current: ${currentLabel}, generated ${current.generatedAt || '?'}, ${current.apis.length} APIs`
  ];
  if (drift.withoutBaselineParams > 0) {
    lines.push(
      `note: ${drift.withoutBaselineParams} endpoints have no baseline request parameters, so their parameters were not compared`
    );
  }

  const total = drift.added.length + drift.removed.length + drift.changed.length + drift.descOnly.length;
  if (total === 0) return { text: `${lines.concat('', 'No drift.').join('\n')}\n`, count: 0 };

  lines.push('', `## New endpoints (${drift.added.length})`, 'sdk  cli  endpoint  source doc', ...formatEndpointTable(drift.added));
  lines.push('', `## Removed endpoints (${drift.removed.length})`);
  lines.push(...drift.removed.map((api) => `      ${api.id}  ${api.sourceDoc}`));

  for (const [title, entries] of [
    ['Existing endpoints with parameter changes', drift.changed],
    ['Description-only changes', drift.descOnly]
  ]) {
    lines.push('', `## ${title} (${entries.length})`);
    for (const entry of entries) {
      lines.push('', `### ${entry.api.id}  (${entry.api.sourceDoc})`, formatCoverage(entry), ...entry.changes.map(formatChange));
    }
  }

  if (cliInventory) {
    const cliById = new Map(cliInventory.apis.map((api) => [api.id, api]));
    const missing = current.apis.filter((api) => !cliById.get(api.id)?.cli?.used);
    lines.push('', `## Endpoints no CLI command uses yet (${missing.length}, cumulative)`);
    const byModule = new Map();
    for (const api of missing) {
      if (!byModule.has(api.module)) byModule.set(api.module, []);
      byModule.get(api.module).push(api);
    }
    lines.push(
      ...[...byModule].flatMap(([module, apis]) => [
        `${module} (${apis.length})`,
        ...formatEndpointTable(apis.map((api) => ({ api, sdk: api.sdk?.implemented === true, cli: cliById.get(api.id)?.cli })))
      ])
    );
  }

  return { text: `${lines.join('\n')}\n`, count: total };
}

export function parseArgs(argv) {
  const valueOptions = { '--base': 'base', '--base-ref': 'baseRef', '--current': 'current', '--cli': 'cli' };
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--exit-code') options.exitCode = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (valueOptions[arg] && argv[index + 1] !== undefined) options[valueOptions[arg]] = argv[++index];
    else throw new Error(`Unknown or incomplete argument: ${arg}`);
  }
  return options;
}

const usage = `Usage: node scripts/report-api-drift.mjs [--base-ref <rev>] [--base <file>] [--current <file>] [--cli <file>] [--exit-code]

Compares the committed API inventory with the regenerated one and prints the drift.
  --base-ref <rev>  git revision holding the baseline (default HEAD)
  --base <file>     baseline inventory file instead of a git revision
  --current <file>  regenerated inventory (default: the working copy of ${inventoryPath})
  --cli <file>      CLI inventory for coverage (default: the working copy of ${cliInventoryPath} if it exists)
  --exit-code       exit 1 when there is any drift, as git diff does`;

function readBase(options) {
  if (options.base) {
    return { label: options.base, inventory: JSON.parse(readFileSync(resolve(repoRoot, options.base), 'utf8')) };
  }
  const label = `${options.baseRef || 'HEAD'}:${inventoryPath}`;
  try {
    // The inventory is larger than the 1 MiB default buffer of execFileSync.
    const json = execFileSync('git', ['show', label], {
      cwd: repoRoot,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'pipe']
    });
    return { label, inventory: JSON.parse(json) };
  } catch (error) {
    const reason = String(error.stderr || error.message).trim().split('\n')[0];
    throw new Error(`Cannot read ${label}: ${reason}. Commit the inventory first, or pass --base <file>.`);
  }
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage);
    return;
  }
  const { label: baseLabel, inventory: base } = readBase(options);
  const currentPath = resolve(repoRoot, options.current || inventoryPath);
  const current = JSON.parse(readFileSync(currentPath, 'utf8'));
  const cliPath = resolve(repoRoot, options.cli || cliInventoryPath);
  const cliInventory = options.cli || existsSync(cliPath) ? JSON.parse(readFileSync(cliPath, 'utf8')) : null;
  const drift = diffInventories(base, current, cliInventory);
  const report = buildReport({
    base,
    baseLabel,
    current,
    currentLabel: options.current || inventoryPath,
    drift,
    cliInventory
  });

  console.log(report.text.trimEnd());
  if (options.exitCode && report.count > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
