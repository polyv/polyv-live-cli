#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HEADINGS = [
  '## 1. 测试',
  '## 2. 验收',
  '## 3. 结论',
  '### 1. 结论',
  '### 2. 爆炸范围',
  '### 3. 需要对方决定的事项'
];

function sliceBetween(text, start, end) {
  const from = text.indexOf(start);
  if (from < 0) return '';
  const body = from + start.length;
  const to = end ? text.indexOf(end, body) : -1;
  return text.slice(body, to < 0 ? text.length : to);
}

export function checkCompletion(text) {
  const errors = [];
  for (const heading of HEADINGS) {
    if (!text.includes(heading)) errors.push(`缺少标题 ${heading}`);
  }
  const tests = sliceBetween(text, '## 1. 测试', '## 2. 验收');
  const acceptance = sliceBetween(text, '## 2. 验收', '## 3. 结论');
  const verdict = sliceBetween(text, '## 3. 结论', '');

  if (!tests.includes('packages/vod-cli') || !tests.includes('packages/vod-sdk')) {
    errors.push('第 1 节要同时写 packages/vod-cli 和 packages/vod-sdk');
  }
  const productNotRun =
    tests.includes('单元测试未执行') && tests.includes('产品覆盖率未重跑') && tests.includes('原因');
  if (!productNotRun && (!tests.includes('覆盖率') || !/\d+(?:\.\d+)?%/.test(tests))) {
    errors.push('第 1 节要写覆盖率，并带百分比');
  }
  if (tests.includes('单元测试未执行') && /\d+(?:\.\d+)?%/.test(tests)) {
    errors.push('单元测试未执行，不能写覆盖率百分比');
  }
  if (!/单元测试通过|单元测试失败|单元测试未执行/.test(tests)) {
    errors.push('第 1 节要写单元测试通过、失败或未执行');
  }
  if (tests.includes('单元测试未执行') && tests.includes('单元测试通过')) {
    errors.push('单元测试未执行，不能写成通过');
  }
  if (tests.includes('单元测试未执行') && !tests.includes('原因')) {
    errors.push('单元测试未执行时要写原因');
  }
  if (!/集成测试已执行|集成测试未执行/.test(tests)) {
    errors.push('第 1 节要写集成测试已执行或未执行');
  }
  if (tests.includes('集成测试已执行') && !tests.includes('integration')) {
    errors.push('集成测试已执行时要写 integration 测试文件');
  }
  if (tests.includes('集成测试未执行') && !tests.includes('原因')) {
    errors.push('集成测试未执行时要写原因');
  }
  if (/集成测试未执行/.test(tests) && /集成测试通过/.test(tests)) {
    errors.push('集成测试未执行，不能写成集成测试通过');
  }

  if (!acceptance.includes('verify-polyv-vod-cli')) {
    errors.push('第 2 节要写 verify-polyv-vod-cli');
  }
  const vodEvidence = acceptance.includes('.verify/polyv-vod-cli/runs/');
  const notAccepted = acceptance.includes('未验收') && acceptance.includes('原因');
  if (!vodEvidence && !notAccepted) {
    errors.push('第 2 节要有 .verify/polyv-vod-cli/runs/ 的证据，或写明未验收和原因');
  }
  if (acceptance.includes('验收通过') && !vodEvidence) {
    errors.push('验收通过必须带上 .verify/polyv-vod-cli/runs/ 的证据');
  }
  if (acceptance.includes('verify-polyv-live-cli') && !/不计入|不能/.test(acceptance)) {
    errors.push('直播验收不能当成点播验收');
  }

  if (!verdict.includes('建议合并')) {
    errors.push('第 3 节要写建议合并或不建议合并');
  }
  if (!verdict.includes('安全事实') || !/未证明|已用运行证明/.test(verdict)) {
    errors.push('第 3 节的安全事实要写未证明或已用运行证明');
  }
  for (const phrase of ['它做了什么', '已证实的风险', '已排除的风险', '合并前最便宜的一次检查']) {
    if (!verdict.includes(phrase)) errors.push(`第 3 节缺少 ${phrase}`);
  }
  if (!verdict.includes('等人决定')) {
    errors.push('第 3 节要写建议合并仍然等人决定');
  }
  return errors;
}

function isMain() {
  const entry = process.argv[1];
  if (!entry) return false;
  return resolve(entry) === fileURLToPath(import.meta.url);
}

if (isMain()) {
  const file = process.argv[2];
  if (!file) {
    console.error('usage: node check-completion.mjs <completion.md>');
    process.exit(2);
  }
  const errors = checkCompletion(readFileSync(file, 'utf8'));
  if (errors.length === 0) {
    console.log('completion ok');
    process.exit(0);
  }
  for (const error of errors) console.error(error);
  process.exit(1);
}
