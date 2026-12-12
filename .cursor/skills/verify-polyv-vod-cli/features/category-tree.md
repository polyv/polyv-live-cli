# Category tree

Category tree lets a user read the VOD category tree. The list command goes through `polyv-vod-api-sdk`.

## Sub-features

- `category-list` prints the tree as JSON.
- `category-list-again` prints the same ids on a second read.

## How to get to it (user POV)

- Run `polyv-vod-cli category list --source <id> -o json`.

## Driving it with pvod

Preconditions:

- `pvod doctor` printed `PASS` for `cli-entry`, `version`, `sdk-dist`, and `scratch-home`.
- The credentials line starts with `PASS credentials`. If it starts with `ABSENT`, stop. Report the missing key names. Do not mark this feature passed.
- Run `pvod load-account`. Exit code `0`. Stdout contains `Account "verify" saved and set as default`. Stdout does not contain the secret or the write token.

- **List.** Run `pvod category list --source verify-polyv-vod-cli -o json`. Exit code `0`. Stdout parses as JSON.
- **Read again.** Run the same command. Exit code `0`. The ids in the second stdout match the first.
- **Proof.** Quote both records.

## Gotchas

- `category add`, `category rename`, `category setting`, `category move`, and `category delete` change the tree. This feature does not drive them.
- `category delete` deletes the category and the categories under it. Videos in that tree move to the default category. They are not deleted. Do not pass `--force` on a category you did not create in this run.
- `category add` requires `--parent-id`. `1` is the root.
- An `ABSENT` credentials line is a failed precondition, not an empty tree.
