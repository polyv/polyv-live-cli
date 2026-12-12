# Channel booking

Channel booking lets a channel owner turn the reservation and reminder switches of one channel on or off: WeChat reservation, SMS reminder and when it is sent, the reservation tip, whether the reservation count is shown, and a custom reminder callback.

## Sub-features

- `booking-read` shows every switch with its stored value.
- `booking-update` changes the switches that were given and leaves the others as they were.
- `booking-update-needs-a-switch` refuses an update that names no switch.
- `booking-values-validated` rejects a value outside `Y|N` before any call.

## How to get to it (user POV)

- Run `polyv-live-cli channel booking get --channel-id <id> --source <id>`.
- Run `polyv-live-cli channel booking update --channel-id <id> --booking-tips <text> --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `ID=$(plv create-channel --label booking | jq -r .channelId)` has been run.

- **Read.** Run `plv channel booking get --channel-id $ID --output json`. Exit code `0` and one JSON object with `channelId`, `bookingEnabled`, `smsRemindEnabled`, `smsRemindSendTimePoint`, `bookingTips`, `displayBookingNumberEnabled`, `customBookingEnabled` and `customBookingCallbackUrl`. On a fresh channel `bookingTips` is `""`.
- **Refuse an empty update.** Run `plv channel booking update --channel-id $ID --yes --output json`. Exit code `1` and stderr starts with `Error: At least one booking switch option is required`.
- **Change one switch.** Run `plv channel booking update --channel-id $ID --booking-tips "开播前十分钟入场" --yes --output json`. Exit code `0` and stdout is `{"success": true}`.
- **Change another.** Run `plv channel booking update --channel-id $ID --display-booking-number-enabled N --yes --output json`. Exit code `0`.
- **Read again.** Run `plv channel booking get --channel-id $ID --output json`. `bookingTips` is `开播前十分钟入场` and `displayBookingNumberEnabled` is `"N"`. `bookingEnabled`, `smsRemindEnabled`, `smsRemindSendTimePoint` and `customBookingEnabled` hold the values from the first read.
- **Reject a bad value.** Run `plv channel booking update --channel-id $ID --booking-enabled X --yes --output json`. Exit code `1` and stderr contains `Invalid value. Must be Y or N`.
- **Proof.** Quote the records from `commands.jsonl`. Name them `channel-booking / <step>`.
- **Cleanup.** Run `plv cleanup`. The switches disappear with the channel.

## Gotchas

- The live update API answers `开播短信提醒开关不能为空` unless both `bookingEnabled` and `smsRemindEnabled` are present, although its document calls the update partial. `channel booking update` reads the stored setting and sends it for every switch you leave out, so a one-switch change works. Do not bypass that by calling the API with one field.
- `booking-tips` is at most 60 characters and `custom-booking-callback-url` at most 250, by the API document. The CLI does not check either length.
- `sms-remind-send-time-point` accepts `living`, `5m`, `15m`, `30m`, `60m` and `1d`.
- `get` also prints `otherChannelIds` and `otherChannel`, which the API document does not describe. Do not assert on them.
- Changing SMS reminder switches on a real channel can send SMS to viewers who reserved. Drive it only on a channel the run created.
