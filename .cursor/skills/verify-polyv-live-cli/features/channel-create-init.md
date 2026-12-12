# Channel create-init

Channel create-init lets a user create a V4 channel and initialize it in one call: the basic settings, the watch condition, the playback settings and the roles.

## Sub-features

- `flat-options` take the basic settings as options instead of a JSON object.
- `create` makes the channel from those options.
- `read-back` shows the stored settings.
- `missing-all` names every missing setting in one error.
- `missing-two` names only the settings that are still missing.

## How to get to it (user POV)

- Run `polyv-live-cli channel create-init -n <name> --scene <scene> --template <template> --source <id>`.
- Run `polyv-live-cli channel create-init --basic-setting-json <json> --source <id>` for the rest of the settings.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `<run id>` is the current run.

- **Nothing given.** Run `plv channel create-init --output json`. Exit code `1` and stderr contains `channel create-init is missing required settings: --name, --scene, --template.` On CLI 1.7.0 and earlier the message is `required option '--basic-setting-json <json>' not specified`.
- **Only a name.** Run `plv channel create-init --name "CLI Verify Test init <run id>" --output json`. Exit code `1` and stderr contains `channel create-init is missing required settings: --scene, --template.`
- **Create from flat options.** Run `plv channel create-init --name "CLI Verify Test init <run id>" --scene topclass --template ppt --description "created by the verification skill" --password abc123 --force --output json`. Exit code `0` and stdout is JSON with `"success": true` and a numeric `result.channelId`. Keep it as `<id>`. The name carries the run ID, so the sweep finds the channel even when you drive this step by hand.
- **Read back.** Run `plv channel get --channelId <id> --output json`. `name` is the name you gave, `newScene` is `topclass`, `template` is `ppt`, `desc` is `created by the verification skill` and `channelPasswd` is `***masked***`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `channel-create-init / <step>`.
- **Cleanup.** Run `plv cleanup`. It deletes `<id>` with the run's other channels. `plv default-pass` records the channel in the manifest when it drives this recipe.

## Gotchas

- A flat option wins over `--basic-setting-json` when both carry a setting.
- The command offers no `--max-viewers` and no `--auto-record`. The API's `basicSetting` has no field for either.
- The password is stored. The read-back masks it, so compare the masked value, not the password.
- `--scene` and `--template` have no defaults here, unlike `channel create`, because a default would hide a missing setting.
