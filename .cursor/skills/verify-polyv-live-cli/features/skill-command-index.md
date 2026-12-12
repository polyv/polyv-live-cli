# Skill command index

The skill command index is the file an agent reads to route a request to a command. It is generated from the CLI's command tree, so it goes stale whenever a command changes and nothing regenerates it.

## Sub-features

- `index-current`: the committed index equals what the generator produces from the built CLI.

## How to get to it (user POV)

- Read `skills/polyv-live-cli/references/command-index.md`.
- Run `node scripts/generate-skill-command-index.mjs polyv-live-cli` to regenerate it.

## Driving it with plv

Preconditions:

- `pnpm --filter polyv-live-cli build` has run, because the generator reads `packages/cli/dist`.
- The working tree holds the index you want to check. An uncommitted regenerated index is what gets compared.

- **The index is current.** Run `node scripts/generate-skill-command-index.mjs --check polyv-live-cli`. Exit code `0` and stdout contains `up to date`. A stale index gives exit code `1` and `out of date`.
- **Proof.** The step in `verdicts.json`. Name it `skill-command-index / the committed index matches the command tree`.
- **Cleanup.** Nothing to clean up.

## Gotchas

- This check reads `packages/cli/dist`, whatever `POLYV_VERIFY_CLI_ENTRY` points at. It compares the repo's own build with the repo's own index.
- CI runs the same check for both skills. A command that changes description or a new command makes it fail until the index is regenerated.
- The live skill uses the compact format: command paths with one-line descriptions, two levels deep, in name order. The VOD skill uses the detailed format with an option table per command.
