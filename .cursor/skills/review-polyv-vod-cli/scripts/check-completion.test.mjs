import assert from 'node:assert/strict';
import test from 'node:test';

import { checkCompletion } from './check-completion.mjs';

const valid = `# 点播审查

## 1. 测试

单元测试通过。packages/vod-cli 的覆盖率 lines 91.2%，branches 80.1%，functions 88.0%，statements 91.0%。packages/vod-sdk 的覆盖率 lines 86.4%，branches 74.2%，functions 82.0%，statements 86.1%。

集成测试已执行。packages/vod-cli/tests/integration/binary.integration.test.ts 已跑完。packages/vod-cli/tests/integration/vod-cli.integration.test.ts 未执行，原因是缺少 POLYV_VOD_USER_ID、POLYV_VOD_SECRET_KEY、POLYV_VOD_WRITE_TOKEN。packages/vod-sdk/tests/integration/real-api.test.ts 未执行，原因相同。packages/vod-sdk/tests/integration/callback.test.ts 未执行，原因是缺少 POLYV_VOD_APP_ID 和 POLYV_VOD_APP_SECRET。

## 2. 验收

验收通过。用 verify-polyv-vod-cli 驱动 account-config。证据在 .verify/polyv-vod-cli/runs/20261212T000000Z-ab12/commands.jsonl。verify-polyv-live-cli 的通过不计入点播验收。

## 3. 结论

### 1. 结论

没有阻断项。建议合并。建议合并仍然等人决定。

### 2. 爆炸范围

它做了什么。保存账号的输出多了一行提示。
安全事实。已用运行证明。pvod account list 的退出码是 0，stdout 里没有密钥。
已证实的风险。没有。
已排除的风险。搜过 packages/cli，没有引用 polyv-vod-api-sdk。
合并前最便宜的一次检查。再跑一次 pvod doctor。

### 3. 需要对方决定的事项

是否批准合并进 main。本技能不合并。
`;

test('a completion with coverage, partial integration, and vod evidence passes', () => {
  assert.deepEqual(checkCompletion(valid), []);
});

test('a one-line unit-test summary fails', () => {
  const errors = checkCompletion('单测通过，SDK 151，CLI 133');
  assert.ok(errors.length > 0);
});

test('a live pass without a vod run fails', () => {
  const text = valid.replace(
    '验收通过。用 verify-polyv-vod-cli 驱动 account-config。证据在 .verify/polyv-vod-cli/runs/20261212T000000Z-ab12/commands.jsonl。verify-polyv-live-cli 的通过不计入点播验收。',
    '验收通过。verify-polyv-live-cli 的 plv doctor 是五条 PASS。'
  );
  const errors = checkCompletion(text);
  assert.ok(errors.some((error) => error.includes('直播验收不能当成点播验收') || error.includes('证据')));
});

test('an unexecuted integration suite marked passed fails', () => {
  const text = valid.replace(
    '集成测试已执行。packages/vod-cli/tests/integration/binary.integration.test.ts 已跑完。',
    '集成测试未执行，原因是没跑。集成测试通过。'
  );
  const errors = checkCompletion(text);
  assert.ok(errors.some((error) => error.includes('不能写成集成测试通过')));
});

test('a skill-only note can name the packages without a coverage percentage', () => {
  const text = valid.replace(
    '单元测试通过。packages/vod-cli 的覆盖率 lines 91.2%，branches 80.1%，functions 88.0%，statements 91.0%。packages/vod-sdk 的覆盖率 lines 86.4%，branches 74.2%，functions 82.0%，statements 86.1%。',
    '单元测试未执行。packages/vod-cli 和 packages/vod-sdk 的产品覆盖率未重跑。原因是这次 diff 没有改这两包的运行时代码。'
  );
  assert.deepEqual(checkCompletion(text), []);
});

test('an unexecuted unit run must not invent a coverage percentage', () => {
  const text = valid.replace('单元测试通过。', '单元测试未执行。产品覆盖率未重跑。原因是没跑。');
  const errors = checkCompletion(text);
  assert.ok(errors.some((error) => error.includes('不能写覆盖率百分比')));
});

test('coverage without a percentage fails', () => {
  const text = valid.replace(/\d+(?:\.\d+)?%/g, '很高');
  const errors = checkCompletion(text);
  assert.ok(errors.some((error) => error.includes('百分比')));
});
