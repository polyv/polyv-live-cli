---
name: verify-polyv-vod-cli
description: "Drive the built polyv-vod-cli against an isolated POLYV_VOD_HOME and, when test credentials exist, against the PolyV VOD API. Use it to prove a change in packages/vod-cli or packages/vod-sdk. A pass from verify-polyv-live-cli does not accept a VOD change."
---

# Verify polyv-vod-cli

`polyv-vod-cli` (`packages/vod-cli`, entry `packages/vod-cli/dist/index.js`) is a short-lived CLI. It loads `polyv-vod-api-sdk` from the workspace build in `packages/vod-sdk`. A command starts, talks to local account files or to the PolyV VOD API, prints, and exits. There is no server to keep alive.

This skill is the acceptance path for `packages/vod-cli` and `packages/vod-sdk`. `.cursor/skills/verify-polyv-live-cli/SKILL.md` accepts `packages/cli` and `packages/sdk` only. A `plv doctor` or `plv default-pass` pass does not accept a VOD change.

Paths below are relative to the repo root. In a fresh shell define the harness first.

```sh
pvod() { .cursor/skills/verify-polyv-vod-cli/scripts/pvod.mjs "$@"; }
```

## Launch

Build once per source change, then start a run.

1. From the repo root, install dependencies when `node_modules` is missing.

   ```sh
   pnpm install --frozen-lockfile
   ```

   Node 18 or later. pnpm 9 is the `packageManager` in the root `package.json`.

2. Build the SDK, then the CLI.

   ```sh
   pnpm --filter polyv-vod-api-sdk build
   pnpm --filter polyv-vod-cli build
   ```

   The SDK `prebuild` runs `packages/vod-sdk/scripts/generate-types.ts`. When the API docs directory is missing, that script exits 0 and does not rewrite `packages/vod-sdk/src/types/generated`. When the docs directory exists, it clears and rewrites that directory. Run `git status --short packages/vod-sdk/src/types/generated` after the build. Restore paths that were clean before the build.

3. Start a run and check it.

   ```sh
   pvod start --label <what-you-are-verifying>
   pvod doctor
   ```

   Ready for an offline feature means four `PASS` lines: `cli-entry`, `version`, `sdk-dist`, `scratch-home`. `version` matches `packages/vod-cli/package.json`. `sdk-dist` is a file under `packages/vod-sdk`. A `FAIL` on those four lines means stop.

   The credentials line may say `ABSENT`. Offline features in the map can still run. An API feature stops on `ABSENT` and reports the missing names. Do not call that feature passed.

   `PASS credentials` means the three keys were found in the environment or in `packages/vod-cli/.env.test` or `packages/vod-sdk/.env.test`. Continue when that line is `PASS`, including when the keys came from the environment and `.env.test` is absent. The scratch home is still empty. Run `pvod load-account` before the API command. That command writes the default account `verify` and prints the saved-account line only.

## Doctor

`pvod doctor` is read-only apart from creating the run's empty scratch directory.

1. **CLI entry.** `packages/vod-cli/dist/index.js` exists, unless `POLYV_VERIFY_VOD_CLI_ENTRY` points somewhere else.
2. **version.** `dist/index.js --version` prints the version in `packages/vod-cli/package.json`.
3. **sdk-dist.** `require.resolve('polyv-vod-api-sdk')` from `packages/vod-cli` lands on a file inside `packages/vod-sdk`, and that file exists.
4. **scratch-home.** The run home is `.verify/polyv-vod-cli/runs/<run id>/home`, and it is not `~/.polyv-vod`.
5. **credentials.** Non-empty `POLYV_VOD_USER_ID`, `POLYV_VOD_SECRET_KEY`, and `POLYV_VOD_WRITE_TOKEN`, from the environment or from `packages/vod-cli/.env.test` or `packages/vod-sdk/.env.test`. The example placeholders in `packages/vod-sdk/.env.example` count as absent. The line names the keys and the source. It prints no values. Copy the values into the scratch home with `pvod load-account`.
6. **api-credentials.** `POLYV_VOD_APP_ID` and `POLYV_VOD_APP_SECRET`, same lookup. `callback get` and `callback set` need them. Their absence is not a doctor failure.

Run doctor first whenever a command looks wrong. Exit code 1 means one of the first four checks failed.

## Drive

Recipes live in `features/`. The shape is `pvod <cli arguments>`.

`pvod` does not add `--source`. API commands in the recipes include `--source verify-polyv-vod-cli`. `account`, `use`, `auth`, and `callback verify` do not take `--source`.

On every CLI call `pvod`:

- runs `node packages/vod-cli/dist/index.js`
- sets `POLYV_VOD_HOME` and `HOME` to the run scratch directory
- drops every incoming `POLYV_*` variable, so a developer account and a repo `.env` are not used
- uses that scratch directory as the working directory, so `dotenv` does not load a `.env` from the repo
- appends one record to `commands.jsonl` and exits with the CLI's exit code
- replaces `--user-id`, `--secret-key`, `--write-token`, `--read-token`, `--app-id`, and `--app-secret` values with `<redacted>` in the record and in the text it prints

`pvod load-account` reads the same sources as the credentials check and runs `account add verify --default --replace` in the scratch home. The child process receives an environment without `POLYV_*` variables. Later commands in that run use the default account `verify`. Stdout contains `Account "verify" saved and set as default`. Run it again and it replaces that account. When a required key is missing, or is still a placeholder from `.env.example`, it prints `ABSENT` and the missing names, does not write an account, and exits 1. `POLYV_VOD_APP_ID` and `POLYV_VOD_APP_SECRET` are saved only when both are set.

Skip `load-account` for `account-config` and `cli-conventions`. Those features need an empty scratch home. Injected `POLYV_VOD_*` variables leave that home empty until `load-account` runs.

With a change named, drive the feature whose file covers that behavior, plus any other mapped feature whose recipe exercises the code you touched. Name those features in the report. When the change is outside every feature file, say so. The mapped set is then only a regression check.

`callback`, `stats`, and `play token` have no feature file yet. A change there is outside the map.

## Evidence

Each run owns `.verify/polyv-vod-cli/runs/<run id>/`, which git ignores.

- `commands.jsonl`. One JSON record per attempt. Fields are `at`, `runId`, `argv`, `exitCode`, `signal`, `error`, `durationMs`, `stdout`, `stderr`.
- `doctor.txt`. The doctor lines.
- `label.txt`. The `--label` given to `start`.
- `cleanup.json`. Written by cleanup. It records that the scratch home was removed and names the evidence files kept.
- `home/`. The scratch `POLYV_VOD_HOME`. Cleanup deletes this directory.

Proof standards:

- Quote `argv`, `exitCode`, and the relevant output from `commands.jsonl`.
- Assert on output content, not only on the exit code.
- A write is proven by a later read. `account add` printing `saved` is not enough. `account list -o json` must show the saved account, and `accounts.json` must store the secret as `enc:v1:` rather than the plaintext you passed.
- Exercise the built CLI. A direct call to `polyv-vod-api-sdk` does not prove the CLI. The SDK is in scope because doctor checks the workspace build, and the API features reach the platform through that build.
- Name the feature and the entry point with every artifact.
- An `ABSENT` credentials line, a skipped Jest file, or a missing run directory is not a pass.

`.cursor/skills/review-polyv-vod-cli/SKILL.md` quotes these files in the completion note the user reads. Leaving the numbers only in this directory is not that note.

## Cleanup

```sh
pvod cleanup
```

Cleanup deletes the run's scratch `home/` and clears the current-run pointer when it points at this run. It writes `cleanup.json`. It does not delete `commands.jsonl`, `doctor.txt`, or `label.txt`. Running it twice is safe.

Cleanup does not delete videos, categories, or callback settings on the platform. The upload recipe deletes the video it created before cleanup. If that step did not run, the video is still on the account. Say so. Do not describe it as cleaned up.

Do not remove `~/.polyv-vod`. Do not kill a process by name.

When an SDK build changed `packages/vod-sdk/src/types/generated/`, restore only paths that were clean before the build.

## Helpers

`scripts/pvod.mjs` is a Node script with no dependencies. Run it by path from the repo root.

| Command | Does |
| --- | --- |
| `pvod start [--label <text>]` | Begins a run and makes it current. Prints the run id and the evidence directory. |
| `pvod status` | Prints the current run, its evidence directory, and whether scratch `home/` still exists. |
| `pvod doctor` | Runs the checks above. |
| `pvod load-account` | Saves the test account into this run's scratch home when the three required keys are set. Prints no values. |
| `pvod <cli arguments>` | Runs the CLI. Example: `pvod account list -o json`. |
| `pvod run <cli arguments>` | The same, when the first word is a `pvod` command name. |
| `pvod cleanup` | Removes the scratch home and keeps the evidence. |
| `pvod --run <id> <command>` | Acts on that run instead of the current one. |
| `pvod help` | Lists these commands. |

Any command other than `start` and `help` starts a run when none is current.

Environment: `POLYV_VERIFY_REPO_ROOT`, `POLYV_VERIFY_VOD_CLI_ENTRY` (default `packages/vod-cli/dist/index.js`), `POLYV_VERIFY_TIMEOUT_MS` (default `60000`). An upload with `--wait` needs a higher timeout. Set `POLYV_VERIFY_TIMEOUT_MS=600000` for that command.

## Isolation

Each run has its own scratch home under `.verify/polyv-vod-cli/runs/<run id>/home`. Runs do not share saved accounts. API features share one PolyV test account. Do not drive two upload recipes at once. Address an older run with `pvod --run <id>`.

The harness never reads or writes `~/.polyv-vod`. `load-account` is the only command that copies the test keys into the scratch home. Every CLI command still drops incoming `POLYV_*` variables.

## What a run here does not cover

- `packages/cli`, `packages/sdk`, and `.cursor/skills/verify-polyv-live-cli/SKILL.md`.
- Unit-test counts and coverage percentages. `.cursor/skills/review-polyv-vod-cli/SKILL.md` records those.
- `callback`, `stats`, and `play token`, until a feature file exists.
- The published npm package, unless `POLYV_VERIFY_VOD_CLI_ENTRY` points at that install.
- Platform objects the recipe did not delete.

## Maintenance

Keep the map honest as the CLI changes with `/maintain-verification-skill`.
