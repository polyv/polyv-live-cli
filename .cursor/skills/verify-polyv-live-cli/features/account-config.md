# Account configuration

Account configuration lets a user keep several PolyV accounts on a machine, choose a default one, see which credentials the CLI will use, and remove an account. It writes only to `<HOME>/.polyv/accounts.json` and makes no API call for the steps below except the one that checks precedence.

## Sub-features

- `add` stores a named account.
- `list` shows the stored accounts without their secrets.
- `set-default` chooses the account that is used when nothing else names one.
- `current` shows the authentication source the CLI picked, the default account and the session directory.
- `env-wins` environment credentials still win after a default account is set.
- `remove` deletes a stored account.

## How to get to it (user POV)

- Run `polyv-live-cli account add <name> --app-id <id> --app-secret <secret> --user-id <uid>`.
- Run `polyv-live-cli account list --output json`.
- Run `polyv-live-cli account set-default <name>`.
- Run `polyv-live-cli account current`.
- Run `polyv-live-cli account remove <name> --force`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- `plv status` prints a current run, so the account is written to the run's scratch `HOME` and never to the real `~/.polyv`.
- The credentials below are dummies on purpose. The stored account must never be usable.

- **Add.** Store an account. Run `plv account add verify-dummy --app-id localappid123 --app-secret localappsecret123456 --user-id local-user-id`. Exit code `0`. Stdout says `✅ Account 'verify-dummy' added successfully.` and prints a `Config file:` path that ends in `/.verify/polyv-live-cli/runs/<run id>/home/.polyv/accounts.json`.
- **List.** See the stored accounts. Run `plv account list --output json`. Exit code `0`. Stdout is a JSON array with one object whose `name` is `verify-dummy`, `appId` is `localappid123` and `userId` is `local-user-id`. It has no secret field.
- **Choose the default.** Run `plv account set-default verify-dummy`. Exit code `0`. Stdout is `✅ 已将账号 'verify-dummy' 设置为默认账号。`.
- **Current.** See what the CLI will use. Run `plv account current`. Exit code `0`. Under `Authentication Source:` stdout says `来源: 环境变量`. Under `Default Account:` it says `账号名称: verify-dummy`. Under `Session Information:` the `会话目录:` path lies inside the run's scratch `HOME`.
- **Environment still wins.** Make one API call. Run `plv --verbose channel list --limit 1 --output json`. Exit code `0`, and the first stdout line is `🔐 Authentication Source: 环境变量`.
- **Remove.** Delete the account. Run `plv account remove verify-dummy --force`. Exit code `0`. Stdout is `✅ Account 'verify-dummy' removed successfully.`.
- **Proof.** Quote the six records. Run `tail -n 6 .verify/polyv-live-cli/runs/<run id>/commands.jsonl` when this recipe is the last thing you ran. Name them `account-config / <step>`.
- **Cleanup.** Run `plv cleanup`. It removes the scratch `HOME` together with the account file. This recipe creates no channel.

## Gotchas

- The credentials the CLI uses are chosen in this order, highest first: `--account`, then `--appId`, `--appSecret` and `--userId`, then the session account (`use <name>`, held in `POLYV_SESSION_ACCOUNT`), then `POLYV_APP_ID` and `POLYV_APP_SECRET`, then the default account, then `.env` files in the current directory. Setting a default account therefore never changes which account `plv` drives.
- `account` is exempt from `--source`, but `account api …` still calls the live API. Observed on 2026-11-30: `account api channels --output json` ran without `--source`, exited `0` and returned channel IDs.
- `account remove` asks for confirmation unless `--force` is given.
- `account list` prints the app ID. The evidence keeps it, because `plv` only redacts the values from `.env.test`.
- Do not run a command with `--account verify-dummy` to see the precedence. It sends the dummy credentials to the API. The precedence is covered by `account current` and the `--verbose` line.
