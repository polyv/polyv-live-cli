# Channel create options

Every option of `channel create` reaches the API. The description is stored while the channel is created, the viewer limit is set right after the channel exists, and each recording option belongs to one scene. The recording of a seminar can be read and changed later.

## Sub-features

- `description-stored` stores `-d` as the 直播介绍 of the new channel.
- `viewer-limit` applies `--max-viewers` right after creation, with the limit switched on.
- `auto-record-rejected` refuses the removed `--auto-record` and names the options to use instead.
- `record-mode` stores `--record-mode` for a seminar, and refuses it on every other scene.
- `seminar-record` reads and changes the recording of a seminar after creation.
- `small-class` takes `--scene smallclass` with `--small-class-size-limit` and `--is-record`. Creating one is on the paid path (the API checks the account balance), so the step runs only with `POLYV_VERIFY_SMALL_CLASS=1`; the refusal without the class size is always driven.

## How to get to it (user POV)

- Run `polyv-live-cli channel create -n <name> -d <description> --max-viewers <n> --source <id>`.
- Run `polyv-live-cli channel create -n <name> --scene seminar --template seminar --record-mode <auto|manual> --source <id>`.
- Run `polyv-live-cli channel seminar-record get --channel-id <id> --source <id>`.
- Run `polyv-live-cli channel seminar-record update --channel-id <id> --enabled <Y|N> --record-mode <auto|manual> --force --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- The run ID is in `$RUN` (`plv status` prints it).

- **The removed flag is named.** Run `plv channel create --name "CLI Verify Test options $RUN" --auto-record --output json`. Exit code `1` and stderr contains `--auto-record has no effect` and `--record-mode <auto|manual>`.
- **A recording mode on another scene is refused.** Run `plv channel create --name "CLI Verify Test options $RUN" --record-mode manual --output json`. Exit code `1` and stderr contains `--record-mode applies only to --scene seminar`.
- **A small class needs its class size.** Run `plv channel create --name "CLI Verify Test options $RUN" --scene smallclass --is-record Y --output json`. Exit code `1` and stderr contains `--small-class-size-limit is required for --scene smallclass`.
- **Description and viewer limit are stored.** Run `plv channel create --name "CLI Verify Test options $RUN" --password abc123 --description "created with a description" --max-viewers 500 --output json`. Exit code `0` and stdout is JSON with a numeric `channelId`, `"description": "created with a description"` and `"maxViewers": 500`. Record the ID in the manifest the way `default-pass` does, or rely on the sweep, which finds the channel by the run ID in its name.
- **Read them back.** Run `plv channel get --channelId <id> --output json`. Exit code `0`, `"desc": "created with a description"`, `"maxViewer": 500` and `"maxViewerRestrict": "Y"`.
- **The update switches the limit on.** Run `plv channel update --channelId <id> --max-viewers 300 --output json`. Exit code `0`. Then `plv channel get --channelId <id> --output json` shows `"maxViewer": 300` and `"maxViewerRestrict": "Y"`.
- **A seminar takes its recording mode at creation.** Run `plv channel create --name "CLI Verify Test seminar $RUN" --scene seminar --template seminar --record-mode manual --output json`. Exit code `0` and stdout is JSON with a numeric `channelId` and `"recordMode": "manual"`.
- **The stored mode is manual.** Run `plv channel seminar-record get --channel-id <seminar id> --output json`. Exit code `0`, `"enabled": "Y"` and `"mode": "manual"`.
- **Switch the recording off.** Run `plv channel seminar-record update --channel-id <seminar id> --enabled N --record-mode auto --force --output json`. Exit code `0`. Then `plv channel seminar-record get --channel-id <seminar id> --output json` shows `"enabled": "N"` and `"mode": "auto"`.
- **Opt-in: a small class is created with its class size.** Only when `POLYV_VERIFY_SMALL_CLASS=1` is set. Run `plv channel create --name "CLI Verify Test smallclass $RUN" --scene smallclass --small-class-size-limit 1 --is-record Y --output json`. Exit code `0` and stdout is JSON with a numeric `channelId`, `"scene": "smallclass"` and `"isRecord": "Y"`. Without the variable the step is `SKIPPED` with that reason.
- **Opt-in: read back the small class.** Run `plv channel get --channelId <small-class id> --output json`. Exit code `0`, `"newScene": "smallclass"` and `"linkMicLimit": 1`. The public reads do not return the class size or the record switch; the backend writes the class size into the link mic limit, so that is the proof of the class size. The record switch has no public read: it was shown to reach the backend by `isRecord: "X"` answering `录制值不对`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `channel-create-options / <step>`.
- **Cleanup.** Run `plv cleanup`. It deletes every channel of the feature, the small class included.

## Gotchas

- `--max-viewers 0` switches the limit off; any other value up to 100,000 sets it and switches it on.
- A seminar records automatically unless `--record-mode manual` is given, so the useful direction for a seminar is switching it off.
- `channel seminar-record update` needs both `--enabled` and `--record-mode`; the API takes them together.
- `--is-record` and `--small-class-size-limit` apply only to `--scene smallclass`. Creating a small-class channel is on the paid path, so the default run skips it; the test account was allowed to create one on 2026-12-01 (class sizes 1 and 6, both deleted).
- The help does not list `--auto-record`, but the command still parses it so that it can explain what to use instead of `unknown option`.
