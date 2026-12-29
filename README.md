# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

Gizmo is Nira’s Discord bot for saving links and submitting projects and
desktop screenshots to the community website.

## Private notebooks

Each server has its own notebook for you. Save links from a message with
**Apps → Save Resource** or reply with `@Gizmo`. Mention confirmations
appear in the channel. Command replies are private.

| Command | Action |
| --- | --- |
| `/resource add link:<URL>` | Save a link with an optional title. |
| `/resource list` | Show five links per page with their IDs. Use `page:2` for more. |
| `/resource remove id:<ID>` | Delete one link. |
| `/resource clear confirm:true` | Delete all links in this server’s notebook. |

## Website submissions

Put the following in the first message of your forum post.

- In **Projects**, link a public GitHub repository and apply **Allow preview**.
- In **Ricelands**, attach a PNG, JPEG, WebP or GIF up to 8 MiB without a
  spoiler tag. Some servers require **Allow preview**. Submissions include
  your display name and a link to the post.

Gizmo opens a GitHub pull request for moderator review. Use **No preview**
to opt out or request removal. Posts with both preview tags are skipped.

Server owners can run `/refresh` to check for missing entries. Rejected
submissions stay closed during refresh.

## Run locally

Use Node.js 22.19 or newer. Copy [`.env.example`](.env.example) to `.env`,
fill in the Discord and GitHub settings, then run `npm ci` and `npm start`.
Run `npm test` for offline checks.

[Privacy](docs/privacy.md) · [Terms](docs/terms.md) ·
[MIT license](LICENSE) · [AI declaration](AI-DECLARATION.md)
