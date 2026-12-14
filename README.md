# Amin Traders – Rice Shop Management

**আমিন ট্রেডার্স** · A Bangla web app that replaces a rice shop's paper book for buying, selling, stock and dues.

- **Who uses it:** the owner and staff, mostly on phones, entirely in Bangla.
- **Accounting:** stock is valued first-in, first-out (FIFO) by batch. Payments clear the oldest dues first.
- **Access:** staff never see cost or profit.
- **Records:** every change is logged, and deleted records can be restored.
- **Hosting:** fully self-hosted. No Firebase or Supabase.

**Stack:** React + Vite · Express 5 + TypeScript · Prisma 7 · PostgreSQL 16 · pnpm workspaces

**Status:** phases 1 and 2 are implemented. Phase 3 accounting foundations now include returns, historical ledgers, cumulative daily summaries, closing review flags, owner-only correction and restore workflows, and dependency-safe audit logging. Phase 4 now includes the owner-only FIFO profit report, supplier-return profit treatment, previous-due receipt context, print styles and a reconciliation endpoint. Run the database migrations and integration tests before staging use. Production hardening and launch work remain. See the [development plan](docs/DEVELOPMENT_PLAN.md).

## Quick start

You need Node.js 22.12+, pnpm and Docker.

```bash
pnpm install
docker compose up -d postgres                # Postgres on :5432 (amin / change-me / amin_traders)
cp apps/api/.env.example apps/api/.env       # then set SESSION_SECRET (openssl rand -hex 32)
pnpm --filter @amin/api db:deploy            # create tables
pnpm --filter @amin/api db:seed              # first owner account and settings
pnpm dev                                     # web :5173, API :3000
```

Open http://localhost:5173 and log in with phone `01700000000` and password `change-me-now`. To change these, set `SEED_OWNER_PHONE` and `SEED_OWNER_PASSWORD` in `.env` before seeding.

If you get `password authentication failed`, another Postgres is already using port 5432. Stop it, or change the port in `docker-compose.yml` and in `DATABASE_URL`.

## Commands

| Command                                    | What it does                                     |
| ------------------------------------------ | ------------------------------------------------ |
| `pnpm dev`                                 | Run the API and web app in watch mode            |
| `pnpm lint && pnpm typecheck && pnpm test` | Checks to run before every pull request          |
| `pnpm build`                               | Production build                                 |
| `pnpm --filter @amin/api db:migrate`       | Create a migration after editing `schema.prisma` |
| `pnpm --filter @amin/api db:studio`        | Browse the database                              |

Tests that need a database run only when `TEST_DATABASE_URL` points to a throwaway database.

## Project layout

```
apps/api         Express API, Prisma schema, migrations and seed
apps/web         React app (Bangla UI)
packages/shared  zod schemas and helpers used by both
deploy/          Nginx, systemd and backup files
docs/            Requirements, architecture, plans, deployment
```

## Contributing

- Branch from `main` as `feat/…`, `fix/…`, `chore/…` or `docs/…`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) for commit messages.
- Merge through a pull request once CI is green.
- Keep business rules in the API, and keep all on-screen text in Bangla in `apps/web/src/i18n`.

## Documents

| Document                                     | What it covers                                     |
| -------------------------------------------- | -------------------------------------------------- |
| [PRD](docs/PRD.md) · [SRS](docs/SRS.md)      | What the app must do                               |
| [Architecture](docs/ARCHITECTURE.md)         | How it is built                                    |
| [Development plan](docs/DEVELOPMENT_PLAN.md) | Phases and what comes next                         |
| [Deployment](docs/DEPLOYMENT.md)             | Production server setup, updates, backups, restore |
