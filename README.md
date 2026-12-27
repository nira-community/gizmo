# Gizmo

[![AI-DECLARATION: auto](https://img.shields.io/badge/䷼%20AI--DECLARATION-auto-ede9fe?labelColor=ede9fe)](https://ai-declaration.md)

A Discord utility bot for the Nira community that helps members save useful
resources and share community creations on the website.

## What Gizmo does

- **Resource notebook.** Save links from any Discord channel and organize your
  own private reading list.
- **Project previews.** Submit GitHub projects for moderator review before they
  appear on the community website.
- **Ricelands.** Submit desktop customization screenshots with attribution for
  moderator review.
- **Forum refresh.** Let the server owner check for missing website entries.

## Documentation

| Guide | Start here if you want to… |
| --- | --- |
| [Using Gizmo](docs/usage.md) | Save resources, use commands or submit a post. |
| [Setup and deployment](docs/setup.md) | Install your own bot and run it locally or on Cloudflare. |
| [Developer guide](docs/development.md) | Understand the code, make changes and run checks. |
| [AI declaration](AI-DECLARATION.md) | Understand AI involvement, maintainer responsibilities and verification results. |
| [Terms and conditions](docs/terms.md) | Understand the rules for using Gizmo. |
| [Privacy policy](docs/privacy.md) | Learn how Gizmo handles your data and how to request deletion. |

## Quick start for developers

Install [Node.js](https://nodejs.org/) 22.19 or newer, then run:

```sh
npm ci
```

Run `npm test` if you want to check for regressions. Testing is optional.

Follow the [setup guide](docs/setup.md) to configure Discord and GitHub before
starting Gizmo.

## License

[MIT](LICENSE)
