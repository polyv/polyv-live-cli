# Watch conditions

Watch conditions let a channel owner decide who may watch, with a primary rule and an optional second rule: open, password, phone, paid, and others.

## Sub-features

- `password-set` makes viewers enter a password.
- `password-read` shows the stored rule.
- `help-names-password` states in the help that `code` is password viewing.
- `missing-named-together` names every missing option in one error, two or three at a time.

## How to get to it (user POV)

- Run `polyv-live-cli watch-condition set --channel-id <id> --rank 1 --auth-type code --enabled Y --auth-code <password> --source <id>`.
- Run `polyv-live-cli watch-condition get --channel-id <id> --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `ID=$(plv create-channel --label watch | jq -r .channelId)` has been run.

- **Set password viewing.** Run `plv watch-condition set --channel-id $ID --rank 1 --auth-type code --enabled Y --auth-code abc123 --output json`. Exit code `0` and stdout is JSON with `"success": true` and `"channelId": "<id>"`.
- **Read it back.** Run `plv watch-condition get --channel-id $ID --output json`. Exit code `0`. Stdout is a JSON array. The entry with `"rank": 1` has `"authType": "code"`, `"authCode": "abc123"` and `"enabled": "Y"`.
- **The help names it.** Run `plv watch-condition set --help`. The description of `--auth-type <type>` spans two lines and contains `code` and `为密码观看`. Commander wraps help at 80 columns, so the phrase is split across the lines. Match on `为密码观看`, not on `code 为密码观看`.
- **Missing options are named together.** Run `plv watch-condition set --channel-id $ID --output json`. Exit code `1` and stderr contains `watch-condition set is missing required options: --rank, --enabled.` On CLI 1.7.0 and earlier the API answers `setWatchCondition failed: rank must be 1 or 2`, one option at a time.
- **Three missing at once.** Run `plv watch-condition set --channel-id $ID --auth-type pay --output json`. Exit code `1` and stderr contains `watch-condition set is missing required options: --rank, --enabled, --price.`
- **Proof.** Quote the records from `commands.jsonl`. Name them `watch-condition / <step>`.
- **Cleanup.** Run `plv cleanup`. The rule disappears with the channel.

## Gotchas

- Password viewing is `authType` `code` with `--auth-code`. There is no separate password type.
- `set` needs `--rank` and `--enabled`. The CLI checks those, and the code for `code` and the price for `pay`, before any API call, and names all of them in one error. `--config-file` skips the check.
- The whitelist that `phone` needs is judged by the API only. That gap still comes back one error at a time.
- The auth types are `none`, `code`, `pay`, `phone`, `info`, `custom`, `external` and `direct`.
- `watch-condition get` prints the password in plain text. The evidence directory stays on this machine and git ignores it.
