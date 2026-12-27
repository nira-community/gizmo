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
apply both preview tags to the same post. The server owner can run
`/refresh` and choose Projects, Ricelands or Both to check for missing entries.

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
