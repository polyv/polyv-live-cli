# Channel lifecycle

Channel lifecycle lets a user create a live streaming channel, look it up, change its name, find it in a list, and delete it, confirming each step from a second read.

## Sub-features

- `create` makes a channel and returns its ID.
- `read` shows the stored details of one channel.
- `rename` changes the name, and the next read shows the new name.
- `find` filters the channel list by a name keyword.
- `delete` removes the channel, and the next read cannot find it.

## How to get to it (user POV)

- Run `polyv-live-cli channel create --name <name> --source <id>` in a terminal.
- Run `polyv-live-cli channel get --channelId <id> --source <id>`.
- Run `polyv-live-cli channel update --channelId <id> --name <new name> --source <id>`.
- Run `polyv-live-cli channel list --keyword <text> --source <id>`.
- Run `polyv-live-cli channel delete --channelId <id> --force --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `plv start --label lifecycle` has been run. `<run id>` below is what it printed.
- `jq` is installed, for reading the new channel's ID out of the output.

- **Create.** Make a scratch channel. Run `ID=$(plv create-channel --label lifecycle | jq -r .channelId)`. Exit code `0` and stdout is JSON with a numeric `"channelId"` and `"name": "CLI Verify Test lifecycle <run id>"`.
- **Read.** Look the channel up. Run `plv channel get --channelId $ID --output json`. Exit code `0` and stdout is one JSON object whose `name` equals the created name, with `"newScene": "topclass"`, `"template": "ppt"`, `"watchStatus": "unStart"` and `"watchStatusText": "未开始"`.
- **Rename.** Change the name. Run `plv channel update --channelId $ID --name "CLI Verify Test lifecycle <run id> renamed" --output json`. Exit code `0` and stdout says `✅ Channel <id> updated successfully`. This echo is not proof.
- **Read again.** Confirm the stored name. Run `plv channel get --channelId $ID --output json`. The object's `name` is `CLI Verify Test lifecycle <run id> renamed`.
- **Find.** List by keyword. Run `plv channel list --keyword <run id> --limit 100 --output json`. Exit code `0`. `channels` holds one entry whose `channelId` equals `<id>` as a string and whose `name` is the new name. `pagination.total` is `1`.
- **Delete.** Remove the channel. Run `plv channel delete --channelId $ID --force --output json`. Exit code `0`. Stdout says `✅ Successfully deleted channel <id>` and then holds JSON with `"deleted": true`.
- **Read after delete.** Prove that it is gone. Run `plv channel get --channelId $ID --output json`. Exit code `1`, stdout empty, stderr `Error: 找不到频道`.
- **Empty list.** List the same keyword again. Run `plv channel list --keyword <run id> --limit 100 --output json`. Exit code `0` and stdout is exactly `ℹ️  No channels found`.
- **Proof.** Quote the eight records. Run `tail -n 8 .verify/polyv-live-cli/runs/<run id>/commands.jsonl` when this recipe is the last thing you ran. Each record carries `argv`, `exitCode`, `stdout` and `stderr` for one step. Name them `channel-lifecycle / <step>`.
- **Cleanup.** Run `plv cleanup`. `cleanup.json` lists `<id>` under `alreadyGone`, because the recipe deleted it, and `failed` is empty.

## Gotchas

- Every API command needs `--source <id>`: lowercase letters, digits and hyphens, 32 characters at most. Without it the CLI exits 1 before it calls the API. `plv` adds `--source verify-polyv-live-cli`. `packages/cli/tests/helpers/channel-fixture.ts` does not add it, so a command copied from that file fails on the current build.
- `channel update --output json` prints a status text, not JSON. Only the following `channel get` proves the rename.
- `channel list --output json` prints `ℹ️  No channels found` instead of JSON when nothing matches.
- `channelId` is a string in the output of `create` and `list`, and a number in the output of `get`.
- `channel delete` asks for confirmation unless `--force` is given.
- `--scene` accepts `topclass`, `alone`, `seminar`, `train`, `double` and `guide`. `--template` accepts `ppt`, `portrait_ppt`, `alone`, `portrait_alone`, `topclass`, `portrait_topclass` and `seminar`. Any other value fails validation before the API is called.
- The new channel picks up account defaults, such as the publisher `主持人` and the category `默认分类`. Do not assert on them; they depend on the account.
- `channel get` prints a large object that includes the channel's auth settings. Read only the fields a step names.
- A channel is not visible to `channel list --keyword` under a name it no longer has. Keep the run ID in any new name, or cleanup's sweep cannot find the channel.
