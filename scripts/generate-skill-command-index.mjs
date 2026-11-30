#!/usr/bin/env node
/**
 * Generates `skills/<name>/references/command-index.md` from the CLI's command tree.
 *
 * It walks the CLI's compiled Commander tree, so the index carries the very descriptions,
 * options and required flags the CLI runs with — nothing is parsed from help text. Re-run
 * it (and commit the result) whenever the CLI's commands or options change.
 *
 * Two formats:
 * - `detailed`: every command with its usage line and an option table. For a CLI with a
 *   handful of commands.
 * - `compact`: command paths with one-line descriptions, two levels deep. For a CLI with
 *   hundreds of commands, where an agent reads the whole file to route a request.
 *
 * Usage: node scripts/generate-skill-command-index.mjs [skill-name ...] [--check]
 *        (no argument: every skill in SKILLS)
 *        --check   write nothing; exit 1 if any index differs from what would be generated
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

/** Skills whose command index this script maintains. */
const SKILLS = {
  'polyv-vod-cli': { cliPackage: 'polyv-vod-cli', format: 'detailed' },
  'polyv-live-cli': { cliPackage: 'polyv-live-cli', format: 'compact' },
};

/** Options that every command has and that the skill explains once, in its global section. */
const GLOBAL_OPTION_FLAGS = new Set(['-h, --help', '--source <id>', '--verbose', '-v, --version']);

function packageDir(cliPackage) {
  for (const entry of readdirSync(resolve(repoRoot, 'packages'), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const manifest = resolve(repoRoot, 'packages', entry.name, 'package.json');
    if (existsSync(manifest) && JSON.parse(readFileSync(manifest, 'utf8')).name === cliPackage) return entry.name;
  }
  throw new Error(`No workspace package named ${cliPackage}`);
}

/**
 * Builds the Commander tree from a CLI that ships no `program.js`: it reads the
 * `registerX(program)` calls out of `dist/index.js` in order, then invokes those exports
 * from the compiled command modules on a fresh program. Root options declared in the entry
 * point are not part of the result; the compact format does not need them.
 */
function loadFromCommandModules(distDir, cliDir, cliPackage) {
  const entry = readFileSync(join(distDir, 'index.js'), 'utf8');
  const order = [];
  for (const match of entry.matchAll(/(register\w+)\s*\)\s*\(\s*program\s*\)/g)) {
    if (!order.includes(match[1])) order.push(match[1]);
  }
  if (order.length === 0) {
    throw new Error(`No register*(program) calls found in ${join(distDir, 'index.js')}; CLI build layout changed?`);
  }
  const registry = new Map();
  for (const file of readdirSync(join(distDir, 'commands')).filter((name) => name.endsWith('.js'))) {
    const mod = require(join(distDir, 'commands', file));
    for (const [name, fn] of Object.entries(mod)) {
      if (typeof fn === 'function') registry.set(name, fn);
    }
  }
  const missing = order.filter((name) => !registry.has(name));
  if (missing.length > 0) {
    throw new Error(`Register functions referenced by ${join(distDir, 'index.js')} but not exported by command modules: ${missing.join(', ')}`);
  }
  const { Command } = require(require.resolve('commander', { paths: [cliDir] }));
  const program = new Command(cliPackage);
  for (const name of order) registry.get(name)(program);
  return program;
}

/** Loads the CLI's Commander tree from its build, without running the process entry point. */
function loadProgram(cliPackage) {
  const dir = packageDir(cliPackage);
  const cliDir = resolve(repoRoot, 'packages', dir);
  const distDir = join(cliDir, 'dist');
  const version = JSON.parse(readFileSync(join(cliDir, 'package.json'), 'utf8')).version;
  const programModule = join(distDir, 'program.js');
  if (existsSync(programModule)) {
    const { buildProgram } = require(programModule);
    return { program: buildProgram(), version };
  }
  if (!existsSync(join(distDir, 'index.js'))) {
    throw new Error(`CLI build not found: ${distDir}. Run pnpm --filter ${cliPackage} build first.`);
  }
  return { program: loadFromCommandModules(distDir, cliDir, cliPackage), version };
}

const flagsOf = (option) => [option.short, option.long].filter(Boolean).join(', ');
// Commander's `Argument.name()` is a method while `required` and `variadic` are properties. On
// `Option`, `required` only means the option takes a value; "must be given" is `mandatory`.
const argOf = (argument) => {
  const name = argument.variadic ? `${argument.name()}...` : argument.name();
  return argument.required ? `<${name}>` : `[${name}]`;
};
const escapeCell = (text) => String(text).replace(/\|/g, '\\|').replace(/\n/g, ' ').trim();

/** `Usage: name group sub [options] [args]`, as Commander itself prints it. */
function usageOf(program, command) {
  const path = [];
  for (let current = command; current && current !== program; current = current.parent) path.unshift(current.name());
  const parts = [program.name(), ...path];
  if (command.options.some((option) => !GLOBAL_OPTION_FLAGS.has(flagsOf(option)))) parts.push('[options]');
  for (const argument of command.registeredArguments) parts.push(argOf(argument));
  return `Usage: ${parts.join(' ')}`;
}

function optionRows(command) {
  return command.options
    .filter((option) => !GLOBAL_OPTION_FLAGS.has(flagsOf(option)))
    .map((option) => {
      const required = option.mandatory ? ' **（必填）**' : '';
      const defaultValue = option.defaultValue !== undefined ? `（默认：\`${option.defaultValue}\`）` : '';
      return `| \`${flagsOf(option)}\` | ${escapeCell(option.description)}${required}${defaultValue} |`;
    });
}

function section(program, command) {
  const lines = [`${usageOf(program, command)}`, ''];
  const rows = optionRows(command);
  if (rows.length > 0) lines.push('| 选项 | 说明 |', '|---|---|', ...rows, '');
  else lines.push('_没有专属选项。_', '');
  return lines.join('\n');
}

const regenerate = (skillName) => `node scripts/generate-skill-command-index.mjs ${skillName}`;
const topLevel = (program) => program.commands.filter((command) => command.name() !== 'help');
const subsOf = (command) => command.commands.filter((sub) => sub.name() !== 'help');
const oneLine = (text) => String(text ?? '').replace(/\s+/g, ' ').trim();
// Some descriptions carry their examples after an "Examples:" word; the index keeps the sentence.
const summaryOf = (command) => oneLine(command.description()).split(/\s+Examples:/)[0].trim();
const byName = (a, b) => (a.name() < b.name() ? -1 : a.name() > b.name() ? 1 : 0);

/** Every command with its usage line and an option table. */
function renderDetailed(program, skillName, cliPackage, version) {
  const lines = [
    '# 命令索引',
    '',
    `由 \`${cliPackage}@${version}\` 的命令树生成，不要手工编辑。命令或参数变动后运行 \`${regenerate(skillName)}\` 重新生成。`,
    '',
    `本文档和其它 reference 中的 \`<CLI>\` 表示 \`npx --yes ${cliPackage}@latest\`。标 **（必填）** 的选项不给时命令不执行。`,
    '',
    '## 全局选项',
    '',
    '这些选项可以放在任何命令上。',
    '',
    '| 选项 | 说明 |',
    '|---|---|',
    ...program.options
      .filter((option) => option.long !== '--help' && option.long !== '--version')
      .map((option) => `| \`${flagsOf(option)}\` | ${escapeCell(option.description)} |`),
    ''
  ];

  let subcommandCount = 0;
  for (const group of topLevel(program)) {
    lines.push(`## ${group.name()}`, '', group.description(), '');
    const subs = subsOf(group);
    if (subs.length === 0) {
      lines.push(section(program, group), '');
      continue;
    }
    for (const sub of subs) {
      subcommandCount += 1;
      lines.push(`### ${group.name()} ${sub.name()}`, '', sub.description(), '', section(program, sub), '');
    }
  }

  const commandCount = topLevel(program).length;
  lines.push(`共 ${commandCount} 个一级命令、${subcommandCount} 个子命令。`, '', '<!-- generated by scripts/generate-skill-command-index.mjs -->', '');
  return { text: lines.join('\n'), commandCount, subcommandCount };
}

/** Command paths with one-line descriptions, two levels deep, in name order. */
function renderCompact(program, skillName, cliPackage, version) {
  const groups = topLevel(program).sort(byName);
  const lines = [
    '# 命令索引',
    '',
    `由 \`${cliPackage}@${version}\` 的命令树生成，不要手工编辑。命令变动后运行 \`${regenerate(skillName)}\` 重新生成。用于快速定位命令路径。执行前仍必须运行对应 \`--help\` 校验参数。`,
    '',
    `本文档和其它 reference 中的 \`<CLI>\` 表示 \`npx --yes ${cliPackage}@latest\`。`,
    '',
    '## 一级命令',
    '',
    `共 ${groups.length} 个一级命令，不含 Commander 内置 \`help\`。`,
    '',
    ...groups.map((group) => `- \`${group.name()}\`: ${summaryOf(group)}`),
    '',
    '## 直接子命令',
    ''
  ];

  let subcommandCount = 0;
  for (const group of groups) {
    const subs = subsOf(group).sort(byName);
    lines.push(`### ${group.name()}`, '', summaryOf(group), '');
    if (subs.length === 0) {
      lines.push(`无直接子命令；查看 \`<CLI> ${group.name()} --help\`。`, '');
      continue;
    }
    for (const sub of subs) {
      subcommandCount += 1;
      lines.push(`- \`${group.name()} ${sub.name()}\`: ${summaryOf(sub)}`);
    }
    lines.push('');
  }

  lines.push(
    `共 ${groups.length} 个一级命令、${subcommandCount} 个直接子命令。更深层的命令用 \`<CLI> <command> <subcommand> --help\` 查看。`,
    '',
    '<!-- generated by scripts/generate-skill-command-index.mjs -->',
    ''
  );
  return { text: lines.join('\n'), commandCount: groups.length, subcommandCount };
}

/** Writes the index, or with `checkOnly` compares it with what would be written. */
function run(skillName, checkOnly) {
  const skill = SKILLS[skillName];
  if (!skill) throw new Error(`Unknown skill "${skillName}"; known: ${Object.keys(SKILLS).join(', ')}`);
  const { program, version } = loadProgram(skill.cliPackage);
  const render = skill.format === 'compact' ? renderCompact : renderDetailed;
  const { text, commandCount, subcommandCount } = render(program, skillName, skill.cliPackage, version);

  const target = resolve(repoRoot, 'skills', skillName, 'references', 'command-index.md');
  const shown = target.replace(`${repoRoot}/`, '');
  if (checkOnly) {
    if (!existsSync(target)) {
      console.log(`[command-index] missing: ${shown} (run: ${regenerate(skillName)})`);
      return false;
    }
    if (readFileSync(target, 'utf8') !== text) {
      console.log(`[command-index] out of date: ${shown} (run: ${regenerate(skillName)})`);
      return false;
    }
    console.log(`[command-index] up to date: ${shown}`);
    return true;
  }

  writeFileSync(target, text);
  console.log(`[command-index] wrote ${shown} (${commandCount} commands, ${subcommandCount} subcommands, from ${skill.cliPackage} ${version})`);
  return true;
}

const checkOnly = process.argv.includes('--check');
const names = process.argv.slice(2).filter((arg) => arg !== '--check');
let allUpToDate = true;
for (const name of names.length > 0 ? names : Object.keys(SKILLS)) {
  allUpToDate = run(name, checkOnly) && allUpToDate;
}
if (checkOnly && !allUpToDate) {
  process.exit(1);
}
