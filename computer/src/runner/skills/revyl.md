---
name: revyl
description: "Revyl cloud devices and Macs from a session: start an iOS or Android device or a web browser to test the app you are changing, start a cloud Mac (ephemeral, or persistent so its disk survives a stop and a later thread can start it again), drive and screenshot them, keep a persistent Mac for the team under a name, and stop everything you started. Read it before any revyl command."
---

# Revyl devices and Macs

The `revyl` CLI is installed in every session. It reaches Revyl with `$REVYL_API_KEY`, a secret this computer's people set; nothing else is needed. Start a device or a Mac only when the person asks for one or the task is to test something on one: each uses their organization's device time.

## Credentials

- If `$REVYL_API_KEY` is empty, call `request_secret` for `REVYL_API_KEY` (an API key from the Revyl dashboard's settings) and wait for it. Suggest the "Just me" or workspace scope so later threads have it too.
- Never print the key, pass it on a command line, write it to a file or ask for it in a message. `revyl` reads it from the environment by itself.

## Which ids you may touch

The organization's Revyl lists show other people's devices and Macs. Only ever act (drive, stop, start, snapshot, delete) on an id that:

1. a create or start in this session returned,
2. a `REVYL_MAC_<NAME>` variable names (`env | grep '^REVYL_MAC_'`), or
3. the person gave you in this thread.

Never pick an id out of `revyl computer list` or `revyl device list` because it looks idle or right. When unsure, ask.

## Devices: test the app on iOS, Android or web

1. Find the app: `revyl app list --json`, and match the name the person used. When several match, ask which.
2. Start it, never opening a browser (there is none): `revyl device start --platform ios --app-id <app> --computer none --no-open --json` (`android` or `web` likewise). Record the session id it returns, and pass `--session-id <id>` to every later command.
3. See the screen: `revyl device screenshot --session-id <id> --out shot.png`, then read `shot.png` and look at it before saying what is on screen. Post it with `send_file` when the person should see it.
4. Act with `revyl device tap|type|swipe|key|navigate --session-id <id> ...` (`--target "the Sign in button"` or `--x/--y` in screenshot pixels), or one plain-language step with `revyl device instruction` and a check with `revyl device validation`. Screenshot again after each action that matters.
5. Stop it when done: `revyl device stop --session-id <id>`. A stop that reports `stopped: false` is run again.

The JSON from `device start` has a viewer link the person can open to watch; give it to them as a link, it needs their Revyl sign-in.

## Macs

`revyl computer --help` lists every command. A Mac is ephemeral by default: its disk is gone once it stops.

- Ephemeral: `revyl computer create --wait --wait-timeout 10m --json`. `--timeout` is the Mac's lifetime (2h by default, 24h at most), not how long `--wait` waits.
- Persistent: add `--persistent`. It keeps one `computer_id` for life; a stop saves its whole disk (files, installs), and a later start is a cold boot from that disk (memory and running apps do not survive).
- Run a program: `revyl computer exec <id> -- <program> <args...>`. It runs in `/Users/computer/workspace`; Terminal's home is `/Users/computer`.
- Files: `revyl computer files write <id> <path> --from <local file or ->` and `revyl computer files read <id> <path>`, paths relative to `/Users/computer/workspace`.
- Screen: `revyl computer screenshot <id> --out mac.png` (read it before describing it), `click`, `type`, `key`, `scroll`; prefer keyboard input and `exec` checks over clicks on small targets.
- Stop: `revyl computer stop <id> --wait`. On a persistent Mac, `--wait` returns once the disk is saved; never report it kept before that.
- Start a stopped persistent Mac again: `revyl computer start <id> --wait`. Within about a minute of a stop whose save is still only on its Mac, start answers 409 `run_conflict`: wait 30 seconds and try again, up to 4 times.
- Read a persistent Mac's state from `revyl computer get <id> --json` under `.persistent`: `.persistent.state` is the computer's (`running`, `stopped`, ...), `.persistent.saved_at` when its disk was last saved, and `.persistent.durable` whether that save has been copied off its Mac. The top-level `state` and `failure_reason` describe only its current run: a failed start can show `state: failed` while `.persistent.state` is `stopped` with its disk intact.
- Snapshot (a named copy of a stopped persistent Mac's disk that `create --from-snapshot <name>` starts new Macs from): `revyl computer snapshot save <id> --name <name>`.
- `revyl computer delete <id> --yes` deletes a persistent Mac and its saved disk for good: only when the person asks.

### Keeping a persistent Mac for the team

A persistent Mac itself has no name in Revyl (only its snapshots do), so this computer keeps the live Mac's `computer_id` as a variable. After creating a persistent Mac someone wants to keep, give them the line to send in the thread, for example:

`!var REVYL_MAC_DESIGN <computer_id> workspace`

(`me` instead of `workspace` keeps it for their own threads only.) From then on every session has `$REVYL_MAC_DESIGN`: start it with `revyl computer start "$REVYL_MAC_DESIGN" --wait`, and stop it with `--wait` when the work is done. When asked which Macs the team has, list the `REVYL_MAC_` variables and check each with `revyl computer get <id> --json` (its `.persistent.state`).

For a restore point, stop the Mac with `--wait` and save a named snapshot (`revyl computer snapshot save <id> --name <name>`, names are unique in the organization). `revyl computer create --from-snapshot <name> --wait --wait-timeout 10m --json` starts a new persistent Mac, with a new id, from that save; it does not reopen the same Mac.

## Before you finish

Stop every device and Mac you started in this session, persistent Macs with `stop --wait`, and say in your reply which ones you stopped and which persistent Mac ids are kept. A Mac or device left running bills until its lifetime ends.

## Pitfalls

- Creating, starting and stopping a Mac with `--wait`, and starting a device, take minutes: run them in the foreground with a 10-minute timeout, never in the background, where a parked session would lose them.
- A persistent Mac needs a paid Revyl plan: `persistent_computers_not_enabled` means say so, and offer an ephemeral Mac.
- Never retry a start refused for billing or quota; tell the person what Revyl said.
- To prove something survived a stop, read it in a command after the start, never from what you wrote before it.
- `revyl device` keeps a local session index in the current directory; `--session-id` makes every command independent of it.
