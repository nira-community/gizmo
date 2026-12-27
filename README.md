# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/?%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

Gizmo is a Discord bot for the Nira community. It lets members keep a personal
notebook of useful links and submit their projects and desktop screenshots to
the community website without having to open a pull request themselves.

## Using Gizmo

You can save a resource by running `/resource add`, replying to a message with
`@Gizmo`, or choosing **Apps > Save Resource** from its message menu. Your
notebook is private to you within the current server, and slash-command
replies are visible only to you.

| Command | Description |
| --- | --- |
| `/resource add link:<URL>` | Save a link with an optional title. |
| `/resource list` | View saved links and their short IDs. Use `page:2` for the next page. |
| `/resource remove id:<ID>` | Remove a link by its displayed ID. |
| `/resource clear confirm:true` | Clear your notebook. |

Gizmo prevents duplicate links and shows up to five resources per page.

To share a project, create a post in the projects forum, include a public
GitHub repository link in the first message, and apply **Allow preview**.
Gizmo opens a pull request for the moderators to review.

Ricelands works much the same way, except the first message should contain
a desktop screenshot. PNG, JPEG, WebP and GIF images up to 8 MiB are supported;
spoiler attachments are ignored. The submission includes your display name and
a link to the original post. Depending on the server's configuration,
Ricelands may also require **Allow preview**.

Use **No preview** to opt out or request removal of an existing entry. Do not
apply both preview tags to the same post. The server owner can run
`/refresh` and choose Projects, Ricelands or Both to check for missing entries.

## Setup

Install [Node.js](https://nodejs.org/) 22.19 or newer and Git:

```sh
git clone https://github.com/nira-community/gizmo.git
cd gizmo
npm ci
```

### Discord and GitHub

1. Create an application in the [Discord Developer Portal](https://discord.com/developers/applications).
   Copy its bot token and public key, and enable **Message Content Intent**.
2. Invite the bot using the `bot` and `applications.commands` scopes. It needs
   permission to view channels, read message history, send messages and send
   messages in threads.
3. Copy the forum channel IDs and create the **Allow preview** and **No preview**
   tags in the relevant forums.
4. Create a GitHub App with read and write access to **Contents** and **Pull
   requests**, and read-only **Metadata** access. Install it on your website
   repository, copy its App ID, and save its private key as `app-key.pem`.

The website must be able to read records in `www/data/projects` and
`www/data/ricelands`, and screenshots in `www/assets/ricelands`.

Copy [`.env.example`](.env.example) to `.env` and fill in your credentials.
The template includes the repository, target branch and forum channel IDs.
`FORUM_CHANNEL_ID` is required; `RICELANDS_FORUM_CHANNEL_ID` is optional.
Set `RICELANDS_REQUIRE_PREVIEW_TAG` to `false` if Ricelands submissions should
not require the preview tag. Never commit tokens, private keys or the `.env` file.

### Run locally

```sh
npm run register:commands
npm start
```

If you are switching from the Worker to the local bot, remove the Discord
application's interactions endpoint first. Use a separate Discord application
for development if the production bot is still running.

### Deploy to Cloudflare

To keep the bot running while your computer is offline, use [Cloudflare Workers](https://dash.cloudflare.com/).
For the first deployment, sign in and create a KV namespace:

```sh
npx wrangler login
npx wrangler kv namespace create STATE
```

Update the Worker name, KV namespace ID and `vars` in
[`wrangler.jsonc`](wrangler.jsonc). Keep the binding names and Durable Object
migration intact. Add the credentials as secrets:

```sh
npx wrangler secret put DISCORD_TOKEN
npx wrangler secret put DISCORD_PUBLIC_KEY
npx wrangler secret put GITHUB_APP_KEY < app-key.pem
```

On PowerShell, replace the last command with
`Get-Content -Raw app-key.pem | npx wrangler secret put GITHUB_APP_KEY`.

Run `npx wrangler deploy`, then set the **Interactions Endpoint URL** in the
Discord Developer Portal to the deployed Worker URL followed by
`/interactions`. Run `npm run register:commands` using the local `.env` file.

For later updates, run `npm ci` and `npx wrangler deploy` without changing
the Worker name or storage bindings. Register commands again only when their
definitions change. Use `npx wrangler tail` to inspect production errors. If
tagged replies are ignored, check Message Content Intent and channel permissions.

## Development

The local bot and Cloudflare Worker share the code in
[`src/features/`](src/features/). Each feature handles its own commands or
forum synchronization, while [`src/core/`](src/core/) contains the Discord
and GitHub integrations, configuration and website record handling.

The local bot uses discord.js and stores notebooks in `.resource-notebooks/`.
The [Worker](cloudflare/) handles Discord interactions, uses a Durable Object
for notebooks and the gateway, and stores synchronization progress in KV.
Older notebook entries are imported from legacy KV on first access.
Local and Cloudflare notebooks are stored separately.

The Worker checks at most one forum post every three minutes, rotating between
forums and alternating changed tags with regular checks. This limits scheduled
refresh-queue list operations to 480 per day, leaving room within the free KV
allowance of 1,000 daily list operations. Large forums and refresh jobs may
take longer. If Gizmo reaches a Cloudflare limit, check the affected quota in
the dashboard; daily KV quotas reset at midnight UTC.

Tests are optional. Run `npm test` locally or select the test option when
manually starting the **Quality checks** GitHub Actions workflow. Pushes and
pull requests only check the Worker bundle, which you can also check locally
using `npx wrangler deploy --dry-run`.

The [Google JavaScript Style Guide](https://google.github.io/styleguide/jsguide.html)
is a useful reference, but formatting is flexible. Keep changes focused and
avoid disrupting existing notebook data or configuration.

## Other information

[AI declaration](AI-DECLARATION.md) · [Privacy policy](docs/privacy.md) ·
[Terms and conditions](docs/terms.md) · [MIT license](LICENSE)
