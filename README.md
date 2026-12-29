# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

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
apply both preview tags to the same post. Gizmo skips posts with conflicting
tags. For projects, Gizmo only requests removal of links it can trace to
that post's merged pull requests.

The server owner can run `/refresh` and choose Projects, Ricelands or Both
to check for missing entries. A refresh leaves rejected submissions closed.
Changing the submission or its tags can trigger a new review.

## Development

Use Node.js 22.19 or newer and run `npm ci`. Run `npm test` for the offline
regression suite. To check the Worker bundle locally, run
`npx --no-install wrangler deploy --dry-run`.

- `src/features/` contains the notebook, project, and Ricelands logic.
- `src/core/submissions.js` handles GitHub review decisions and publishing.
- `src/index.js` starts the local Discord client with `npm start` after you
  configure `.env` using `.env.example`. Local notebooks live in
  `.resource-notebooks/`.
- `cloudflare/worker.mjs` handles hosted interactions and scheduled syncs.
  The Resource Gateway stores notebooks in Durable Object storage and
  imports legacy KV entries on first use.

## Other information

[AI declaration](AI-DECLARATION.md) · [Privacy policy](docs/privacy.md) ·
[Terms and conditions](docs/terms.md) · [MIT license](LICENSE)
