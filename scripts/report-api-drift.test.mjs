import assert from 'node:assert/strict';
import test from 'node:test';
import { buildReport, diffInventories, diffParams, parseArgs } from './report-api-drift.mjs';

const param = (name, extra = {}) => ({ group: '', name, required: 'false', type: 'String', desc: '', ...extra });
const api = (id, requestParams, extra = {}) => ({
  id,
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
  assert.match(text, /## New endpoints \(1\)\nsdk  cli  endpoint  source doc\nN    N    GET \/live\/new  docs\/GET \/live\/new\.md/);
  assert.match(text, /### GET \/live\/a  \(docs\/GET \/live\/a\.md\)\nCLI: packages\/cli\/src\/services\/a\.ts:12\n  \+ added  String  required=false  新增参数/);
  assert.match(text, /## Endpoints no CLI command uses yet \(1, cumulative\)\nchannel \(1\)\nN    N    GET \/live\/new/);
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
