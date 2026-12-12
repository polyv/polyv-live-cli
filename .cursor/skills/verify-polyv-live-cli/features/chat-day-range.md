# Chat day range

`chat list` lists the messages of a day range and defaults to today. The day has to be the local one: the API matches days on its own calendar, which is the caller's.

## Sub-features

- `default-range` lists a message sent a moment ago without any day option.
- `window-note` says when a run happens between midnight and 08:00 in UTC+8, where a UTC default fails and the step is the only proof.

## How to get to it (user POV)

- Run `polyv-live-cli chat list -c <channelId> --source <id>` right after sending a message to that channel.
- Run `polyv-live-cli checkin sessions -c <channelId> --source <id>`; it defaults to the last seven local days.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.

- **Create.** `plv create-channel --label chat`. Recorded, so cleanup deletes it.
- **Send a message.** Run `plv chat send --channel-id <id> --msg "day-range <run id>" --nickname VerifyBot --output json`. Exit code `0`.
- **List with the default range.** Wait a few seconds, then run `plv chat list --channel-id <id> --page 1 --size 50 --output json`. Exit code `0`, and the array holds an entry whose `content` is the text just sent. The chat read is eventually consistent, so list up to four times, three seconds apart, before judging.
- **Proof.** Quote the two records from `commands.jsonl`, the send and the listing. Name them `chat-day-range / <step>`.
- **Cleanup.** Run `plv cleanup`.

## Gotchas

- The step is a proof of the default only between midnight and 08:00 in UTC+8, when the local day and the UTC day differ. Outside that window a UTC default passes as well. The verdict's detail says "inside the window where a UTC default fails" when it is a proof; otherwise it is a regression check.
- Up to CLI 1.9.0 the default was the UTC date (`Date#toISOString()`), so a message sent at 05:49 was not listed and the integration suite failed the same way.
- `chat list --output json` prints an informational line (`ℹ️  Showing messages 1-1 …`) before the JSON when there are messages, and `ℹ️  No chat messages found` when there are none. Parse the first JSON array in the output, not the whole stdout.
- `chat list` is not retried by `plv` on timeouts; a failed listing is listed again by the step itself, not by `plv`.
