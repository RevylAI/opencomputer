---
name: revyl
requires-env: REVYL_API_KEY
description: "Revyl cloud devices and Macs from a session: start an iOS or Android device or a web browser to test the app you are changing, look at its screen and tap, type and swipe on it; start a cloud Mac (ephemeral, or persistent so its disk survives a stop and a later thread can start it again), build on it and drive its desktop; upload a new build and verify it; keep a persistent Mac for the team under a name; and stop everything you started. Read it before any revyl command."
---

# Revyl devices and Macs

The `revyl` CLI is installed in every session. It reaches Revyl with `$REVYL_API_KEY`, a secret this computer's people set; nothing else is needed. This skill is only here while that secret is set. Start a device or a Mac only when the person asks for one or the task is to test something on one: each uses their organization's device time.

## Credentials

- If `$REVYL_API_KEY` is empty, call `request_secret` for `REVYL_API_KEY` (an API key from the Revyl dashboard's settings) and wait for it. Suggest the "Just me" or workspace scope so later threads have it too.
- Never print the key, pass it on a command line, write it to a file, show it in a screenshot or ask for it in a message. `revyl` reads it from the environment by itself.

## Which ids you may touch

The organization's Revyl lists show other people's devices and Macs. Only ever act (drive, stop, start, snapshot, delete) on an id that:

1. a create or start in this session returned,
2. a `REVYL_MAC_<NAME>` variable names (`env | grep '^REVYL_MAC_'`), or
3. the person gave you in this thread.

Never pick an id out of `revyl computer list` or `revyl device list` because it looks idle or right. When unsure, ask.

## Devices: test the app on iOS, Android or web

1. Find the app: `revyl app list --json`, and match the name the person used. When several match, ask which.
2. Before starting anything for an app whose dev loop runs on a team Mac (a `REVYL_MAC_<NAME>`), check whether phones are already up on that loop (step 2 of Hot reload below). When they are, use those phones for the check, from the first tap, instead of starting new devices: the person is watching them. Otherwise start it, never opening a browser (there is none): `revyl device start --platform ios --app-id <app> --computer none --no-open --json` (`android` or `web` likewise; `--build-version-id <build>` for one exact build). Record the session id and the viewer link it returns, and pass `--session-id <id>` to every later command. Start the iOS and Android devices of one check in parallel in one command: `revyl device start ... > ios.json & revyl device start ... > android.json & wait`; never poll for them with `pgrep -f`, which matches its own command line.
3. Look at the screen: `revyl device screenshot --session-id <id> --out ios-1.png`, then read the PNG yourself before you say what is on it or decide where to tap. Post the ones that show the person something (the state you found, the bug, the fix) with `send_file`.
4. Act like a person would: `revyl device tap --session-id <id> --target "the Add to cart button"` (or `--x/--y` in the screenshot's pixels), `revyl device type --session-id <id> --target "the email field" --text "..."`, `revyl device swipe --session-id <id> --direction up`. Take a screenshot after each action that matters and read it: that is how you know the action worked. Typing is never retried blindly: if a type command fails or times out, screenshot first, it may have been typed.
5. Stop it when done: `revyl device stop --session-id <id>`. A stop that reports `stopped: false` is run again.

The JSON from `device start` has a viewer link where the person can watch the device live; it needs their Revyl sign-in.

### Report a check with a card

End a device check with one `post_card` while the devices are still running, then stop them (phones on a dev loop stay up; see Hot reload below): a table with a row per device and at most four columns so it fits a Slack thread (for example device, what you saw, the numbers that matter, pass or fail), and a `LinkButton` per device opening its viewer link, labelled like "Watch iPhone live". Post the key screenshots with `send_file` just before it. A card with numbers to compare (prices, counts, timings) puts them side by side in the table.

## Macs

`revyl computer --help` lists every command. A Mac is ephemeral by default: its disk is gone once it stops.

- Ephemeral: `revyl computer create --wait --wait-timeout 10m --json`. `--timeout` is the Mac's lifetime (2h by default, 24h at most), not how long `--wait` waits; a lifetime can't be extended.
- Persistent: add `--persistent`. It keeps one `computer_id` for life; a stop saves its whole disk (files, installs, build caches), and a later start is a cold boot from that disk (memory and running apps do not survive). It is a preview Revyl turns on per organization: `persistent_computers_not_enabled` means say so, and offer an ephemeral Mac.
- Run a program: `revyl computer exec <id> --timeout 30m -- /bin/bash -lc '<command>'`. It runs in `/Users/computer/workspace`; Terminal's home is `/Users/computer`.
- Files: `revyl computer files write <id> <path> --from <local file or ->` and `revyl computer files read <id> <path>`, paths relative to `/Users/computer/workspace`.
- Its desktop: `revyl computer screenshot <id> --out mac.png` (read it before describing it), then `click`, `type`, `key` and `scroll` like a person at the Mac; prefer keyboard input and `exec` checks over clicks on small targets. Typing and key presses are never retried blindly: when one fails or times out, screenshot first.
- Stop: `revyl computer stop <id> --wait`. On a persistent Mac, `--wait` returns once the disk is saved; never report it kept before that.
- Start a stopped persistent Mac again: `revyl computer start <id> --wait`. Within about a minute of a stop whose save is still only on its Mac, start answers 409 `run_conflict`: wait 30 seconds and try again, up to 4 times. Don't retry `saved_disk_unavailable` or `saved_disk_expired`; report them.
- Read a persistent Mac's state from `revyl computer get <id> --json` under `.persistent`: `.persistent.state` is the computer's (`running`, `stopping`, `stopped`, `starting`), `.persistent.saved_at` when its disk was last saved, and `.persistent.durable` whether that save has been copied off its Mac. The top-level `state` and `failure_reason` describe only its current run: a failed start can show `state: failed` while `.persistent.state` is `stopped` with its disk intact.
- Snapshot (a named copy of a stopped persistent Mac's disk that `create --from-snapshot <name>` starts new Macs from, with a new id): `revyl computer snapshot save <id> --name <name>` once the stop is confirmed; when it answers `saved_disk_not_durable`, wait until `.persistent.durable` is true (a few minutes) and save again.
- `revyl computer delete <id> --yes` deletes a persistent Mac and its saved disk for good: only when the person asks.

### Build on a Mac, then test the build on devices

A Mac has Xcode, iOS simulators, Homebrew and Node. To test a change on devices:

1. Build on the Mac with one foreground `exec --timeout 30m` per platform (a warm rebuild takes a few minutes; never `nohup` or `&` it and poll): an iOS simulator `.app` zipped with `ditto -c -k --keepParent <App>.app <App>.app.zip`, or an Android `.apk`.
2. Upload it from the Mac itself, never by copying it to this session (`files read` and `exec` output are capped, so a build would take hundreds of chunks): `revyl computer exec <id> --env REVYL_API_KEY --timeout 20m -- /bin/bash -lc 'revyl build upload --file <artifact> --app <app> --platform ios --branch <branch> --json'`. `--env REVYL_API_KEY` hands the Mac the key for that one command without printing it. Upload iOS and Android one after the other (a Mac runs one command at a time). Require `.success` and keep each build id. Use a branch named for the change so nobody's default build moves, and don't pass `--pin` unless the person asks.
3. Start devices on that exact build with `--build-version-id <build>` and run the same check as before.

While you work on a Mac, show the person the Mac too: open what you changed where they can see it (for example `exec -- open -a TextEdit <file>` or the build running in Terminal), take `revyl computer screenshot`, read it, and post it with `send_file` once, before the device results.

### Hot reload: phones on a dev loop running on the Mac

When a persistent Mac holds the app's source with Revyl dev config (`.revyl/config.yaml`) and a dev build on a Revyl branch, open the phones through `revyl dev` on that Mac instead of `revyl device start`. A code change on the Mac then reaches both phones in seconds, with no build or upload. Below, `$MAC` is that Mac's id (from its `REVYL_MAC_<NAME>`), `<project>` the source folder under `~/workspace`, and `<branch>` the dev build's branch; ask the person when you don't know them.

1. Find the Mac's current run: `RUN=$(revyl computer get "$MAC" --json | jq -r .persistent.run_session_id)`. The iPhone runs inside the Mac and needs this run id, not the computer id.
2. Check for loops already running first: `revyl computer exec "$MAC" --env REVYL_API_KEY --cwd <project> -- /bin/bash -lc 'revyl dev status --json; revyl dev status --context android --json'`. When a loop already has a `session_id`, reuse it: don't start another (the Mac holds one iPhone at a time, so a second iOS start is refused). Screenshot its phone first; it may already show the app. Start only the loops that are missing.
3. Start the missing loops in one exec, in parallel:
   `revyl computer exec "$MAC" --env REVYL_API_KEY --timeout 15m --cwd <project> -- /bin/bash -lc "revyl dev start --platform ios --computer $RUN --no-build --branch <branch> --detach --json --no-open --timeout 1800 > /tmp/ios.json 2>&1 & revyl dev start --platform android --computer none --context android --port 8082 --no-build --branch <branch> --detach --json --no-open --timeout 1800 > /tmp/android.json 2>&1 & wait; cat /tmp/ios.json /tmp/android.json"`
   Each JSON has `session_id`; drive the phones with `--session-id` as usual. Android is ready in about a minute; the iPhone inside the Mac can take up to 10 minutes, and its `--detach` gives up after 5 with a timeout while the loop keeps provisioning. On that timeout don't start it again: run the iOS `revyl dev status --json` every 30 seconds until it shows a `session_id`.
4. As soon as they are up, before you tap anything, post a small card with two buttons so people can watch: "Watch the Mac + iPhone live" opening `https://app.revyl.ai/sessions/$RUN` (the Mac's desktop, with the iPhone on it) and "Watch Android live" opening the Android `viewer_url`.
5. A dev build opens Expo's developer-menu sheet on first launch: tap its Continue button (on iOS, close the sheet with its X if it stays). If Android shows the dev launcher's "Development servers" screen, open the loop's deep link with `revyl device navigate --session-id <android> --url <deep_link_url>`, reading `deep_link_url` from `revyl dev status --context android --json` run on the Mac.
6. Leave the phones and loops running when you finish a check that came from a dev loop: the person usually follows up with a fix. Say they are still up.
7. A fix is an edit on the Mac (`exec` with `sed`, or `files write`). Saving the file is the rebuild: Fast Refresh updates both phones within seconds, often on the screen they are already showing. Never run xcodebuild, gradle or an upload for a JS-only change. Screenshot both phones a few seconds after the edit, and re-run the flow only if the screen didn't change. Do the edit where the person can watch it on the Mac's screen: when the Mac has VS Code (`command -v code`), first jump its open window to the line you will change with `code -r -g <file>:<line>` from the project folder, then edit the file; the editor reloads it and shows the new code. Without VS Code, show it after the edit with `git diff > /tmp/fix.diff && open -a TextEdit /tmp/fix.diff`.
8. When the fix is verified and its card is posted, stop the loops and their phones: `revyl computer exec "$MAC" --env REVYL_API_KEY --cwd <project> -- /bin/bash -lc 'revyl dev stop --all'`, then confirm with `revyl device list --json` that neither session is left.

### Keeping a persistent Mac for the team

A persistent Mac itself has no name in Revyl (only its snapshots do), so this computer keeps the live Mac's `computer_id` as a variable. After creating a persistent Mac someone wants to keep, give them the line to send in the thread, for example:

`!var REVYL_MAC_DESIGN <computer_id> workspace`

(`me` instead of `workspace` keeps it for their own threads only.) From then on every session has `$REVYL_MAC_DESIGN`: start it with `revyl computer start "$REVYL_MAC_DESIGN" --wait`, and stop it with `--wait` when the work is done. When asked which Macs the team has, list the `REVYL_MAC_` variables and check each with `revyl computer get <id> --json` (its `.persistent.state`).

## Before you finish

Stop every device and Mac you started in this session, persistent Macs with `stop --wait`, and say in your reply which ones you stopped and which persistent Mac ids are kept. If a session ends before that, Revyl stops a Mac at the end of its lifetime (a persistent one saves its disk then) and a device after it sits idle; don't rely on it.

## Pitfalls

- Creating, starting and stopping a Mac with `--wait`, starting a device, and long builds take minutes: run them in the foreground with a long enough timeout, never in the background, where a parked session would lose them.
- Never retry a start refused for billing or quota (`computer_not_enabled`, `computer_limit`, a concurrency limit); tell the person what Revyl said. `run_closed` means the Mac's lifetime ended or it was stopped: start a new one, or start the persistent one again.
- To prove something survived a stop, read it in a command after the start, never from what you wrote before it.
- `revyl device` keeps a local session index in the current directory; `--session-id` makes every command independent of it.
