# CLI conventions

CLI conventions cover the version line, the help text, the refusal to call the platform without `--source`, and the message a user sees when no VOD account is saved.

## Sub-features

- `version` prints the version from `packages/vod-cli/package.json`.
- `help` lists the command groups.
- `source-required` refuses `video search` when `--source` is missing or malformed.
- `no-credentials` tells the user how to save an account.

## How to get to it (user POV)

- Run `polyv-vod-cli --version`.
- Run `polyv-vod-cli --help`.
- Run `polyv-vod-cli video search`.
- Run `polyv-vod-cli auth status`.
- Run `polyv-vod-cli video search --source <id>`.

## Driving it with pvod

Preconditions:

- `pvod doctor` printed `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- This run has no saved account. Run this feature before `account-config`, or start a new run.

- **Version.** Run `pvod --version`. Exit code `0`. Stdout is the `version` field of `packages/vod-cli/package.json` plus a newline.
- **Help.** Run `pvod run -- --help`. Exit code `0`. Stdout contains `Usage: polyv-vod-cli` and a line for each of `account`, `use`, `auth`, `video`, `category`, `upload`, `play`, `stats`, and `callback`.
- **Missing source.** Run `pvod video search`. Exit code `1`. Stderr contains `--source`. Stdout is empty.
- **Bad source.** Run `pvod video search --source "Not Valid"`. Exit code `1`. Stderr contains `--source`.
- **Logged out.** Run `pvod auth status`. Exit code `1`. Stdout contains `Not logged in.`
- **No account.** Run `pvod video search --source verify-polyv-vod-cli`. Exit code `1`. Stderr contains `No VOD credentials configured` and `polyv-vod-cli account add`. Stdout is empty.
- **Proof.** Quote those six records from `commands.jsonl`.

## Gotchas

- `pvod --help` prints the harness help, not the CLI help. CLI help is `pvod run -- --help`.
- `pvod --version` is the CLI. The harness does not own `--version`.
- After `account-config` saves an account, `auth status` and `video search` no longer match this recipe. Use a run with an empty scratch home.
- Skip `pvod load-account` in this feature. Test keys in the environment stay out of this scratch home until that command runs.
- Exit code `1` here is the expected result. Do not rewrite the recipe so these commands exit `0`.
