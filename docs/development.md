# Developer guide

This guide introduces the project structure for anyone who wants to contribute
to Gizmo.

## Project structure

| Location | Purpose |
| --- | --- |
| `src/index.js` | Starts the local discord.js bot. |
| `src/core/` | Shared configuration, Discord and GitHub APIs, command registration and website records. |
| `src/features/resources/` | Personal notebook commands, link handling and local storage. |
| `src/features/preview/` | Project preview synchronization. |
| `src/features/ricelands/` | Screenshot submissions and image handling. |
| `cloudflare/` | Worker entry point, interaction handling, gateway and scheduled jobs. |
| `wrangler.jsonc` | Production Worker configuration and storage bindings. |
| `eslint.config.js` | JavaScript style and code quality checks. |

## How Gizmo works

### Resource notebook

Discord sends a slash command, message menu action or tagged message. The
resource feature extracts or validates the links, then saves each one under the
server ID and the member's user ID. Both bot runtimes use the same notebook
command logic, with their own storage implementations.

- The local bot uses JSON files in `.resource-notebooks/`.
- The Worker uses Durable Object storage. Older notebook entries from KV are
  imported on first access.

Full resource IDs are derived from the URL to prevent duplicates. The notebook
displays a unique short prefix for easy removal, while storing the full ID.

### Website synchronization

Gizmo reads Discord forum posts and prepares JSON records and screenshots for
the website repository. It opens pull requests using the GitHub App. A
moderator can review each change before merging it.

The local bot reacts to Discord thread events and periodically checks forums.
The Worker checks a limited number of posts each minute. It prioritizes
changed tags during those checks and stores progress for owner refresh jobs
in KV so they can continue across invocations.

## Make a change

Create a branch, make your edits, and run the checks before submitting a pull
request.

```sh
git switch -c my-change
npm ci
npm run lint
npm test
```

To apply automatic formatting fixes:

```sh
npm run lint:fix
```

To check whether the Cloudflare Worker bundles successfully without deploying:

```sh
npx wrangler deploy --dry-run
```

## JavaScript style

Gizmo follows the [Google JavaScript Style Guide](https://google.github.io/styleguide/jsguide.html)
for its JavaScript ES modules. Use two-space indentation, single quotes,
semicolons, braces for control structures, and trailing commas in multiline
literals. Prefer descriptive names, `const` where possible and early returns
when they make the logic clearer. Wrap code at 80 columns, with exceptions
for long imports and URLs when appropriate.

ESLint checks the formatting and common mistakes. Add comments to explain
non-obvious behavior, especially when dealing with APIs or stored data.

## Before opening a pull request

- Run `npm run lint` and `npm test`, then check that the Worker bundles.
- Verify that resource commands and tagged replies still save and remove links
  for the correct member.
- Check that forum automation still opens eligible requests for moderator
  review.
- Keep changes focused on the requested feature and protect existing notebook
  data and configuration.

[Back to README](../README.md)
