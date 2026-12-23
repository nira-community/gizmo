---
version: "0.1.2"
level: auto
processes:
  implementation: auto
  testing: assist
  review: assist
  documentation: assist
---

This format is based on [AI-DECLARATION.md](https://ai-declaration.md/en/0.1.2).

## Notes

- AI performed most of Gizmo's implementation and assisted with code review, testing and documentation at the maintainers' direction.
- Maintainers review the implementation and validate changes through repeated regression tests, concurrency tests and Worker build checks.
- Maintainers understand, own and manage the Cloudflare deployment, KV and Durable Object storage, configuration, and credentials. Production secrets are kept in maintainer-controlled environments outside Git.

## Verification

The [test suite](test/) and [ESLint configuration](eslint.config.js) are included in the repository. The [first CI run](https://github.com/nira-community/gizmo/actions/runs/51254383841) passed. The [quality-check workflow](https://github.com/nira-community/gizmo/actions/workflows/quality.yml) runs these checks on every push and pull request.

| Check | Initial local result |
| --- | --- |
| Regression suite | 8 tests passed in each of 5 runs (40 passed) |
| Notebook stress test | 400 concurrent submissions per run, 2,000 across 5 runs |
| Deduplication and isolation | 200 distinct saves and 200 duplicate submissions per run across 4 notebooks |
| JavaScript quality | ESLint passed with zero errors or warnings |
| Cloudflare Worker | Wrangler dry-run bundle succeeded |

The quality rules and formatting preferences are documented in the [developer guide](docs/development.md). Reproduce the checks with `npm run lint`, `npm test`, and `npx wrangler deploy --dry-run` from a clean checkout.

Tests cover signed interactions, failed Discord replies, notebook privacy, duplicate links, legacy deletion, moderation behavior, and concurrent requests. They use test credentials, mocked APIs and in-memory storage. The dry run checks the Worker bundle without deploying it.
