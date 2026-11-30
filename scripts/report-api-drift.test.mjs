import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReport, diffInventories, diffParams, oldVersionUsages, parseArgs, versionGroups } from './report-api-drift.mjs';

const param = (name, extra = {}) => ({ group: '', name, required: 'false', type: 'String', desc: '', ...extra });
// A record has the fields the inventory writes: the id is the method and the path.
const api = (id, requestParams, extra = {}) => ({
  id,
  method: id.slice(0, id.indexOf(' ')),
  path: id.slice(id.indexOf(' ') + 1),
  sourceDoc: `docs/${id}.md`,
  module: id.split('/')[2],
  sdk: { implemented: false },
  requestParams,
  ...extra
});
const cli = (id, used, usages = []) => ({ id, cli: { used, usages } });

test('diffParams reports each kind of change with a group-qualified key', () => {
  const changes = diffParams(
    [param('kept'), param('gone'), param('flip', { required: 'false' }), param('retyped', { type: 'String' }), param('reworded', { desc: 'old' })],
    [
      param('kept'),
      param('added'),
      param('flip', { required: 'true' }),
      param('retyped', { type: 'Integer' }),
      param('reworded', { desc: 'new' }),
      param('amount', { group: 'rules', required: 'true' })
    ]
  );

  assert.deepEqual(
    changes.map((change) => [change.kind, change.key]),
    [
      ['added', 'added'],
      ['required', 'flip'],
      ['type', 'retyped'],
      ['desc', 'reworded'],
      ['added', 'rules.amount'],
      ['removed', 'gone']
    ]
  );
  assert.equal(changes[1].from, 'false');
  assert.equal(changes[1].param.required, 'true');
});

test('a param moved into a nested object is a removal and an addition, not a rename', () => {
  const changes = diffParams([param('tips')], [param('tips', { group: 'rules' })]);

  assert.deepEqual(
    changes.map((change) => change.key),
    ['rules.tips', 'tips']
  );
});

test('diffInventories separates new, removed, changed and description-only endpoints', () => {
  const base = {
    apis: [
      api('GET /live/a', [param('x'), param('gone')]),
      api('GET /live/b', [param('x')]),
      api('GET /live/c', [param('x'), param('y', { desc: 'before' })]),
      api('GET /live/removed', [])
    ]
  };
  const current = {
    apis: [
      api('GET /live/a', [param('x'), param('added')], { sdk: { implemented: true } }),
      api('GET /live/b', [param('x')]),
      api('GET /live/c', [param('x'), param('y', { desc: 'after' })]),
      api('GET /live/new', [param('n')], { sdk: { implemented: true } })
    ]
  };
  const cliInventory = {
    apis: [
      cli('GET /live/a', true, [{ file: 'packages/cli/src/services/a.ts', line: 12 }]),
      cli('GET /live/b', true, [{ file: 'packages/cli/src/services/b.ts', line: 30 }]),
      cli('GET /live/c', false),
      cli('GET /live/new', false)
    ]
  };

  const drift = diffInventories(base, current, cliInventory);

  assert.deepEqual(
    drift.added.map((entry) => [entry.api.id, entry.sdk, entry.cli.used]),
    [['GET /live/new', true, false]]
  );
  assert.deepEqual(drift.removed.map((entry) => entry.id), ['GET /live/removed']);
  assert.deepEqual(drift.changed.map((entry) => entry.api.id), ['GET /live/a']);
  assert.deepEqual(drift.changed[0].changes.map((change) => change.key), ['added', 'gone']);
  assert.equal(drift.changed[0].cli.usages[0].line, 12);
  assert.deepEqual(drift.descOnly.map((entry) => entry.api.id), ['GET /live/c']);
  assert.equal(drift.withoutBaselineParams, 0);
});

test('an endpoint whose baseline predates requestParams is counted and not compared', () => {
  const base = { apis: [{ id: 'GET /live/old', sourceDoc: 'docs/GET /live/old.md', sdk: { implemented: true } }] };
  const current = { apis: [api('GET /live/old', [param('x')], { sdk: { implemented: true } })] };

  const drift = diffInventories(base, current, null);

  assert.equal(drift.withoutBaselineParams, 1);
  assert.deepEqual(drift.changed, []);
  assert.deepEqual(drift.added, []);
});

test('two docs of the same endpoint are each compared with their own baseline record', () => {
  const logo = api('GET /live/x', [param('logo')], { sourceDoc: 'logo.md' });
  const cover = api('GET /live/x', [param('cover')], { sourceDoc: 'cover.md' });
  const base = { apis: [logo, cover] };
  const current = { apis: [{ ...cover }, { ...logo }] };

  const drift = diffInventories(base, current, null);

  assert.deepEqual(drift.changed, []);
  assert.deepEqual(drift.descOnly, []);
  assert.deepEqual(drift.added, []);
});

test('respelling a required flag or a type is not a change, a real flip still is', () => {
  assert.deepEqual(diffParams([param('a', { required: 'false', type: 'String' })], [param('a', { required: '否', type: 'string' })]), []);
  assert.deepEqual(
    diffParams([param('a', { required: 'true', type: 'Integer' })], [param('a', { required: '否', type: 'int' })]).map((change) => change.kind),
    ['required']
  );
});

test('coverage is unknown when there is no CLI inventory', () => {
  const current = { apis: [api('GET /live/new', [param('n')], { sdk: { implemented: true } })] };

  const drift = diffInventories({ apis: [] }, current, null);

  assert.deepEqual(drift.added.map((entry) => [entry.sdk, entry.cli]), [[true, null]]);
});

test('the report names the baseline, lists each class of drift with its CLI call sites, and the cumulative gap', () => {
  const base = { generatedAt: '2026-06-01T00:00:00.000Z', apis: [api('GET /live/a', [param('x')])] };
  const current = {
    generatedAt: '2026-06-08T00:00:00.000Z',
    apis: [
      api('GET /live/a', [param('x'), param('added', { desc: '新增参数' })], { sdk: { implemented: true } }),
      api('GET /live/new', [param('n')], { module: 'channel' })
    ]
  };
  const cliInventory = {
    apis: [
      cli('GET /live/a', true, [{ file: 'packages/cli/src/services/a.ts', line: 12 }]),
      cli('GET /live/new', false)
    ]
  };

  const report = buildReport({
    base,
    baseLabel: 'HEAD:docs/api-reference/api-inventory.json',
    current,
    currentLabel: 'docs/api-reference/api-inventory.json',
    drift: diffInventories(base, current, cliInventory),
    cliInventory
  });
  const text = report.text;

  assert.equal(report.count, 2);
  assert.match(text, /base:    HEAD:docs\/api-reference\/api-inventory\.json, generated 2026-06-01T00:00:00\.000Z, 1 APIs/);
  assert.match(text, /current: docs\/api-reference\/api-inventory\.json, generated 2026-06-08T00:00:00\.000Z, 2 APIs/);
  assert.match(text, /## New endpoints \(1 endpoint, 1 doc\)\nsdk  cli  endpoint  source doc\nN    N    GET \/live\/new  docs\/GET \/live\/new\.md/);
  assert.match(text, /### GET \/live\/a  \(docs\/GET \/live\/a\.md\)\nCLI: packages\/cli\/src\/services\/a\.ts:12\n  \+ added  String  required=false  新增参数/);
  assert.match(text, /## Endpoints no CLI command uses yet \(1 endpoint, cumulative\)\nchannel \(1\)\nN    N    GET \/live\/new/);
});

test('without drift the report says so and counts nothing', () => {
  const inventory = { generatedAt: '2026-06-01T00:00:00.000Z', apis: [api('GET /live/a', [param('x')])] };
  const report = buildReport({
    base: inventory,
    baseLabel: 'HEAD',
    current: inventory,
    currentLabel: 'working copy',
    drift: diffInventories(inventory, inventory, null),
    cliInventory: null
  });

  assert.equal(report.count, 0);
  assert.ok(report.text.endsWith('No drift.\n'));
  assert.doesNotMatch(report.text, /cumulative/);
});

test('every value option lands under the name the script reads', () => {
  assert.deepEqual(parseArgs(['--base-ref', 'abc', '--base', 'b.json', '--current', 'c.json', '--cli', 'd.json', '--exit-code']), {
    baseRef: 'abc',
    base: 'b.json',
    current: 'c.json',
    cli: 'd.json',
    exitCode: true
  });
  assert.deepEqual(parseArgs([]), {});
  assert.throws(() => parseArgs(['--base-ref']), Error);
  assert.throws(() => parseArgs(['--bogus', 'x']), Error);
});

test('an endpoint documented twice is listed once, with its other docs', () => {
  const base = { generatedAt: '2026-12-01T00:00:00.000Z', apis: [] };
  const current = {
    generatedAt: '2026-12-08T00:00:00.000Z',
    apis: [
      api('GET /live/v4/user/package-resource/get', [], { sourceDoc: 'a.md', module: 'user' }),
      api('GET /live/v4/user/package-resource/get', [], { sourceDoc: 'b.md', module: 'user' })
    ]
  };
  const cliInventory = { apis: [], unmatchedUsages: [] };

  const text = buildReport({
    base,
    baseLabel: 'HEAD',
    current,
    currentLabel: 'working copy',
    drift: diffInventories(base, current, cliInventory),
    cliInventory
  }).text;

  assert.match(
    text,
    /## New endpoints \(1 endpoint, 2 docs\)\nsdk  cli  endpoint  source doc\nN    N    GET \/live\/v4\/user\/package-resource\/get  a\.md\n           also documented in b\.md/
  );
  assert.match(
    text,
    /## Endpoints no CLI command uses yet \(1 endpoint, cumulative\)\nuser \(1\)\nN    N    GET \/live\/v4\/user\/package-resource\/get  a\.md\n           also documented in b\.md/
  );
});

test('a new record that replaces an older version says so, and names the command still on the old version', () => {
  const newer = api('POST /live/v5/channel/create', [], {
    sourceDoc: 'v5/channel/create.md',
    module: 'v5',
    supersededBy: [{ title: '创建频道', version: 4, method: 'POST', path: '/live/v4/channel/create', sourceDoc: 'v4/channel/create.md' }]
  });
  const base = { generatedAt: '2026-12-01T00:00:00.000Z', apis: [] };
  const current = {
    generatedAt: '2026-12-08T00:00:00.000Z',
    apis: [newer],
    supersededApis: [
      {
        title: '创建频道',
        version: 4,
        method: 'POST',
        path: '/live/v4/channel/create',
        sourceDoc: 'v4/channel/create.md',
        replacedBy: 'v5/channel/create.md'
      }
    ]
  };
  const cliInventory = {
    apis: [cli('POST /live/v5/channel/create', false)],
    unmatchedUsages: [
      { usageType: 'sdk-service', method: 'POST', normalizedPath: '/live/v4/channel/create', file: 'packages/cli/src/services/channel.service.sdk.ts', line: 78 },
      { usageType: 'sdk-service', method: 'POST', normalizedPath: '/live/v3/other', file: 'other.ts', line: 1 },
      { usageType: 'sdk-unresolved' }
    ]
  };

  const text = buildReport({
    base,
    baseLabel: 'HEAD',
    current,
    currentLabel: 'working copy',
    drift: diffInventories(base, current, cliInventory),
    cliInventory
  }).text;

  assert.match(text, /N    N    POST \/live\/v5\/channel\/create  v5\/channel\/create\.md\n           replaces v4 POST \/live\/v4\/channel\/create \(v4\/channel\/create\.md\)\n           the CLI still calls an old version at packages\/cli\/src\/services\/channel\.service\.sdk\.ts:78: move that command to the newer version/);
  assert.match(
    text,
    /## CLI calls to a version the docs supersede \(1\)\nv4  POST \/live\/v4\/channel\/create  packages\/cli\/src\/services\/channel\.service\.sdk\.ts:78  replaced by v5\/channel\/create\.md/
  );
  assert.doesNotMatch(text, /\/live\/v3\/other/);
});

test('functions listed under more than one version are grouped, same-version duplicates are not', () => {
  const v1 = api('GET /live/v1/statistics/{param}/viewlog', [], { version: 1 });
  const v2 = api('GET /live/v2/statistics/{param}/viewlog', [], { version: 2 });
  const twice = api('GET /live/v3/channel/pptRecord/get-setting', [], { version: 3, sourceDoc: 'a.md' });
  const twiceAgain = { ...twice, sourceDoc: 'b.md' };
  const other = api('GET /live/v3/channel/pptRecord/setting', [], { version: 3 });

  assert.deepEqual(
    versionGroups([v1, v2, twice, twiceAgain, other]).map((group) => [group.key, group.records.map((record) => record.version)]),
    [['GET /live/v*/statistics/{param}/viewlog', [1, 2]]]
  );
});

test('with no drift the report still prints the backlog and the version checks', () => {
  const inventory = { generatedAt: '2026-06-01T00:00:00.000Z', apis: [api('GET /live/a', [param('x')], { version: 3 })] };
  const cliInventory = { apis: [cli('GET /live/a', false)], unmatchedUsages: [] };

  const report = buildReport({
    base: inventory,
    baseLabel: 'HEAD',
    current: inventory,
    currentLabel: 'working copy',
    drift: diffInventories(inventory, inventory, cliInventory),
    cliInventory
  });

  assert.equal(report.count, 0);
  assert.match(report.text, /No drift\./);
  assert.match(report.text, /## CLI calls to a version the docs supersede \(0\)/);
  assert.match(report.text, /## Functions the inventory lists under more than one version \(0\)/);
  assert.match(report.text, /## Endpoints no CLI command uses yet \(1 endpoint, cumulative\)/);
});
