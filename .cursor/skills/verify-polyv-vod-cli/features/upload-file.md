# Upload a file

Upload a file sends `packages/vod-cli/tests/fixtures/tiny.mp4` to the test account, reads the new video back, and deletes it.

## Sub-features

- `upload-file` uploads the fixture and prints a vid.
- `upload-read` fetches that vid.
- `upload-delete` removes that vid with `--permanent --force`.
- `upload-gone` shows that a later get cannot find it.

## How to get to it (user POV)

- Run `polyv-vod-cli upload file <path> --title <title> --source <id> -o json`.
- Run `polyv-vod-cli video get <vid> --source <id> -o json`.
- Run `polyv-vod-cli video delete <vid> --permanent --force --source <id> -o json`.

## Driving it with pvod

Preconditions:

- `pvod doctor` printed `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- The credentials line starts with `PASS credentials`, including `POLYV_VOD_WRITE_TOKEN`. If it starts with `ABSENT`, stop. Report the missing key names. Do not mark this feature passed.
- Run `pvod load-account`. Exit code `0`. Stdout contains `Account "verify" saved and set as default`. Stdout does not contain the secret or the write token.
- The fixture `packages/vod-cli/tests/fixtures/tiny.mp4` exists.
- Set `POLYV_VERIFY_TIMEOUT_MS=600000` for this run. The default `60000` is too small once `--wait` is used.
- Use a test account. The title must contain the run id.

- **Upload.** `pvod` runs the CLI with the scratch home as its working directory. Pass the absolute path of `packages/vod-cli/tests/fixtures/tiny.mp4`. Run `pvod upload file <absolute-path> --title "CLI Verify <run id>" --source verify-polyv-vod-cli -o json`. Exit code `0`. Stdout JSON includes the new vid.
- **Read.** Run `pvod video get <vid> --source verify-polyv-vod-cli -o json`. Exit code `0`. The title is `CLI Verify <run id>`.
- **Delete.** Run `pvod video delete <vid> --permanent --force --source verify-polyv-vod-cli -o json`. Exit code `0`.
- **Gone.** Run `pvod video get <vid> --source verify-polyv-vod-cli -o json`. Exit code is not `0`, or the JSON does not show that vid as published. Quote the record.
- **Proof.** Quote the upload, the get, and the delete records.

## Gotchas

- `pvod cleanup` deletes the scratch home only. It does not delete the platform video. If the delete step did not run, say the vid is still on the account and do not call cleanup a full success.
- Do not upload into a production account. `pvod load-account` reads the environment, or `packages/vod-cli/.env.test`, or `packages/vod-sdk/.env.test`. Doctor names that source and does not print the values.
- `--wait` waits for transcoding and can take minutes. This recipe does not pass `--wait`. `video get` can succeed before the video is playable.
- A second upload in parallel on the same test account shares that account. Do not start a second upload run until this one has deleted its vid.
