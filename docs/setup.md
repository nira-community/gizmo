# Setup and deployment

This guide explains how to run Gizmo with your own Discord server and website
repository. You only need to configure the accounts once.

## 1. Install the project

Install [Node.js](https://nodejs.org/) 22.19 or newer and Git. Clone this
repository, enter the project directory and install the dependencies.

```sh
git clone https://github.com/nira-community/gizmo.git
cd gizmo
npm ci
```

Copy `.env.example` to a new file named `.env`. Fill in your own credentials
and IDs as you work through the next steps.

## 2. Create the Discord application

1. Open the [Discord Developer Portal](https://discord.com/developers/applications)
   and create an application called Gizmo (or a name of your choice).
2. On its **Bot** page, obtain the bot token and enable **Message Content
   Intent**.
3. On the **General Information** page, copy the application's public key.
4. Invite the bot to your server using the `bot` and `applications.commands`
   scopes. Give it permission to view channels, read message history, send
   messages and send messages in threads.
5. In Discord, enable **Developer Mode** in the advanced user settings. Copy
   the projects forum ID and, if needed, the Ricelands forum ID.

Create the **Allow preview** and **No preview** forum tags so members can
control their website submissions.

## 3. Create the GitHub App

Gizmo uses a GitHub App to open website pull requests for moderator review.

1. Create a GitHub App in your GitHub organization's developer settings.
2. Grant these repository permissions:
   - **Contents** (read and write).
   - **Pull requests** (read and write).
   - **Metadata** (read-only, automatically included).
3. Generate and download a private key. Save it as `app-key.pem` in your
   local project directory.
4. Install the GitHub App on your website repository and copy the App ID.

The website integration uses JSON files in `www/data/projects` and
`www/data/ricelands`, and screenshots under `www/assets/ricelands`. Your
website must support those records to display the submissions.

## 4. Configure the environment

Fill in these values in `.env` using the example file as a template.

| Variable | Value |
| --- | --- |
| `DISCORD_TOKEN` | Bot token from Discord. |
| `DISCORD_PUBLIC_KEY` | Application public key, required for cloud hosting. |
| `GITHUB_APP_ID` | GitHub App ID. |
| `GITHUB_APP_KEY_FILE` | Path to your downloaded PEM private key. |
| `GITHUB_REPO` | Website repository in `owner/repository` format. |
| `BASE_BRANCH` | Website branch to target (defaults to `main`). |
| `FORUM_CHANNEL_ID` | Projects forum ID. |
| `RICELANDS_FORUM_CHANNEL_ID` | Optional Ricelands forum ID. |
| `RICELANDS_REQUIRE_PREVIEW_TAG` | Set to `true` to require the preview tag for Ricelands. |

Keep `.env`, the bot token and the PEM file private. They are excluded from
Git by the project's `.gitignore`.

## 5. Run locally

The local bot uses discord.js to receive Discord events. It saves notebooks in
the `.resource-notebooks/` directory on your computer.

```sh
npm run register:commands
npm start
```

You should see the bot log in successfully. Try `/resource list` in your
configured server. Keep the terminal running while using the local bot.

If the same Discord application was previously configured with an interactions
endpoint, remove that endpoint in the Developer Portal before using the
local-only gateway mode. Use a separate test application for local development
while the production Worker is running.

## 6. Deploy to Cloudflare Workers

Use Cloudflare if you want Gizmo to run while your computer is offline. The
project already contains a `wrangler.jsonc` deployment configuration.

### First deployment to your own account

1. Create a [Cloudflare account](https://dash.cloudflare.com/) and sign in:

   ```sh
   npx wrangler login
   ```

2. Create a Workers KV namespace for the bot:

   ```sh
   npx wrangler kv namespace create STATE
   ```

3. Update the Worker name, the `STATE` namespace ID, and the values under
   `vars` in `wrangler.jsonc` for your own server and website. Keep the binding
   names and the existing Durable Object migration declaration.
4. Add the required Cloudflare secrets. Enter your own value at each prompt:

   ```sh
   npx wrangler secret put DISCORD_TOKEN
   npx wrangler secret put DISCORD_PUBLIC_KEY
   ```

   Upload your GitHub App private key as a multiline secret. On Bash:

   ```sh
   npx wrangler secret put GITHUB_APP_KEY < app-key.pem
   ```

   On PowerShell:

   ```powershell
   Get-Content -Raw app-key.pem | npx wrangler secret put GITHUB_APP_KEY
   ```

5. Build and deploy the Worker:

   ```sh
   npx wrangler deploy
   ```

6. Copy the Worker HTTPS URL from the deployment output. Set your Discord
   application's **Interactions Endpoint URL** to that URL followed by
   `/interactions`, and save the settings.
7. Register the Discord commands using the local `.env` file:

   ```sh
   npm run register:commands
   ```

The Worker runs every three minutes to check one forum post or process a
queued refresh, and to reconnect the Discord gateway if needed. Resource
commands and tagged messages are handled separately, without waiting for the
next forum check. Cloudflare KV stores synchronization state, and a Durable
Object stores personal notebooks and handles tagged messages. This is separate
from the local notebook files.

This schedule uses up to 480 KV refresh-queue list operations per day, leaving
room under the free plan's 1,000 daily list operations for notebook migrations
and other activity. Large forums and queued refreshes may take longer to check.
Other Workers and storage operations on the account also count toward their
respective Cloudflare limits.

### Update an existing deployment

When Gizmo is already set up in Cloudflare, use the existing Worker name,
namespace and bindings. Run:

```sh
npm ci
npx wrangler deploy
```

You can run `npm test` beforehand, but it is not required for deployment.

Run `npm run register:commands` whenever command definitions change. The
existing storage and secrets are retained by deployments to the same Worker.

## Troubleshooting

| Problem | What to check |
| --- | --- |
| Commands are missing | Check your bot invite scopes and run `npm run register:commands`. |
| Tagged replies are ignored | Check Message Content Intent and the bot's channel permissions. For a Worker, give the scheduled gateway connection a moment to start. |
| Discord shows an interaction failure | Check the `/interactions` URL, bot token and application public key. |
| No website pull request appears | Check the forum IDs, preview tags, GitHub App installation and permissions. |
| The Worker reports an error | Open the Cloudflare dashboard logs or run `npx wrangler tail`. |
| Cloudflare reports a usage limit | Check which quota was exceeded (KV lists, writes, Worker CPU, requests or Durable Objects) in the Cloudflare dashboard. KV daily quotas reset at midnight UTC. |

[Back to README](../README.md)
