# polyv-live-cli verification map

This directory is the maintained source for verifying the user-facing behavior of `polyv-live-cli`. Read the index before driving the CLI, then use the matching feature file as the recipe.

## Baseline preconditions

- The repo root is the directory that holds `packages/cli`. Build with `pnpm --filter polyv-live-cli build`.
- `packages/cli/.env.test` holds the test account's `POLYV_APP_ID` and `POLYV_APP_SECRET`.
- `plv` is `.cursor/skills/verify-polyv-live-cli/scripts/plv.mjs`, run from the repo root. Define it in each new shell: `plv() { .cursor/skills/verify-polyv-live-cli/scripts/plv.mjs "$@"; }`.
- Start each run with `plv start --label <text>` and require five `PASS` lines from `plv doctor` before driving anything.
- Every API command outside `auth`, `account`, `use` and `config` needs `--source`. `plv` adds it. Calling `dist/index.js` directly without it exits 1 with `缺少调用方来源标识`.
- The test account may be read and written freely. Never run `user sms-send`.
- Drive only channels and labels the current run created, through `plv create-channel` and `plv create-label`.
- A copy made with `channel copy` is not recorded. Put the run ID in every name you give a copy, because the sweep finds copies by it.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- With no feature named, drive every feature the index marks as driven, in index order, in one run. Report a blocked feature as blocked.
- Treat every command as literal. Keep quoted names and flags unchanged.
- Run every command through `plv`. Never call `dist/index.js` directly with the real `HOME`.
- Prove every write with a following read.
- Run `plv cleanup` at the end of a recipe and after any failed attempt. Do not remove `.verify/` during cleanup.

## Proof and skip reporting

- CLI proof includes the command, stdout, stderr and exit code, quoted from the run's `commands.jsonl`.
- Mutation proof includes a read-only second view of the stored value.
- Assert on output content. A zero exit code alone is not proof, and `--output json` does not guarantee JSON.
- Record the feature ID and entry point used with every artifact.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with plv` starts with `Preconditions:` and uses labeled bullets that pair each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable handles, required state, commands, and observable proof.

## Features

The index is also the order of the default run.

- [Channel lifecycle](./channel-lifecycle.md) covers create, read, rename, find by keyword, delete, and the reads that prove each write. Driven end to end on 2026-11-30 against the test account.
- [Account configuration](./account-config.md) covers adding, listing, choosing and removing a local account, and which credentials the CLI picks. Driven end to end on 2026-11-30. Local only; it writes the run's scratch `HOME`.
- [CLI conventions](./cli-conventions.md) covers the `--channel-id` spelling, the global `--yes`, and the refusal without `--source`. Driven end to end on 2026-11-30.
- [Channel labels](./channel-labels.md) covers creating a label, attaching it to a channel, and finding channels by label. Driven end to end on 2026-11-30.
- [Watch conditions](./watch-condition.md) covers password viewing. Driven end to end on 2026-11-30.
- [Channel booking](./channel-booking.md) covers reading and changing the reservation and reminder switches. Driven end to end on 2026-11-30.
- [Session statistics](./session-statistics.md) covers the default 30-day window and explicit session IDs. Driven end to end on 2026-11-30 against the branch build; it needs CLI 1.7.1 or later.
- [Channel create-init](./channel-create-init.md) covers the flat options, the complete error for missing settings, and the read-back. Driven end to end on 2026-11-30 against the branch build; it needs CLI 1.7.1 or later.
- [Channel create options](./channel-create-options.md) covers the description stored at creation, the viewer limit set right after, the refused `--auto-record`, the seminar recording mode and `channel seminar-record get|update`. Driven end to end on 2026-12-01 against the branch build; it needs CLI 1.8.1 or later. Its small-class step is opt-in (`POLYV_VERIFY_SMALL_CLASS=1`): creating a small-class channel is on the paid path.
- [Chat badwords](./chat-badwords.md) covers listing, adding and deleting account badwords. Driven end to end on 2026-11-30.
- [Chat day range](./chat-day-range.md) covers the default "today" of `chat list`, which has to be the local day. Driven on 2026-12-01; it is a proof only in the early morning (before 08:00 in UTC+8), and a regression check otherwise. It needs CLI 1.9.1 or later.
- [AI video download](./ai-video-download.md) covers saving a task's files and its refusals. Refusal paths driven on 2026-11-30. The saving path has no live finished task on the test account, so it rests on unit tests against a local server.
- [Skill command index](./skill-command-index.md) covers the check that the committed index matches the CLI tree. Driven on 2026-11-30. It reads the repo's own build, not the package `POLYV_VERIFY_CLI_ENTRY` points at.
- [Channel viewers](./channel-viewers.md) covers viewer groups, group settings and the viewer list. Blocked: under app ID and secret signing every command answers `Error: 未登录`.

## Not mapped yet

- The other top-level commands (`coupon`, `document`, `finance`, `group`, `interaction`, `lottery`, `material`, `monitor`, `partner`, `platform`, `playback`, `player`, `product`, `qa`, `questionnaire`, `record`, `robot`, `session`, `setup`, `statistics`, `stream`, `transmit`, `web`, `webapp`, `whitelist`, and the parts of `account`, `user`, `viewer`, `chat`, `card-push` and `promotion` that the files above do not touch). `skills/polyv-live-cli/references/command-index.md` lists them with their subcommands. It was generated on 2026-06-23, so read `<command> --help` before driving one.
- `packages/vod-cli`, which is a separate CLI.
