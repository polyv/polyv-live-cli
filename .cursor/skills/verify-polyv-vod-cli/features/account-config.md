# Account config

Account config lets a user save a VOD account on this machine, see it without its secrets, select it, and remove it. The account file stays under this run's scratch home.

## Sub-features

- `account-add` saves an account and encrypts the secret.
- `account-list` shows the account and hides the secret and the write token.
- `account-current` reports that nothing is selected until `use`.
- `account-use` selects the saved account and `account current` shows that source.
- `account-remove` refuses without `--force`, then removes the account with `--force`.

## How to get to it (user POV)

- Run `polyv-vod-cli account add <name> --user-id <userId> --secret-key <secretKey> --write-token <writeToken>`.
- Run `polyv-vod-cli account list`.
- Run `polyv-vod-cli account current`.
- Run `polyv-vod-cli use <name>`.
- Run `polyv-vod-cli account remove <name>`.

These commands do not call the VOD API and do not take `--source`.

## Driving it with pvod

Preconditions:

- `pvod doctor` printed `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- This run has not saved an account yet. `pvod account list -o json` prints `[]`.
- Skip `pvod load-account` before this feature. That command saves the test account into this scratch home.

- **Save account.** Run `pvod account add demo --user-id user-1 --secret-key s3cret-key-of-demo --write-token tok3n-of-demo`. Exit code `0`. Stdout is `✅ Account "demo" saved`.
- **Ciphertext.** Read `.verify/polyv-vod-cli/runs/<run id>/home/accounts.json` before cleanup. The file contains `enc:v1:`. It does not contain `s3cret-key-of-demo` or `tok3n-of-demo`. Its mode is `0600`.
- **List.** Run `pvod account list -o json`. Exit code `0`. The JSON array has one object with `name` `demo`, `userId` `user-1`, `default` `""`, `writeToken` `yes`, and `apiCredentials` `no`. Stdout does not contain the secret or the write token.
- **Current before use.** Run `pvod account current -o json`. Exit code `1`. Parsed stdout is `{ "configured": false }`. The CLI pretty-prints that JSON.
- **Select.** Run `pvod use demo`. Stdout contains `Switched to account "demo"`.
- **Current after use.** Run `pvod account current -o json`. Exit code `0`. `configured` is `true`, `account` is `demo`, `userId` is `user-1`, and `source` is `account "demo" (selected with "use")`.
- **Refuse remove.** Run `pvod account remove demo`. Exit code `1`. Stderr contains `Re-run it with --force`. `pvod account list -o json` still has one object.
- **Remove.** Run `pvod account remove demo --force`. Exit code `0`. Stdout is `✅ Account "demo" removed`. `pvod account list -o json` is `[]`.
- **Proof.** Quote the list records and the `accounts.json` check from the evidence directory `.verify/polyv-vod-cli/runs/<run id>/`.

## Gotchas

- Read `accounts.json` before `pvod cleanup`. Cleanup deletes the scratch home and keeps `commands.jsonl`.
- `commands.jsonl` stores the secret flags as `<redacted>`. Quote that record. Do not copy a plaintext secret into the completion note.
- Saving an account does not log the user in. `account current` stays `configured: false` until `use` or `account set-default`.
- This feature does not prove an API call. Video, category, and upload features do that.
