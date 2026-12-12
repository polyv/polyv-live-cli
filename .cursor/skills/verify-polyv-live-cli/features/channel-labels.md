# Channel labels

Channel labels let an account owner tag channels with account labels, so the channels can be found and handled as a group.

## Sub-features

- `label-create` makes an account label.
- `label-list` shows the account's labels.
- `label-attach` attaches one or more labels to one or more channels.
- `label-filter` lists the channels that carry a label.
- `label-delete` removes a label.

## How to get to it (user POV)

- Run `polyv-live-cli viewer label list`.
- Run `polyv-live-cli viewer label create --label-name <name>`.
- Run `polyv-live-cli channel label add -c <channel ids> -l <label ids> --source <id>`.
- Run `polyv-live-cli account api channels --label-id <id>`.
- Run `polyv-live-cli viewer label delete --label-id <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `ID=$(plv create-channel --label labelled | jq -r .channelId)` has been run.

- **Create a label.** Run `LID=$(plv create-label | jq -r .labelId)`. Exit code `0` and stdout is JSON with `labelId` and a `name` of at most 8 characters.
- **List labels.** Run `plv viewer label list --size 50 --output json`. Exit code `0`. `contents` holds an object whose `id` equals `<label id>`. The page holds 10 labels by default and the account already has more, so leave `--size 50` in.
- **Attach.** Run `plv channel label add -c $ID -l $LID --yes --output json`. Exit code `0`. Stdout is JSON with `"success": true`, and `data.channelIds` holds `<id>` as a string.
- **Filter by label.** Run `plv account api channels --label-id $LID --output json`. Exit code `0`. `channels` holds `<id>` as a number.
- **The original path does the same.** Run `plv viewer label channel-ref add -c $ID -l $LID --force --output json`. Exit code `0` and the same `success` JSON.
- **Proof.** Quote the records from `commands.jsonl`. Name them `channel-labels / <step>`.
- **Cleanup.** Run `plv cleanup`. `cleanup.json` lists `<label id>` under `labelsDeleted` and `<id>` under `deleted`.

## Gotchas

- `platform label` manages platform labels. It cannot attach a label to a channel. The command that attaches is `channel label add`, an alias of `viewer label channel-ref add`.
- A label name is at most 8 characters.
- `channel label add` takes `-c, --channel-ids`, comma-separated, several allowed. Everywhere else under `channel`, `-c` is one channel ID.
- Labels are account-wide. Create them only through `plv create-label`, which records them for cleanup.
- `account api channels` returns channel IDs as numbers. `channel list` returns them as strings.
