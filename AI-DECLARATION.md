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
- Maintainers review the implementation and may use regression tests, concurrency tests and Worker build checks to validate changes.
- Maintainers understand, own and manage the Cloudflare deployment, KV and Durable Object storage, configuration, and credentials. Production secrets are kept in maintainer-controlled environments outside Git.

## Verification

The optional [test suite](test/) is included in the repository. The [first CI run](https://github.com/nira-community/gizmo/actions/runs/51254383841) passed. The [quality-check workflow](https://github.com/nira-community/gizmo/actions/workflows/quality.yml) checks the Worker bundle on pushes and pull requests. The test suite can be run manually.

| Check | Initial local result |
| --- | --- |
| Regression suite | 8 tests passed in each of 5 runs (40 passed) |
| Notebook stress test | 400 concurrent submissions per run, 2,000 across 5 runs |
| Deduplication and isolation | 200 distinct saves and 200 duplicate submissions per run across 4 notebooks |
| Cloudflare Worker | Wrangler dry-run bundle succeeded |

Formatting preferences are documented in the [developer guide](docs/development.md). To run the optional checks locally, use `npm test` or `npx wrangler deploy --dry-run` from a clean checkout.

Tests cover signed interactions, failed Discord replies, notebook privacy, duplicate links, legacy deletion, moderation behavior, and concurrent requests. They use test credentials, mocked APIs and in-memory storage. The dry run checks the Worker bundle without deploying it.
