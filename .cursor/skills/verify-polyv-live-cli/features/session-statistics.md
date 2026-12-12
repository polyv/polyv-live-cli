# Session statistics

Session statistics let a user see the per-session figures of one channel. The live API rejects the call unless a time range or session IDs is given, so the command supplies a default window.

## Sub-features

- `default-window` answers a call that carries only the channel ID with the last 30 days.
- `session-ids` passes explicit session IDs and adds no time range.
- `help-names-default` states the default in the help.

## How to get to it (user POV)

- Run `polyv-live-cli statistics channel-session-stats -c <channel id> --source <id>`.
- Run `polyv-live-cli statistics channel-session-stats -c <channel id> --session-ids <ids> --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `ID=$(plv create-channel --label stats | jq -r .channelId)` has been run. A fresh channel has no sessions, so every answer below is an empty list.

- **Only the channel ID.** Run `plv statistics channel-session-stats --channel-id $ID --output json`. Exit code `0` and stdout is `{"list": []}`. On CLI 1.7.0 and earlier this call fails with `startTime and endTime and sessionIds can not be empty`.
- **Session IDs alone.** Run `plv statistics channel-session-stats --channel-id $ID --session-ids none,such --output json`. Exit code `0` and stdout is `{"list": []}`.
- **The help names the default.** Run `plv statistics channel-session-stats --help`. The `--start-time` description contains `defaults to 30 days`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `session-statistics / <step>`.
- **Cleanup.** Run `plv cleanup`.

## Gotchas

- The default applies only when `--session-ids` is absent. With session IDs the CLI sends no time fields.
- With no `--end-time` the end is now. With no `--start-time` the start is 30 days before the end. Explicit values pass through unchanged.
- The default is a choice, not an API rule. A channel whose sessions are all older than 30 days answers an empty list. Widen the window with `--start-time` and `--end-time`, which are millisecond timestamps.
- A channel with sessions returns a populated `list`. The test account has none, so the populated shape is not driven here.
