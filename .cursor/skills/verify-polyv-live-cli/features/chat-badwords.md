# Chat badwords

Chat badwords let an account owner keep a list of words the chat refuses to accept, at account level or for one channel.

## Sub-features

- `badword-list` shows the account's badwords.
- `badword-add` adds words at account level.
- `badword-needs-user` refuses an add without `--user-id`.
- `badword-delete` removes words and returns the remaining list.

## How to get to it (user POV)

- Run `polyv-live-cli chat badword list`.
- Run `polyv-live-cli chat badword add --user-id <account id> --words <words> --source <id>`.
- Run `polyv-live-cli chat badword delete --words <words> --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `<run id>` is the current run. The word added below is `cli验收词<run id>`, so it can never collide with a real one.
- `<uid>` is the account's user ID. Take it from `packages/cli/.env.test`, the value of `POLYV_USER_ID`. Do not print it.

- **List.** Run `plv chat badword list --output json`. Exit code `0` and stdout is a JSON array of strings. Keep it as `<before>`.
- **Refuse an add without the account.** Run `plv chat badword add --words "cli验收词<run id>" --yes --output json`. Exit code `1` and stderr contains `required option '--user-id <id>' not specified`.
- **Add.** Run `plv chat badword add --user-id <uid> --words "cli验收词<run id>" --yes --output json`. Exit code `0` and stdout is JSON with a `count` that is one more than the length of `<before>`.
- **Read back.** Run `plv chat badword list --output json`. The array holds `cli验收词<run id>`.
- **Delete.** Run `plv chat badword delete --words "cli验收词<run id>" --yes --output json`. Exit code `0` and stdout is the array without the word.
- **Proof.** Quote the records from `commands.jsonl`. Name them `chat-badwords / <step>`.
- **Cleanup.** The recipe removes its own word. Run `plv cleanup` as usual. It does not know about badwords, so an interrupted run leaves the word behind. Remove it by hand with the delete command above.

## Gotchas

- `chat badword add` requires `--user-id`, the account's user ID, even for a channel-level add.
- `--words` is plural and comma-separated. One word still goes through `--words`.
- `add` and `delete` both ask for confirmation. `--yes` answers it.
- The test account already carries four words named `clibadword…` from earlier integration-test runs. They are not this run's. Do not remove them and do not count them as failures.
- `delete` prints the remaining list, not the deleted words.
