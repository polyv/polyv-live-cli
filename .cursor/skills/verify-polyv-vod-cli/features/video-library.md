# Video library

Video library lets a user search videos and open one by id. Both commands go through `polyv-vod-api-sdk` to the VOD API.

## Sub-features

- `video-search` returns a JSON page for a title query.
- `video-get` opens a vid from that page and shows the same title.

## How to get to it (user POV)

- Run `polyv-vod-cli video search --title <text> --source <id> -o json`.
- Run `polyv-vod-cli video get <vid> --source <id> -o json`.

## Driving it with pvod

Preconditions:

- `pvod doctor` printed `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- The credentials line starts with `PASS credentials`. If it starts with `ABSENT`, stop. Report the missing key names. Do not mark this feature passed.
- Run `pvod load-account`. Exit code `0`. Stdout contains `Account "verify" saved and set as default`. Stdout does not contain the secret or the write token.
- Use a test account. This recipe only reads.

- **Search.** Run `pvod video search --page-size 10 --source verify-polyv-vod-cli -o json`. Exit code `0`. Stdout parses as JSON with `totalItems` and `videos`.
- **Known miss.** Run `pvod video search --title no-video-has-this-title-8f3a --source verify-polyv-vod-cli`. Exit code `0`. Stdout contains `0 video(s) in total`.
- **Open one.** When `videos` contains a `vid`, run `pvod video get <vid> --source verify-polyv-vod-cli -o json`. Exit code `0`. The JSON `vid` matches the id you passed.
- **No vid.** When `videos` is empty, do not invent an id. Report that `video-get` was not driven because the account returned no vid.
- **Proof.** Quote the search record and, when you opened one, the get record.

## Gotchas

- `--source` is required. Without it the command exits `1` before it uses credentials. That result belongs to `cli-conventions`, not to this feature.
- `video update`, `video delete`, `video ban`, and `video move` change the account. This feature does not drive them. A delete without `--force` is refused. `--permanent` does not go to the recycle bin.
- A live CLI channel id is not a VOD vid.
