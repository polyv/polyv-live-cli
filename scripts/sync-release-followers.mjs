#!/usr/bin/env node
/**
 * Bring the files that embed a CLI's version back in step after release.sh
 * bumps it, so that the release commit is consistent on its own and the CI
 * step "Check skill command indexes are up to date" stays green.
 *
 *   node scripts/sync-release-followers.mjs <cli|vod> <version>
 *
 * What follows the version:
 *   - skills/<skill>/references/command-index.md, whose header names the CLI version;
 *   - skills/polyv-live-cli/SKILL.md, whose frontmatter version is the CLI version
 *     (the VOD skill keeps its own version, so only its index follows);
 *   - the packaged copies of both under experts/ and connectors/.
 *
 * Exits non-zero when a check fails; release.sh then leaves nothing committed.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const [packageKey, version] = process.argv.slice(2);

/** Per CLI: the package to build, the skill whose index names its version, whether the skill's frontmatter tracks the CLI version, and its hand-written connector fork (which the sync script never writes). */
const FOLLOWERS = {
  cli: { filter: 'polyv-live-cli', skill: 'skills/polyv-live-cli', frontmatter: true, fork: 'connectors/polyv-live/skills/polyv-live' },
  vod: { filter: 'polyv-vod-cli', skill: 'skills/polyv-vod-cli', frontmatter: false, fork: null },
};

const CHECKS = ['skill:check', 'skill:command-index:check', 'skill:sync:check', 'expert:check'];

if (!packageKey || !FOLLOWERS[packageKey] || !/^\d+\.\d+\.\d+$/.test(version ?? '')) {
  console.error('usage: node scripts/sync-release-followers.mjs <cli|vod> <version>');
  process.exit(2);
}

const follower = FOLLOWERS[packageKey];
const at = (...parts) => join(repoRoot, ...parts);

function run(command, args) {
  const result = spawnSync(command, args, { cwd: repoRoot, stdio: 'inherit' });
  if (result.error) {
    throw result.error;
  }
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status}`);
  }
}

/** Tracked files that a build may rewrite: each SDK's prebuild regenerates them from the API docs. */
const GENERATED_TYPES = ['packages/sdk/src/types/generated', 'packages/vod-sdk/src/types/generated'];

/** Restores tracked files under the generated type folders. A release commit must not carry what a build regenerated. */
function restoreGeneratedTypes() {
  const changed = spawnSync('git', ['diff', '--name-only', '--', ...GENERATED_TYPES], { cwd: repoRoot, encoding: 'utf8' });
  if (changed.error) {
    throw changed.error;
  }
  const files = (changed.stdout ?? '').split('\n').filter(Boolean);
  if (files.length > 0) {
    run('git', ['checkout', '--', ...files]);
  }
}

/** Sets `version:` in the frontmatter of a SKILL.md. A file without such a line is left alone. */
function setFrontmatterVersion(file, next) {
  const text = readFileSync(file, 'utf8');
  const end = text.indexOf('\n---', 3);
  if (!text.startsWith('---') || end === -1) {
    return;
  }
  const frontmatter = text.slice(0, end);
  if (!/^version: .*$/m.test(frontmatter)) {
    return;
  }
  writeFileSync(file, frontmatter.replace(/^version: .*$/m, `version: ${next}`) + text.slice(end));
}

try {
  // The index generator reads the built command trees, and the skill checks parse the help
  // of both CLIs, so both are built, each with its workspace dependencies (a CLI only
  // compiles against a built SDK, and a fresh checkout has none of them). pre and post
  // scripts stay off: an SDK's prebuild regenerates tracked type files, which must not
  // reach the release commit.
  const selectors = Object.values(FOLLOWERS).flatMap((entry) => `${entry.filter}...`);
  run('pnpm', ['--config.enable-pre-post-scripts=false', ...selectors.flatMap((selector) => ['--filter', selector]), 'build']);
  restoreGeneratedTypes();
  run('node', ['scripts/generate-skill-command-index.mjs']);

  if (follower.frontmatter) {
    setFrontmatterVersion(at(follower.skill, 'SKILL.md'), version);
  }
  // Copies the expert package and the synced connectors.
  run('node', ['scripts/sync-packaged-skills.mjs']);

  if (follower.fork) {
    if (follower.frontmatter) {
      setFrontmatterVersion(at(follower.fork, 'SKILL.md'), version);
    }
    copyFileSync(
      at(follower.skill, 'references', 'command-index.md'),
      at(follower.fork, 'references', 'command-index.md')
    );
  }

  for (const check of CHECKS) {
    run('pnpm', ['-s', check]);
  }
  console.log(`✅ The skill files follow ${follower.filter} ${version}`);
} catch (error) {
  console.error(`❌ ${error instanceof Error ? error.message : error}`);
  process.exit(1);
}
