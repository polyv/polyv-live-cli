# AI video download

AI video download lets a user save the finished video, subtitle, and cover of an AI video production task to disk.

## Status

Driven on the real API on 2026-11-30 for its refusal paths only. Every task on the test account is a draft (status 5) or expired (status 50). None is in status 20, so a successful download has not been driven against the real service. The saving path is covered by unit tests against a local HTTP server, in `packages/cli/src/utils/download-file.test.ts` and the download tests of `packages/cli/src/handlers/ai-video-produce.handler.test.ts`.

## Sub-features

- `download-video` saves the video of a finished task.
- `download-all` saves the video, the subtitle and the cover.
- `expired-refused` refuses an expired task before any request.
- `unfinished-refused` refuses a task whose artifact does not exist yet.

## How to get to it (user POV)

- Run `polyv-live-cli ai video-produce download --id <task id> --type all --dir <directory> --source <id>`.

## Driving it with plv

Preconditions:

- `plv doctor` prints five `PASS` lines.
- For the two saving steps, a task in status 20 on the test account. There is none, so those steps report the unmet precondition instead of running.
- `<run id>` is the current run. `plv` runs the CLI from `packages/cli`, so pass an absolute path to `--dir`.

- **List tasks.** Run `plv ai video-produce list --size 50 --output json`. Exit code `0`. `contents` holds the tasks with `id` and `status`. Take one task with status 50 as `<expired>` and one with status 5 as `<draft>`. On 2026-11-30 those were 23004 and 51311.
- **Refuse an expired task.** Run `plv ai video-produce download --id <expired> --type all --dir <repo>/.verify/polyv-live-cli/runs/<run id>/downloads --output json`. Exit code `1`, stdout empty, stderr `Unexpected error: Task <expired> expired (status 50): its files are no longer available`.
- **Refuse a draft.** Run `plv ai video-produce download --id <draft> --type video --dir <same directory> --output json`. Exit code `1` and stderr `Unexpected error: Task <draft> has no video to download (status 5)`.
- **Nothing half-written.** The `downloads` directory of the run holds no file after either refusal.
- **Save everything.** Needs a task in status 20. Run `plv ai video-produce download --id <task> --type all --dir <same directory> --output json`. Exit code `0` and stdout is JSON with `id` and `files`, one absolute path per artifact the task has. Record the output shape here on the first passing run.
- **Proof.** Quote the records from `commands.jsonl`. Name them `ai-video-download / <step>`.
- **Cleanup.** Run `plv cleanup`. It removes the `downloads` directory of the run.

## Gotchas

- An expired task still returns non-null paths, and each of them answers 404. Status 50 means expired. It does not mean finished.
- The statuses are 5 draft, 10 waiting, 15 processing, 20 success, 30 failed and 50 expired.
- A download writes to a temporary name and renames on success, so a failed download leaves no partial file.
- Overwriting an existing file needs `--force` or the global `--yes`.
- The file name is `<video name>-<video|subtitle|cover><extension>`, and the extension comes from the URL. A subtitle whose URL has no extension gets none.
