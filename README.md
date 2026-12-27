# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

Gizmo is Nira's Discord bot for saving resources, sharing GitHub projects and
submitting desktop screenshots to the community website.

## Using Gizmo

Save links with `/resource add`, reply to a message with `@Gizmo`, or choose
**Apps > Save Resource**. Notebooks are private and specific to each server.

| Command | Description |
| --- | --- |
| `/resource add link:<URL>` | Save a link (optional title). |
| `/resource list` | List saved links and IDs (`page:2` for the next page). |
| `/resource remove id:<ID>` | Remove a saved link. |
| `/resource clear confirm:true` | Clear your notebook. |

- **Projects:** include a public GitHub repository in the first forum message
  and apply **Allow preview**.
- **Ricelands:** attach a desktop screenshot (PNG, JPEG, WebP or GIF, up to
  8 MiB). Spoilers are ignored; the preview tag depends on server settings.
- **`/refresh`:** the server owner can check for missing website entries.

Website submissions go through moderator-reviewed pull requests. Use
**No preview** to opt out or request removal; do not apply both preview tags.

## Setup

Install [Node.js](https://nodejs.org/) 22.19 or newer and Git:

```sh
git clone https://github.com/nira-community/gizmo.git
cd gizmo
npm ci
```

1. Create a [Discord application](https://discord.com/developers/applications),
   copy its token and public key, and enable **Message Content Intent**.
2. Invite the bot with `bot` and `applications.commands` scopes. Allow viewing
   channels, reading message history, and sending messages in channels and
   threads. Create the two preview tags in your forums.
3. Create and install a GitHub App on the website repository. Grant read/write
   access to Contents and Pull requests, and read-only Metadata access. Save
   its private key as `app-key.pem` and copy its App ID.
4. Copy [`.env.example`](.env.example) to `.env` and fill in the credentials,
   repository and forum IDs. The projects forum is required; Ricelands is optional.
   Never commit secrets or private keys.

The website reads records from `www/data/projects`, `www/data/ricelands` and
screenshots from `www/assets/ricelands`. Set `RICELANDS_REQUIRE_PREVIEW_TAG=false`
to allow Ricelands submissions without **Allow preview**.

### Run locally

```sh
npm run register:commands
npm start
```

Remove the Discord interactions endpoint when switching from Cloudflare to local
hosting. Use a separate Discord application for local development alongside production.

### Deploy to Cloudflare

For the first [Cloudflare](https://dash.cloudflare.com/) deployment:

```sh
npx wrangler login
npx wrangler kv namespace create STATE
```

Update the Worker name, KV namespace ID and `vars` in [`wrangler.jsonc`](wrangler.jsonc).
Keep the bindings and Durable Object migration intact, then add the secrets:

```sh
npx wrangler secret put DISCORD_TOKEN
npx wrangler secret put DISCORD_PUBLIC_KEY
npx wrangler secret put GITHUB_APP_KEY < app-key.pem
```

On PowerShell, use
`Get-Content -Raw app-key.pem | npx wrangler secret put GITHUB_APP_KEY`.

Run `npx wrangler deploy`, set the Discord **Interactions Endpoint URL** to
the Worker URL plus `/interactions`, then run `npm run register:commands`.

- **Update:** `npm ci`, then `npx wrangler deploy` using the existing bindings.
- **Commands:** register again when command definitions change.
- **Logs:** `npx wrangler tail`; for missing mentions, check Message Content
  Intent and channel permissions.

## Development

- [`src/features/`](src/features/): notebooks, project previews and Ricelands.
- [`src/core/`](src/core/): Discord/GitHub APIs, configuration and records.
- [`cloudflare/`](cloudflare/): Worker, Discord gateway and scheduled jobs.

Local notebooks use `.resource-notebooks/`; Cloudflare uses Durable Objects
and KV for synchronization. Legacy KV notebooks migrate on first access.

The Worker checks one post at most every three minutes, using up to 480 of
the free plan's 1,000 daily KV list operations for refresh polling. Daily
quotas reset at midnight UTC. Large refresh jobs take longer.

Tests are optional (`npm test` or manual GitHub Actions). Pushes and pull
requests only check the Worker bundle (`npx wrangler deploy --dry-run`).

## Other information

[AI declaration](AI-DECLARATION.md) · [Privacy policy](docs/privacy.md) ·
[Terms and conditions](docs/terms.md) · [MIT license](LICENSE)
