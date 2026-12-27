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

AI wrote most of Gizmo and assisted with review, testing and documentation.
Maintainers review the code and manage deployment, storage and configuration.
Secrets are kept outside Git.

The [first CI run](https://github.com/nira-community/gizmo/actions/runs/51254383841)
passed. Initial verification covered eight tests across five runs, 2,000
concurrent notebook submissions, deduplication, isolation and the Worker bundle.

The optional [test suite](test/) uses mocked APIs, test credentials and in-memory
storage. The [quality-check workflow](https://github.com/nira-community/gizmo/actions/workflows/quality.yml)
checks the Worker bundle on pushes and pull requests.

See the [README](README.md#development) for development and verification.
