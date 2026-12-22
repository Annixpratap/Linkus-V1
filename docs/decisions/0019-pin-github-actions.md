# ADR 0019: Pin GitHub Actions to upstream release commits

Date: 2026-11-26 (Asia/Calcutta)
Status: accepted for the current CI workflow; remote CI remains unverified.

## Context

The Phase 1 CI workflow used mutable major-version tags for checkout, pnpm setup, and Node setup. A tag can move after review, so the workflow may run different action code without a repository change. The roadmap requires CI actions to be pinned and the CI outcome to be verified on the intended commit.

## Decision

Pin each currently used third-party action to the full commit SHA of its official upstream release and keep the human-readable release tag in a comment:

| Action | Release | Full commit SHA |
| --- | --- | --- |
| `actions/checkout` | `v7.0.1` | `3d3c42e5aac5ba805825da76410c181273ba90b1` |
| `pnpm/action-setup` | `v6.1.0` | `ea17c68df8912ef543352723c149a84f56e3d413` |
| `actions/setup-node` | `v7.1.0` | `949feb2413d6458794dcd2491c4babbbce0c15c1` |

The release tags and commits were checked against the official upstream release pages:

- `https://github.com/actions/checkout/releases/tag/v7.0.1`
- `https://github.com/pnpm/action-setup/releases/tag/v6.1.0`
- `https://github.com/actions/setup-node/releases/tag/v7.1.0`

## Alternatives

- Keep the major tags: rejected because they are mutable references and do not make action code reproducible.
- Pin a reviewed full SHA without a release annotation: equally immutable, but less convenient to audit and update.
- Add a bot or action to manage automatic pin updates: deferred because it adds workflow permissions and maintenance configuration outside this bounded change.

## Consequences

The CI workflow now runs the reviewed action commits until a deliberate pin update is made. Dependabot or another reviewed maintenance process must update each SHA when adopting a newer release. Local checks can verify the workflow syntax and that every `uses:` reference is pinned, but they cannot prove the workflow executes successfully on GitHub. Remote CI has not been run or claimed as passing.
