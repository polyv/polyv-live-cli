# CLI conventions

CLI conventions are the rules a caller meets on every command: how a channel ID is spelled, how a confirmation is answered without a terminal, and why a command refuses to run until the caller names itself.

## Sub-features

- `channel-id-spelling` lets every command that requires `--channelId` take `--channel-id` as well.
- `global-yes` answers every confirmation from any position on the command line.
- `no-source-refused` exits 1 before any API call when a command outside `auth`, `account`, `use` and `config` has no `--source`.

## How to get to it (user POV)

- Run `polyv-live-cli channel get --channel-id <id> --source <id>`.
- Run `polyv-live-cli --yes channel copy --channel-id <id> --name <name> --source <id>`.
- Run `polyv-live-cli channel list --limit 1` with no `--source`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `ID=$(plv create-channel --label conventions | jq -r .channelId)` has been run. `<run id>` is the current run.

- **Kebab spelling.** Read the channel with the majority spelling. Run `plv channel get --channel-id $ID --output json`. Exit code `0` and one JSON object whose `channelId` equals `<id>`.
- **Kebab spelling on two more families.** Run `plv card-push list --channel-id $ID --output json` and `plv promotion list --channel-id $ID --output json`. Exit code `0` each, and stdout is `[]` for a fresh channel.
- **Old spellings.** Run `plv channel get --channelId $ID --output json` and `plv channel get -c $ID --output json`. Exit code `0` each.
- **Refused without a caller.** Run `plv raw channel list --limit 1 --output json`. Exit code `1`, stdout empty, stderr starts with `缺少调用方来源标识`.
- **A confirmation blocks a copy.** Run `plv channel copy --channel-id $ID --name "CLI Verify Test copy <run id>" --output json`. Exit code `1`, stdout empty, stderr `Unexpected error: Interactive confirmation not available in non-TTY environment. Use --force flag (or the global --yes) to bypass confirmation.`
- **Yes before the subcommand.** Run `plv --yes channel copy --channel-id $ID --name "CLI Verify Test copyA <run id>" --output json`. Exit code `0` and stdout is JSON with a numeric `channelId` that differs from `<id>`.
- **Yes after the subcommand.** Run `plv channel copy --channel-id $ID --name "CLI Verify Test copyB <run id>" --yes --output json`. Exit code `0` and stdout is JSON with a numeric `channelId`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `cli-conventions / <step>`.
- **Cleanup.** Run `plv cleanup`. `cleanup.json` lists `<id>` under `deleted` and the two copies under `swept`.

## Gotchas

- A copy made with `channel copy` is not in the run's manifest. Keep the run ID in its name, or the sweep cannot find it.
- `--yes` acts as `--force` on the command about to run. It leaves every other option alone.
- `auth`, `account`, `use` and `config` are exempt from `--source`. `account api …` still calls the live API.
- 23 commands across `channel`, `stream`, `card-push`, `transmit` and `promotion` used to take only `--channelId`. The test `packages/cli/src/commands/channel-id-alias.test.ts` fails when one of them loses the alias.
- `channel copy` prints the new channel's `channelId` as a number. `channel create` prints it as a string.
