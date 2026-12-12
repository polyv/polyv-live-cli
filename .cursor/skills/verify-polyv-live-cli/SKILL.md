---
name: verify-polyv-live-cli
description: "Drive the real polyv-live-cli CLI against the PolyV test account and prove that a change works on the user's path: run the built CLI through the plv harness (test credentials, scratch HOME, evidence log), create a channel, read it back, rename it, delete it, manage local account config, then clean up. Use it to verify a change in this repo to packages/cli, packages/sdk or the CLI build, or whenever a proof has to show real commands, exit codes and API responses instead of reasoning about code."
---
# Verify polyv-live-cli

`polyv-live-cli` (`packages/cli`, version 1.6.0 at the time of writing, entry `packages/cli/dist/index.js`) is a short-lived CLI. Every command starts, calls the PolyV live API or the local config, prints, and exits. There is no server to keep alive, and the user's path is a terminal command, so driving the app means running the built CLI.

This skill runs it the way the repo's integration tests do (`packages/cli/tests/helpers/cli-runner.ts`): credentials from `packages/cli/.env.test`, a scratch `HOME` so no profile under the real `~/.polyv` is read, and the caller declared on every API command. Two differences from that helper matter: `plv` passes `--source`, which the CLI requires and the helper omits, and it records evidence.

The test account may be read and written freely. Never run `user sms-send`: it sends real SMS to a phone number.

Everything goes through `plv` (see Helpers). Paths below are relative to the repo root. In a fresh shell define it first, because shell functions do not carry over between shell calls:

```sh
plv() { .cursor/skills/verify-polyv-live-cli/scripts/plv.mjs "$@"; }
```

## Launch

There is no process to launch. Build once per source change, then start a run.

1. Build the CLI:

   ```sh
   pnpm --filter polyv-live-cli build
   ```

   It compiles `packages/cli/src` into `packages/cli/dist` and writes nothing else that git tracks. Node 18 or later and pnpm 9 (`packageManager` in the root `package.json`).

2. Build the SDK only when `packages/sdk/dist` is missing or you changed something under `packages/sdk/src` outside `src/types/generated`:

   ```sh
   pnpm --filter polyv-live-api-sdk build
   ```

   Its `prebuild` regenerates `packages/sdk/src/types/generated/` from the API docs and can leave a large tracked diff. Run `git status --short packages/sdk/src/types/generated` before and after. A change that appears is this run's scratch state (see Cleanup).

3. Start a run and check that it is ready:

   ```sh
   plv start --label <what-you-are-verifying>
   plv doctor
   ```

   Ready means five `PASS` lines. A `FAIL` line names what to fix. Do not drive past it.

## Doctor

`plv doctor` runs read-only checks in this order and stops at the first one that makes the rest meaningless:

1. **CLI entry.** `packages/cli/dist/index.js` exists.
2. **version.** `dist/index.js --version` prints the version in `packages/cli/package.json`.
3. **test credentials.** `packages/cli/.env.test` defines `POLYV_APP_ID` and `POLYV_APP_SECRET`, each at least 8 characters.
4. **auth source.** `--verbose channel list --limit 1 --output json` exits 0 and prints `🔐 Authentication Source: 环境变量`. Any other source means a session account or a profile won over the test credentials.
5. **API reachable.** The same call parses. The line reports how many channels are on the first page and how many of them are named `*Test*`, which are leftovers from earlier runs on the account.

Run it first whenever anything looks off. Every check it runs is recorded like any other command.

## Drive

The recipes are in `features/`. The shape is `plv <cli arguments>`.

**With nothing named** (a bare `/verify-polyv-live-cli`), run the whole mapped set with one command:

```sh
plv start --label full-pass
plv default-pass
```

`default-pass` runs `doctor`, then every step of the feature files the index marks as driven, in index order, judges each step against the result its recipe names, runs `cleanup`, and writes `verdicts.json` into the run directory. Each step is `PASS`, `FAIL` with what went wrong, or `SKIPPED` with the precondition it lacked. The exit code is 1 when any step failed. It stops at the first failed doctor check or failed create, so a broken base leaves nothing behind. As of 2026-11-30 it covers `channel-lifecycle`, `account-config`, `cli-conventions`, `channel-labels`, `watch-condition`, `channel-booking`, `session-statistics`, `channel-create-init`, `chat-badwords`, the refusal steps of `ai-video-download` (its saving step is skipped while the test account has no task in status 20), `skill-command-index`, two cross-cutting checks, and `cleanup`; since 2026-12-01 also `channel-create-options`, whose small-class step is skipped unless `POLYV_VERIFY_SMALL_CLASS=1` is set, because creating a small-class channel is on the paid path, and `chat-day-range`, which proves the local "today" of `chat list` only before 08:00 in UTC+8 and is a regression check otherwise. Against the published CLI 1.7.0 the seven steps of `session-statistics`, `channel-create-init` and the two newest `watch-condition` steps fail and the other 61 pass. That is the boundary of that release.

The report is one block per feature: the evidence directory, the quoted records of the failed or skipped steps, and the counts from `verdicts.json`. `channel-viewers` gets one line: blocked, with its unmet precondition. It counts as neither verified nor failed.

To drive one feature by hand, follow its file step by step. That is the way to cover a step `default-pass` skipped.

**With a change named**, drive the feature whose file covers the changed behavior, and any other feature whose recipe exercises the code you touched. Name the features in the report. When the change is outside every feature file, say so. The mapped set is then only a regression check, not a proof of that change.

On every call `plv`:

- runs `node packages/cli/dist/index.js` with `packages/cli` as the working directory, the same as the integration tests;
- loads `packages/cli/.env.test`, maps `POLYV_TEST_*` onto `POLYV_*` when the plain names are unset, and drops `POLYV_SESSION_ACCOUNT`, `POLYV_CLI_SESSION_ACCOUNT` and `POLYV_CONFIG_PATH`;
- sets `HOME` to the run's scratch directory, `.verify/polyv-live-cli/runs/<run id>/home`;
- adds `--source verify-polyv-live-cli` unless the command is `auth`, `account`, `use` or `config`, or already carries `--source`;
- appends one record per attempt to the evidence log and exits with the CLI's exit code.

Rules:

- Create scratch channels only with `plv create-channel`. It names them `CLI Verify Test <label> <run id>` and records the ID, which is what cleanup works from.
- Create scratch labels only with `plv create-label`. Labels are account-wide, and it records each one for cleanup.
- Drive only channels and labels the run created.
- A copy made with `channel copy` is not recorded. Keep the run ID in the name of every copy, because the sweep finds copies by it.
- Never pass `--account`, `--appId`, `--appSecret` or `--userId`. Each one outranks the test credentials.
- Prove a write with a following read. The write's own echo is not proof: `channel update --output json` prints a status text.
- Only `channel list`, `channel get`, `channel viewer list`, `channel viewer group list`, `channel viewer group-setting get`, `account list` and `account current` are retried (up to 3 attempts on timeouts and 5xx). No write is retried. When a write fails ambiguously, look for its effect first (`plv channel list --keyword <run id> --limit 100 --output json`), then decide whether to run it again.
- One command may take 60 seconds (`POLYV_VERIFY_TIMEOUT_MS`).

## Evidence

Each run owns `.verify/polyv-live-cli/runs/<run id>/`, which git ignores:

- `commands.jsonl`. One JSON record per attempt: `at`, `runId`, `attempt`, `argv`, `exitCode`, `signal`, `error`, `durationMs`, `stdout`, `stderr`. The app ID and the secret are replaced with `<redacted>`. The PolyV user ID is kept, because the CLI prints it in channel details and it is not a credential.
- `created-channels.json`. The scratch channels the run created.
- `created-labels.json`. The scratch labels the run created.
- `cleanup.json`. What cleanup deleted, found already gone, swept or failed.
- `verdicts.json`. Written by `plv default-pass`: one `PASS`, `FAIL` or `SKIPPED` per step with what went wrong.
- `label.txt`. The `--label` given to `start`.

Read the last record with `tail -n 1 .verify/polyv-live-cli/runs/<run id>/commands.jsonl | jq -r .stdout`.

Proof standards:

- Quote records from `commands.jsonl` (`argv`, `exitCode` and the relevant output), not a summary of what you ran.
- Assert on output content, not only on the exit code. Exit codes are reliable here (a missing channel is exit 1 with `Error: 找不到频道` on stderr), but `--output json` does not guarantee JSON: `channel update` prints text and `channel list` prints `ℹ️  No channels found` for an empty page.
- A mutation is proven by a read that shows the stored value, and a delete by a read that cannot find it.
- Compare channel IDs as strings. `create` and `list` print `"channelId": "8932525"`, `get` prints `"channelId": 8932525`.
- Exercise the user path only: the built CLI against the real API. An SDK call in place of a CLI command is not proof of the CLI.
- Name the feature and entry point with every artifact, for example `channel-lifecycle / delete`.

## Cleanup

```sh
plv cleanup
```

1. For each channel in `created-channels.json` it runs `channel get`. When the API answers `Error: 找不到频道` the channel counts as already gone. Otherwise it runs `channel delete --force`.
2. For each label in `created-labels.json` it runs `viewer label delete --force`.
3. It sweeps: `channel list --keyword <run id> --limit 100 --output json`, and deletes any channel whose name contains the run id and that was not in the manifest. That catches a create whose response was lost, and a copy.
4. It removes the run's scratch `HOME` and its `downloads` directory.
5. It writes `cleanup.json`, prints the summary and clears the current-run pointer. The exit code is 1 when `failed` lists anything.

Cleanup never touches the evidence, and running it twice is safe. Run it after a failed attempt too, so scratch channels do not pile up on the account.

When an SDK build changed `packages/sdk/src/types/generated/`, restore only the paths that were clean before the build (`git checkout -- <path>`). A diff that was already there belongs to someone's work.

Do not use `pnpm --filter polyv-live-cli cleanup:test-channels` as cleanup. It deletes every channel on the test account whose name contains `Test`, whether or not this run created it, so it can remove a channel you kept for another purpose. On the branch that fixed the harness it also takes the test credentials from `.env.test` with an isolated `HOME`; on CLI 1.7.0 and earlier it ran with the real `HOME` and the current shell environment, and since it carried no `--source` it listed nothing and deleted nothing.

## Helpers

`scripts/plv.mjs` is a Node script with no dependencies. Run it by path from the repo root.

| Command | Does |
| --- | --- |
| `plv start [--label <text>]` | Begins a run and makes it the current one. Prints the run ID and the evidence directory. |
| `plv status` | Prints the current run, its evidence directory, how many scratch channels and labels it created and whether its scratch `HOME` still exists. |
| `plv doctor` | Runs the checks above. |
| `plv default-pass` | Runs the doctor checks, drives every mapped feature in index order, judges each step, cleans up and writes `verdicts.json`. Exit 1 when a step failed. |
| `plv <cli arguments>` | Runs the CLI, for example `plv channel get --channelId 8932525 --output json`. |
| `plv run <cli arguments>` | The same, for a command whose first word is also a `plv` command name. |
| `plv raw <cli arguments>` | The same in the isolated environment, but without adding `--source`. For proving what the CLI does without a caller declaration. |
| `plv create-channel [--label <text>] [--scene <scene>] [--template <template>] [-- <channel create options>]` | Creates a scratch channel (`topclass` and `ppt` by default), records it and prints `{"channelId": "...", "name": "..."}`. Options after `--` go to `channel create` as they are, for a setting that only takes effect at creation. `--name`, `--scene`, `--template` and `--output` are refused there: plv sets them, and the name carries the run ID that cleanup searches for. `--scene smallclass` is refused on its own, it is a paid path. |
| `plv create-label [--name <text>]` | Creates a scratch account label (a short random name by default, 8 characters at most), records it and prints `{"labelId": "...", "name": "..."}`. |
| `plv cleanup` | Deletes the run's channels and labels, removes its scratch `HOME` and `downloads`, keeps the evidence. |
| `plv --run <id> <command>` | Acts on that run instead of the current one. |
| `plv --help` | Lists the commands. |

Any command that needs a run starts one when none is current.

Environment: `POLYV_VERIFY_SOURCE` (default `verify-polyv-live-cli`, the value sent as `--source` and reported in the CLI's User-Agent), `POLYV_VERIFY_TIMEOUT_MS` (default `60000`), `POLYV_VERIFY_SMALL_CLASS` (set to `1` to let the default pass create a small-class channel; it is on the paid path, so the step is skipped otherwise), `POLYV_VERIFY_EXPECT_VERSION` (the version the doctor expects the CLI to print; default the version in `packages/cli/package.json`. Set it only for a control run against an older package on purpose), `POLYV_VERIFY_EVIDENCE_DIR`, `POLYV_VERIFY_REPO_ROOT`, `POLYV_VERIFY_CLI_ENTRY` (default `packages/cli/dist/index.js`; see Verifying a release). `NODE_OPTIONS` passes through to the CLI.

## Verifying a release

A default run drives the local build. To verify what users install, put the published package in an empty directory and point the run at it:

```sh
npm install --prefix /tmp/plv-published polyv-live-cli@<version>
POLYV_VERIFY_CLI_ENTRY=/tmp/plv-published/node_modules/polyv-live-cli/dist/index.js plv start --label release-<version>
```

Then run the default pass. The SDK is the one npm resolved for that package, so this is the first run that proves the CLI and the SDK version it was published with work together. Label the run with the version. The scratch `HOME`, the credentials and the evidence stay the same as in any run.

```sh
POLYV_VERIFY_CLI_ENTRY=/tmp/plv-published/node_modules/polyv-live-cli/dist/index.js plv default-pass
```

The doctor's version check compares what the package prints with the version in `packages/cli/package.json`, so pull `main` first: the release commit on `main` carries the published version.

## Isolation

Each run has its own scratch `HOME` and its own run ID in every channel name, so runs do not share local state. They do share the test account. For concurrent runs, start each one with `plv start` and address each command with `plv --run <id>`, because the current-run pointer moves to the newest run.

## What a run here does not cover

- Features that need a logged-in session. `channel viewer *` answers `Error: 未登录` under app ID and secret signing, and the CLI has no command that creates such a session.
- The published package, unless `POLYV_VERIFY_CLI_ENTRY` points the run at a copy installed from npm. A default run drives `packages/cli/dist`.
- The interactive profiles under the real `~/.polyv`. They are never read or written.
- `packages/vod-cli` and `packages/vod-sdk`. Verify those with `.cursor/skills/verify-polyv-vod-cli/SKILL.md`. A pass from this skill does not accept a VOD change.
- Every live command that has no feature file.

## Maintenance

Keep the map honest as the CLI changes with `/maintain-verification-skill`.
