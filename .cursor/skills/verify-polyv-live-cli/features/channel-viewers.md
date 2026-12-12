# Channel viewers

Channel viewers let a channel owner group the viewers of one channel: list the channel's viewer groups, create one, rename it, decide whether viewers outside the groups may watch, and delete it.

## Status

Blocked on the test account since 2026-11-30. Every command marked *observed* below answered `Error: 未登录` with exit code 1 on a freshly created channel, under app ID and secret signing. The repo's integration tests expect the same answer (`packages/cli/tests/integration/channel-viewer-cli.integration.test.ts`: the viewer group endpoints require a logged-in session). The CLI has no command that creates such a session; `auth` covers the WorkBuddy connector only. Until one exists, report this feature as not verified.

## Sub-features

- `group-list` shows the viewer groups of a channel.
- `group-create` adds a viewer group.
- `group-rename` changes a group's name.
- `group-setting` shows and changes whether groups are enforced and whether viewers outside them may watch.
- `viewer-list` shows the viewers of a channel.
- `group-delete` removes a viewer group.

## How to get to it (user POV)

- Run `polyv-live-cli channel viewer group list --channel-id <id> --source <id>`.
- Run `polyv-live-cli channel viewer group create --channel-id <id> --name <name> --force --source <id>`.
- Run `polyv-live-cli channel viewer group update --channel-id <id> --id <group id> --name <new name> --force --source <id>`.
- Run `polyv-live-cli channel viewer group-setting get --channel-id <id> --source <id>`.
- Run `polyv-live-cli channel viewer list --channel-id <id> --source <id>`.
- Run `polyv-live-cli channel viewer group delete --channel-id <id> --id <group id> --force --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- A scratch channel from `plv create-channel --label viewers`. `<id>` below is its `channelId`.
- A session that the viewer endpoints accept. This is the precondition the test account does not meet.

- **List groups.** Run `plv channel viewer group list --channel-id <id> --output json`. Observed: exit code `1`, stdout `Error: 未登录`. Expected once the precondition holds: exit code `0`. Record the output shape here on the first passing run.
- **List viewers.** Run `plv channel viewer list --channel-id <id> --output json`. Observed: exit code `1`, stdout `Error: 未登录`. Expected: exit code `0`.
- **Create a group.** Run `plv channel viewer group create --channel-id <id> --name "Verify Group" --force`. Observed: exit code `1`, stdout `Error: 未登录`. Expected: exit code `0`, and the group appears in the next `group list`.
- **Read the group settings.** Run `plv channel viewer group-setting get --channel-id <id> --output json`. Observed: exit code `1`, stdout `Error: 未登录`. Expected: exit code `0`.
- **Rename the group.** Not run. Run `plv channel viewer group update --channel-id <id> --id <group id> --name "Verify Group renamed" --force`, then prove it with `group list`.
- **Delete the group.** Not run. Run `plv channel viewer group delete --channel-id <id> --id <group id> --force`, then prove it with `group list`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `channel-viewers / <step>`. Until the precondition holds, the proof is the list of attempted commands with the `未登录` answer.
- **Cleanup.** Run `plv cleanup`. It deletes the scratch channel.

## Gotchas

- The viewer endpoints answer `Error: 未登录` under app ID and secret signing, so every journey here fails before it reaches the feature. The repo's integration tests tolerate that answer instead of asserting on it.
- These commands take `--channel-id`, with hyphens. `channel get`, `channel update` and `channel delete` take `--channelId`.
- `group create`, `group update`, `group delete`, `viewer add`, `viewer delete` and `viewer transfer` ask for confirmation unless `--force` is given.
- `channel viewer export` and `channel viewer import` were not examined.
