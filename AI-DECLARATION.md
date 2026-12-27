---
version: "0.1.2"
level: auto
processes:
  implementation: auto
  testing: assist
  review: assist
  documentation: assist
---

This declaration follows [AI-DECLARATION.md](https://ai-declaration.md/en/0.1.2).

AI wrote most of Gizmo's implementation and helped with review, testing and
documentation under the direction of the maintainers. The maintainers review
the code and remain responsible for the deployment, storage, configuration
and credentials. Production secrets are kept outside Git.

The [first CI run](https://github.com/nira-community/gizmo/actions/runs/51254383841)
passed. The initial verification ran eight tests five times and processed
2,000 concurrent notebook submissions across those runs, checking for
duplicate links and isolation between notebooks. The Worker also bundled
successfully.

The [test suite](test/) uses mocked APIs, test credentials and in-memory storage.
It is optional and can be run with `npm test`. The
[quality-check workflow](https://github.com/nira-community/gizmo/actions/workflows/quality.yml)
automatically checks the Worker bundle on pushes and pull requests.

See the [README](README.md#development) for development and verification.
