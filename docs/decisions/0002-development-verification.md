# ADR 0002: Local verification and tool compatibility

Date: 2026-11-24 (Asia/Calcutta)
Status: Accepted

Use PostgreSQL 17.12 via the project-local embedded runtime on this Windows workstation because Docker is absent. The wrapper is pinned to `17.12.0-beta.19`; PostgreSQL itself is the released 17.12 engine. The application uses the same schema, migrations, driver and transactions as the Docker Compose environment. No administrator configuration or organizational security settings are changed.

Use TypeScript 5.9.3, within the TypeScript ESLint parser's declared supported range. The registry's latest TypeScript 7.0.2 was outside that range. Use supported ESLint 10 with `typescript-eslint` and the matching Next.js core plugin directly. The bundled `eslint-config-next` pulls third-party plugins whose declared peers stop at ESLint 9; pinning unsupported ESLint 9 was rejected. This configuration does not claim the additional React/accessibility lint rules from the full bundled config; browser and manual accessibility checks remain necessary.

Allow only named dependency setup scripts in `pnpm-workspace.yaml`. Keep local database files, secrets, browser binaries and generated artifacts out of Git. Commit migrations and the complete lockfile after verification.

The first development installation was denied; the user then explicitly authorized installing missing dependencies and using WSL if needed. Continue normal local installation. Do not bypass device security controls. WSL was not required for the selected Windows approach.

Tests create separate `linkus_test` and `linkus_e2e` databases and never reset the normal `linkus` database. The runner rejects remote database hosts and production mode. Browser tests use their own port 3100. Test data is synthetic and retained because published versions are deliberately immutable.

CI action versions follow the current upstream examples: [checkout](https://github.com/actions/checkout), [setup-node](https://github.com/actions/setup-node), and [pnpm action-setup](https://github.com/pnpm/action-setup). CI receives only synthetic local credentials and read-only repository permission. Remote CI success must be checked separately from local success.
