#!/usr/bin/env node

/**
 * 清理集成测试遗留的测试频道（名称含 "Test" 的频道）。
 *
 * `npm run cleanup:test-channels` 在 `test:integration` 结束后自动运行，也可以手动运行。
 *
 * 它只操作测试账号：凭证来自 packages/cli/.env.test，和集成测试的
 * tests/helpers/cli-runner.ts 用的是同一份；HOME 指向一个临时目录，所以读不到交互式使用的
 * 账号配置。找不到测试凭证时直接退出，不做任何事。
 *
 * 每条命令都带 --source，这是 CLI 对 API 命令的要求（见 src/utils/source-context.ts）。
 */

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const SOURCE = 'cleanup-script';
const PAGE_SIZE = 100;
const cliPath = path.join(__dirname, 'dist', 'index.js');
const envFile = path.join(__dirname, '.env.test');

/** 与 tests/helpers/integration-config.ts 相同的解析方式。 */
function loadTestEnv() {
  if (!fs.existsSync(envFile)) {
    return {};
  }
  const env = {};
  for (const raw of fs.readFileSync(envFile, 'utf8').split('\n')) {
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

/** 与 getCliTestEnv 相同的环境：测试凭证、丢弃会话账号、隔离的 HOME。 */
function buildEnv(testEnv, homeDir) {
  const env = { ...testEnv, ...process.env };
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

let env;

function runCli(args) {
  const result = spawnSync(process.execPath, [cliPath, '--source', SOURCE, ...args], {
    cwd: __dirname,
    encoding: 'utf8',
    env,
    timeout: 60000
  });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  return { exitCode: result.status === null ? 1 : result.status, output };
}

/** CLI 可能在 JSON 前后输出其它文字，取最外层的 JSON 部分。 */
function extractJson(text) {
  const starts = [text.indexOf('{'), text.indexOf('[')].filter((index) => index !== -1);
  const start = Math.min(...starts);
  const end = Math.max(text.lastIndexOf('}'), text.lastIndexOf(']'));
  if (!Number.isFinite(start) || end < start) {
    throw new Error(`输出里没有找到 JSON:\n${text.trim()}`);
  }
  return JSON.parse(text.slice(start, end + 1));
}

/** 翻完所有页；CLI 的每页上限是 100。 */
function listAllChannels() {
  const channels = [];
  for (let page = 1; ; page += 1) {
    const listed = runCli(['channel', 'list', '--output', 'json', '--limit', String(PAGE_SIZE), '--page', String(page)]);
    if (listed.exitCode !== 0) {
      throw new Error(`channel list 第 ${page} 页失败 (exit ${listed.exitCode}):\n${listed.output.trim()}`);
    }
    // 没有匹配结果时 CLI 输出提示文字而不是 JSON。
    if (!/[{[]/.test(listed.output)) {
      break;
    }
    const data = extractJson(listed.output);
    if (!Array.isArray(data.channels)) {
      throw new Error(`无法获取频道列表:\n${listed.output.trim()}`);
    }
    channels.push(...data.channels);
    const total = Number(data.pagination && data.pagination.total);
    if (data.channels.length === 0 || (Number.isFinite(total) && channels.length >= total)) {
      break;
    }
    if (page >= 100) {
      break;
    }
  }
  return channels;
}

function deleteOne(channelId) {
  return runCli(['channel', 'delete', '--channelId', channelId, '--force', '--output', 'json']);
}

function cleanupTestChannels() {
  const testEnv = loadTestEnv();
  if (!testEnv.POLYV_APP_ID || !testEnv.POLYV_APP_SECRET) {
    console.log(`⚠️  ${envFile} 里没有 POLYV_APP_ID / POLYV_APP_SECRET，不清理任何频道。`);
    return 0;
  }
  if (!fs.existsSync(cliPath)) {
    console.log(`❌ 找不到 CLI: ${cliPath}。先运行 npm run build。`);
    return 1;
  }
  const homeDir = fs.mkdtempSync(path.join(os.tmpdir(), 'polyv-cleanup-home-'));
  env = buildEnv(testEnv, homeDir);

  try {
    console.log('🔍 正在查找测试频道...');
    const channels = listAllChannels();
    const testChannels = channels.filter((channel) => channel.name && channel.name.includes('Test'));
    if (testChannels.length === 0) {
      console.log(`✅ 没有发现测试频道需要清理（共检查 ${channels.length} 个频道）`);
      return 0;
    }

    console.log(`🎯 发现 ${testChannels.length} 个测试频道:`);
    for (const channel of testChannels) {
      console.log(`  - ${channel.channelId}: ${channel.name}`);
    }

    console.log(`\n🧹 开始清理 ${testChannels.length} 个频道...`);
    const channelIds = testChannels.map((channel) => String(channel.channelId));
    const batch = runCli(['channel', 'batch-delete', '--channelIds', ...channelIds, '--force', '--output', 'json']);
    if (batch.exitCode === 0) {
      console.log(`✅ 批量清理成功: ${channelIds.length} 个频道`);
      return 0;
    }

    console.log('⚠️  批量清理失败，尝试逐个清理...');
    console.log(batch.output.trim());
    const failed = [];
    for (const channelId of channelIds) {
      const result = deleteOne(channelId);
      if (result.exitCode === 0) {
        console.log(`✅ 成功清理频道: ${channelId}`);
      } else {
        console.log(`❌ 清理失败频道: ${channelId} (exit ${result.exitCode})`);
        failed.push(channelId);
      }
    }

    console.log(`\n📊 清理总结: 成功 ${channelIds.length - failed.length} 个，失败 ${failed.length} 个`);
    if (failed.length > 0) {
      console.log(`\n❌ 以下频道清理失败，可能需要手动处理:`);
      for (const channelId of failed) {
        console.log(`  - ${channelId}`);
      }
      return 1;
    }
    return 0;
  } catch (error) {
    console.error('❌ 清理过程出错:', error.message);
    return 1;
  } finally {
    fs.rmSync(homeDir, { recursive: true, force: true });
  }
}

if (require.main === module) {
  process.exitCode = cleanupTestChannels();
}

module.exports = { cleanupTestChannels };
