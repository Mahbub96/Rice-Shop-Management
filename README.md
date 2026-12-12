# Amin Traders – Rice Shop Management

A Bangla web app for buying, selling, stock and dues of rice at Amin Traders.

## Documents

- [Product requirements (PRD)](docs/PRD.md)
- [Software requirements (SRS)](docs/SRS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)
- [Original brief](docs/source/amin-traders-requirements.md)

## Stack

React + Vite (web) · Node.js + Express + TypeScript (API) · Prisma · PostgreSQL · pnpm workspaces

## Repository layout

```
apps/api         Express API, Prisma schema and migrations
apps/web         React single-page app (Bangla UI)
packages/shared  zod schemas, enums, money and date helpers shared by both
deploy/          Nginx, systemd and backup scripts
docs/            Requirements, architecture and plans
```

## Getting started

Requirements: Node.js 22+, pnpm, PostgreSQL 16+.

```bash
pnpm install
cp apps/api/.env.example apps/api/.env   # set DATABASE_URL and SESSION_SECRET
pnpm --filter @amin/api db:migrate       # apply migrations
pnpm --filter @amin/api db:seed          # owner user, "Shop" location, settings
pnpm dev                                 # API on :3000, web on :5173
```

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Run API and web in watch mode |
| `pnpm build` | Build all packages |
| `pnpm lint` | ESLint across the repo |
| `pnpm typecheck` | TypeScript checks across the repo |
| `pnpm test` | Unit and integration tests |

## Git workflow

- `main` is always releasable; work happens on short-lived branches: `feat/…`, `fix/…`, `chore/…`, `docs/…`.
- Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/): `feat(api): add login endpoint`.
- Merge to `main` only through a pull request with green CI.
- Production releases are tagged `vX.Y.Z`.
