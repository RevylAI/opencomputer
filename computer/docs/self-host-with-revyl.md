# Self-host the Slack agent with Revyl devices

This fork's Slack agent (`computer/`) runs a Claude Code session per Slack
thread. With a Revyl API key, every session can also start Revyl cloud devices
(iOS, Android) and cloud Macs, drive them, and read their screenshots. You
@mention the bot with a task, and it replies in the thread.

This page covers the one-machine setup: one process on one host, no database.
For a team deployment (gateway, host VMs), see
[Running it for a team](../README.md#running-it-for-a-team); the Revyl part
works the same there, with the key set by `!secret REVYL_API_KEY`.

## What you need

- **A host.** Linux or macOS with Node 24 and git. A small cloud VM is fine.
  Sessions run on this host as your user, in `bypassPermissions` mode by
  default, so use a machine you're happy for the agent to change.
- **A Slack workspace where you can create apps.** Some agent features (the
  agent view, code channels) need a paid Slack plan; without them the bot logs
  a warning and works without them.
- **A public HTTPS URL for the host.** Install [ngrok](https://ngrok.com/) and
  sign in, or run your own tunnel and set `PUBLIC_URL` (for example
  `cloudflared tunnel --url http://localhost:3170`).
- **A model credential.** `ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`
  (from `claude setup-token`), or a Claude Code login on the host.
- **A Revyl organization and API key** from your Revyl dashboard.
- **No database.** Session state lives in `computer/state.json`, and Slack
  credentials in `computer/.env`.

## Set it up

1. Install the agent:

   ```sh
   git clone https://github.com/RevylAI/opencomputer
   cd opencomputer/computer
   npm install
   ```

2. Install the Revyl CLI on the host. Sessions run here, so they use this
   copy. The installer puts it in `~/.revyl/bin` and adds that to your shell's
   `PATH`; open a new shell before you continue.

   ```sh
   curl -fsSL https://revyl.com/install.sh | sh
   revyl version
   ```

3. Put the keys in `computer/.env` (or export them in the shell that starts
   the bot; the environment wins over the file):

   ```sh
   REVYL_API_KEY=...
   ANTHROPIC_API_KEY=...            # or CLAUDE_CODE_OAUTH_TOKEN=...
   SECRETS=REVYL_API_KEY,ANTHROPIC_API_KEY
   SLACK_APP_NAME=Computer          # the name you @mention
   # PUBLIC_URL=https://...         # only if you run your own tunnel
   ```

   Every name in `SECRETS` is given to each session and redacted from
   everything the bot posts. `SECRETS` defaults to `REVYL_API_KEY` alone, so
   list the key again when you add your model credential.

4. Start it:

   ```sh
   npm start
   ```

   The first run opens api.slack.com/apps and asks for a configuration
   **Refresh Token** (Your App Configuration Tokens → Generate Token → pick the
   workspace). It creates the Slack app, points it at your tunnel and opens
   `<tunnel>/slack/install`; click **Allow**. Later runs reuse `.env`.

5. In Slack, invite the bot to a channel (`/invite @Computer`) and mention it
   with a task, or DM it:

   > @Computer start an iOS simulator, open Settings and send me a screenshot

   Reply in the thread to steer it. `!stop` stops a turn, and
   `!mode default` makes it ask before each tool runs.

## Persistent Macs

A Mac created with `revyl computer create --persistent` keeps one id. Stopping
it saves its disk, and any later thread can start it again. To let every
session find it, add its id to the host's environment and restart the bot:

```sh
REVYL_MAC_BUILD=<computer_id>
```

Each `REVYL_MAC_<NAME>` becomes a variable in every session, and the agent
treats it as a Mac it may start and stop. It won't touch other Macs in your
Revyl organization.

## Limits

- **Macs must be on for your Revyl organization.** On the Free plan,
  `revyl computer create` answers `computer_not_enabled` until a card is
  added; Pro includes them. A Mac runs for two hours unless it's created with
  a longer `--timeout` (up to 24 hours), and it uses your compute credits.
- **Persistent Macs are a preview.** Revyl turns them on per organization.
  Without it, a persistent create answers `persistent_computers_not_enabled`,
  and the agent offers an ephemeral Mac instead.
- **The agent sees stills, not a live stream.** It reads the screenshots the
  Revyl CLI saves, so it knows what is on the screen after each step, and it can
  post them to the thread. People can watch a device live from the viewer
  link the agent posts, which needs their Revyl sign-in.
- **One machine, one trust boundary.** Every session runs on the host and
  shares its keys. For per-person isolation, use the team deployment.
