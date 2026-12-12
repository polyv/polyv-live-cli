# VOD CLI verification map

This directory is the maintained source for verifying user-facing behavior of `polyv-vod-cli` and the workspace `polyv-vod-api-sdk` it loads. Read this index, then use the matching feature file.

## Baseline preconditions

- Build `polyv-vod-api-sdk` and `polyv-vod-cli` with the commands in `.cursor/skills/verify-polyv-vod-cli/SKILL.md`.
- Define `pvod` as that skill's Launch section shows.
- `pvod doctor` prints `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- Drive only a run this verification started. The scratch home is `.verify/polyv-vod-cli/runs/<run id>/home`.
- API features also need a `PASS credentials` line. An `ABSENT` line names the missing variables. Stop that feature and report the names. Continue when the line is `PASS`, including when `.env.test` is absent and the keys came from the environment.
- API features run `pvod load-account` once after that `PASS` and before the recipe. Skip it for `account-config` and `cli-conventions`.

## Driving conventions

- Start every recipe from the baseline unless its preconditions say otherwise.
- Treat every command as literal. Keep flags and quoted names unchanged.
- `account`, `use`, and `auth` do not take `--source`. Other commands in these recipes pass `--source verify-polyv-vod-cli`.
- `pvod` does not insert `--source` for you.
- Do not pass `--userId`, `--secretKey`, or `--account` to select a developer profile. Account recipes save a fixture account into the scratch home.
- Restore nothing on the platform that the recipe did not create. Do not delete `commands.jsonl` during cleanup.

## Proof and skip reporting

- Capture the command and the resulting state, not only the final exit code.
- CLI proof is `argv`, `exitCode`, `stdout`, and `stderr` from `commands.jsonl`.
- A saved account is proven by `account list -o json` and by `accounts.json` containing `enc:v1:` and not the plaintext secret.
- Record the feature id and the entry point with every artifact.
- Report an unreachable path with the command you ran and the unmet precondition.
- Do not report a skipped entry point as verified through another path.
- Do not report a `verify-polyv-live-cli` pass as a pass for a feature in this map.

## Feature entry contract

Each feature file starts with an H1 and one paragraph. It then uses these four H2 sections, in order.

1. `Sub-features`
2. `How to get to it (user POV)`
3. `Driving it with pvod`
4. `Gotchas`

## Features

- [Account config](./account-config.md) saves, lists, selects, and removes a local account. It does not call the VOD API.
- [CLI conventions](./cli-conventions.md) checks version, help, `--source`, and the message shown when no account is saved.
- [Video library](./video-library.md) searches videos and reads one back through the SDK.
- [Category tree](./category-tree.md) lists the category tree through the SDK.
- [Upload a file](./upload-file.md) uploads `packages/vod-cli/tests/fixtures/tiny.mp4`, reads it back, and deletes it.

`callback`, `stats`, and `play token` have no feature file. A change to those commands is outside this map.
