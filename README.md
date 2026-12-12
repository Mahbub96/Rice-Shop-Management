# Amin Traders – Rice Shop Management

**আমিন ট্রেডার্স** · A Bangla web app for running a rice shop

Amin Traders is a rice wholesale and retail shop in Bangladesh. This app replaces its paper book for buying, selling, stock and dues.

- **Who uses it:** the owner and shop staff, mostly on phones, entirely in Bangla.
- **How stock is valued:** in batches, first-in, first-out (FIFO). Transport and labour costs are part of each batch's cost.
- **How dues are paid off:** buyer payments and supplier payments clear the oldest dues first.
- **What staff can see:** sales, stock and dues, but never cost or profit. The owner sees everything.
- **Audit trail:** every change goes into a change log in the same database transaction. Deletes are soft and can be restored.
- **Hosting:** everything is self-hosted: our own Express API, our own login and sessions, our own PostgreSQL and our own backups. No Firebase, no Supabase.

## Contents

- [Status](#status)
- [Tech stack](#tech-stack)
- [Repository layout](#repository-layout)
- [Development setup](#development-setup)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [Development workflow](#development-workflow)
- [Production setup](#production-setup)
- [Updating production](#updating-production)
- [Backups and restore](#backups-and-restore)
- [Troubleshooting](#troubleshooting)
- [Documents](#documents)

## Status

Work follows the phases in the [development plan](docs/DEVELOPMENT_PLAN.md).

| Phase | Scope                                                                                | Status      |
| ----- | ------------------------------------------------------------------------------------ | ----------- |
| 0     | Monorepo, CI, Prisma schema, deploy configs                                          | Done        |
| 1a    | Login with phone and password, sessions, CSRF, users and roles, settings, change log | Done        |
| 1b    | Items, buyers, parties (suppliers), stock view, opening balance wizard               | Done        |
| 2     | Purchases, sales, receipts, payments, due list, stock adjustments                    | Next        |
| 3     | Edit, delete and restore; returns; ledgers; daily summary; cash closing              | Not started |
| 4     | Profit report, A4 printing, hardening, production deploy                             | Not started |
| 5     | Parallel run against the paper book, then go-live                                    | Not started |

## Tech stack

| Layer    | Tools                                                                                    |
| -------- | ---------------------------------------------------------------------------------------- |
| Web      | React 19, Vite, React Router, TanStack Query, React Hook Form, Tailwind CSS (PWA)        |
| API      | Node.js 22, Express 5, TypeScript, Prisma 7 (`@prisma/adapter-pg`), argon2, pino, helmet |
| Shared   | zod schemas, enums, money, date and Bangla formatting helpers                            |
| Database | PostgreSQL 16                                                                            |
| Tooling  | pnpm workspaces, ESLint, Prettier, Vitest, Supertest, GitHub Actions                     |
| Hosting  | Ubuntu 24.04, Nginx, Let's Encrypt, systemd                                              |

## Repository layout

```
apps/
  api/              Express API (@amin/api)
    prisma/         schema.prisma, migrations, seed.ts
    src/config/     environment parsing (zod)
    src/lib/        Prisma client, passwords, cookies, errors
    src/middleware/ requireAuth, requireRole, csrf, validate, errorHandler
    src/modules/    auth, users, settings, items, buyers, parties, stock, opening, audit, health
    test/           Vitest + Supertest tests
  web/              React single-page app with Bangla UI (@amin/web)
    src/features/   admin, auth, counterparties, items, opening, stock
    src/i18n/       Bangla strings and number formatting
packages/
  shared/           Code used by both api and web (@amin/shared)
deploy/             Nginx config, systemd units, backup script
docs/               PRD, SRS, architecture and development plan
docker-compose.yml  Local PostgreSQL for development
```

The API serves JSON under `/api/v1`. The web app calls it from the same origin: through the Vite proxy in development, and through Nginx in production.

## Development setup

### Requirements

- Node.js 22.12 or later (see [.nvmrc](.nvmrc))
- pnpm 9 or later (`corepack enable`)
- Docker, for the local database. You can use any PostgreSQL 16+ server instead.
- Git

### 1. Clone and install

```bash
git clone <repository-url> rice-shop-management
cd rice-shop-management
pnpm install
```

`pnpm install` also generates the Prisma client.

### 2. Start PostgreSQL

```bash
docker compose up -d postgres
```

This starts Postgres on port `5432` with the following settings:

| Setting  | Value          |
| -------- | -------------- |
| User     | `amin`         |
| Password | `change-me`    |
| Database | `amin_traders` |

The data is kept in the `pgdata` Docker volume.

### 3. Configure the API

```bash
cp apps/api/.env.example apps/api/.env
```

Edit `apps/api/.env`:

1. Set `SESSION_SECRET` to a random string, for example the output of `openssl rand -hex 32`.
2. Check `DATABASE_URL`. The default, `postgresql://amin:change-me@localhost:5432/amin_traders`, matches the Docker database. Inside a dev container, use the database's service name as the host, for example `postgres` instead of `localhost`.

### 4. Create the tables and the first owner

```bash
pnpm --filter @amin/api db:deploy   # apply migrations
pnpm --filter @amin/api db:seed     # owner account, "Shop" location, default settings
```

### 5. Run the app

```bash
pnpm dev
```

| Service | URL                                 |
| ------- | ----------------------------------- |
| Web     | http://localhost:5173               |
| API     | http://localhost:3000/api/v1        |
| Health  | http://localhost:3000/api/v1/health |

Log in with:

- **Phone:** `SEED_OWNER_PHONE` (default `01700000000`)
- **Password:** `SEED_OWNER_PASSWORD` (default `change-me-now`)

## Environment variables

In development these are in `apps/api/.env`. In production they are in `/etc/amin-traders/api.env`. Never commit either file.

| Variable              | Required | Default                 | Purpose                                              |
| --------------------- | -------- | ----------------------- | ---------------------------------------------------- |
| `DATABASE_URL`        | Yes      | –                       | PostgreSQL connection string                         |
| `SESSION_SECRET`      | Yes      | –                       | Secret used to sign session cookies (32+ characters) |
| `NODE_ENV`            | No       | `development`           | `development`, `test` or `production`                |
| `PORT`                | No       | `3000`                  | API port                                             |
| `SESSION_DAYS`        | No       | `30`                    | How long a login stays valid                         |
| `WEB_ORIGIN`          | No       | `http://localhost:5173` | Origin allowed to call the API                       |
| `LOG_LEVEL`           | No       | `info`                  | pino log level                                       |
| `SEED_OWNER_NAME`     | Seed     | `Owner`                 | Name of the first owner account                      |
| `SEED_OWNER_PHONE`    | Seed     | `01700000000`           | Login phone of the first owner                       |
| `SEED_OWNER_PASSWORD` | Seed     | `change-me-now`         | Login password of the first owner                    |
| `SEED_SHOP_NAME`      | Seed     | `আমিন ট্রেডার্স`          | Shop name shown in the app and on prints             |

## Scripts

Run these from the repository root:

| Command             | What it does                            |
| ------------------- | --------------------------------------- |
| `pnpm dev`          | Run the API and web app in watch mode   |
| `pnpm build`        | Build all packages                      |
| `pnpm lint`         | Run ESLint across the repo              |
| `pnpm typecheck`    | Run TypeScript checks across the repo   |
| `pnpm test`         | Run unit and integration tests          |
| `pnpm format`       | Format the repo with Prettier           |
| `pnpm format:check` | Check formatting without changing files |

Database scripts are run with `pnpm --filter @amin/api <script>`:

| Script        | What it does                                        |
| ------------- | --------------------------------------------------- |
| `db:migrate`  | Create and apply a new migration (development only) |
| `db:deploy`   | Apply existing migrations (CI and production)       |
| `db:seed`     | Create the owner account, location and settings     |
| `db:studio`   | Open Prisma Studio to browse the data               |
| `db:generate` | Regenerate the Prisma client                        |

## Testing

```bash
pnpm test
```

Most tests run without a database. Tests that need one run only when `TEST_DATABASE_URL` is set. Use a separate, throwaway database, because these tests clear its tables:

```bash
docker compose exec postgres createdb -U amin amin_test
TEST_DATABASE_URL=postgresql://amin:change-me@localhost:5432/amin_test pnpm test
```

CI runs these steps against a Postgres 16 service on every push and pull request to `main`:

1. Lint
2. Typecheck
3. Migrate
4. Test
5. Build

See [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Development workflow

### Starting a new feature

1. Check the current phase in the [development plan](docs/DEVELOPMENT_PLAN.md).
2. Check the matching requirement IDs in the [SRS](docs/SRS.md), for example `FR-SALE-3`.
3. Create a branch from `main`:

   ```bash
   git switch main && git pull
   git switch -c feat/phase-2-purchases
   ```

### Where code goes

- **API feature:** add a folder under `apps/api/src/modules/<name>/` with a router, a service and tests. Mount it in [apps/api/src/routes.ts](apps/api/src/routes.ts).
- **Shared validation:** put zod schemas and enums in `packages/shared` so the web app and the API use the same rules.
- **Web feature:** add a folder under `apps/web/src/features/<name>/`. Put all on-screen text in `apps/web/src/i18n`, because the UI has no English.
- **Business rules belong in the API service layer.** The browser sends inputs only, never totals.

### Changing the database

1. Edit [apps/api/prisma/schema.prisma](apps/api/prisma/schema.prisma).
2. Create the migration:

   ```bash
   pnpm --filter @amin/api db:migrate --name add_purchases
   ```

3. Commit the schema and the new folder in `apps/api/prisma/migrations/` together.

Never edit a migration that has already been merged. Add a new one instead.

### Before opening a pull request

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

### Conventions

- **Branches:** `main` is always releasable. Work happens on short-lived branches named `feat/…`, `fix/…`, `chore/…` or `docs/…`.
- **Commit messages** follow [Conventional Commits](https://www.conventionalcommits.org/), for example `feat(api): add purchase endpoint`.
- **Merging:** only through a pull request with green CI.
- **Releases** are tagged `vX.Y.Z`.

## Production setup

The app is designed for one small Linux server (VPS) running Ubuntu 24.04. All parts run on that server:

| Component            | Where it listens                                       |
| -------------------- | ------------------------------------------------------ |
| Nginx                | Ports 80 and 443. Serves the web app, proxies `/api/`. |
| API (systemd)        | `127.0.0.1:3000` only                                  |
| PostgreSQL 16        | localhost only                                         |
| Nightly backup timer | –                                                      |

In the steps below, replace `shop.example.com` with your domain. Point the domain's DNS `A` record at the server before you start.

### 1. Install system packages

```bash
sudo apt update
sudo apt install -y git curl nginx postgresql postgresql-contrib certbot python3-certbot-nginx

# Node.js 22 LTS and pnpm
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
sudo corepack enable
```

### 2. Create the service user and folders

```bash
sudo useradd --system --create-home --shell /usr/sbin/nologin amin
sudo mkdir -p /var/www/amin-traders/web /etc/amin-traders /var/backups/amin-traders
sudo chown -R amin:amin /var/www/amin-traders /var/backups/amin-traders
sudo chmod 750 /etc/amin-traders
```

### 3. Create the database

The app uses two roles:

| Role         | Used for                | Rights                   |
| ------------ | ----------------------- | ------------------------ |
| `amin_owner` | Migrations and the seed | Owns the schema          |
| `amin_app`   | The running API         | Read and write data only |

Pick two strong passwords, then:

```bash
sudo -u postgres psql <<'SQL'
CREATE ROLE amin_owner LOGIN PASSWORD 'OWNER_PASSWORD';
CREATE ROLE amin_app   LOGIN PASSWORD 'APP_PASSWORD';
CREATE DATABASE amin_traders OWNER amin_owner;
\c amin_traders
GRANT USAGE ON SCHEMA public TO amin_app;
ALTER DEFAULT PRIVILEGES FOR ROLE amin_owner IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO amin_app;
ALTER DEFAULT PRIVILEGES FOR ROLE amin_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO amin_app;
SQL
```

PostgreSQL on Ubuntu listens on localhost only by default. Keep it that way.

### 4. Get the code and build it

```bash
sudo -u amin -H bash -c '
  git clone <repository-url> /var/www/amin-traders/src
  cd /var/www/amin-traders/src
  git checkout vX.Y.Z            # the release you are deploying
  pnpm install --frozen-lockfile
  pnpm build
'

# Point the paths the systemd units expect at the checkout
sudo -u amin ln -s /var/www/amin-traders/src/apps/api /var/www/amin-traders/api
sudo -u amin ln -s /var/www/amin-traders/src/deploy  /var/www/amin-traders/deploy

# Publish the built web app
sudo -u amin rsync -a --delete /var/www/amin-traders/src/apps/web/dist/ /var/www/amin-traders/web/
```

### 5. Write the production config

Create `/etc/amin-traders/api.env`:

```ini
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://amin_app:APP_PASSWORD@localhost:5432/amin_traders
SESSION_SECRET=<output of: openssl rand -hex 32>
SESSION_DAYS=30
WEB_ORIGIN=https://shop.example.com
LOG_LEVEL=info
```

Then lock it down so only the service user can read it:

```bash
sudo chown root:amin /etc/amin-traders/api.env
sudo chmod 640 /etc/amin-traders/api.env
```

### 6. Run migrations and create the owner

Both commands connect as the owner role. Pick the shop owner's real phone number and a strong first password.

```bash
cd /var/www/amin-traders/src
sudo -u amin env \
  DATABASE_URL='postgresql://amin_owner:OWNER_PASSWORD@localhost:5432/amin_traders' \
  pnpm --filter @amin/api db:deploy

sudo -u amin env \
  DATABASE_URL='postgresql://amin_owner:OWNER_PASSWORD@localhost:5432/amin_traders' \
  SEED_OWNER_NAME='Owner name' \
  SEED_OWNER_PHONE='01XXXXXXXXX' \
  SEED_OWNER_PASSWORD='a-strong-first-password' \
  SEED_SHOP_NAME='আমিন ট্রেডার্স' \
  pnpm --filter @amin/api db:seed
```

### 7. Start the API

```bash
sudo cp /var/www/amin-traders/src/deploy/amin-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now amin-api
curl -s http://127.0.0.1:3000/api/v1/health
```

The unit runs `node dist/src/server.js` as the `amin` user and restarts it if it fails. Read its logs with `journalctl -u amin-api -f`.

### 8. Set up Nginx and HTTPS

```bash
sudo certbot certonly --nginx -d shop.example.com

sudo cp /var/www/amin-traders/src/deploy/nginx.conf /etc/nginx/sites-available/amin-traders
sudo sed -i 's/shop.example.com/YOUR_DOMAIN/g' /etc/nginx/sites-available/amin-traders
sudo ln -s /etc/nginx/sites-available/amin-traders /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl reload nginx
```

Certbot renews the certificate automatically.

### 9. Turn on nightly backups

Create `/etc/amin-traders/backup.env`. `pg_dump` reads the standard `PG*` variables.

```ini
PGHOST=localhost
PGUSER=amin_owner
PGPASSWORD=OWNER_PASSWORD
PGDATABASE=amin_traders
BACKUP_DIR=/var/backups/amin-traders
RETENTION_DAYS=14
# Optional off-server copy (configure rclone for the amin user first)
# RCLONE_REMOTE=remote:amin-traders-backups
```

Then lock it down and start the timer:

```bash
sudo chown root:amin /etc/amin-traders/backup.env
sudo chmod 640 /etc/amin-traders/backup.env

sudo cp /var/www/amin-traders/src/deploy/amin-backup.{service,timer} /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now amin-backup.timer
sudo systemctl start amin-backup.service      # run one backup now to test
ls -lh /var/backups/amin-traders
```

The timer runs every night at 02:00 Bangladesh time (20:00 UTC).

### 10. Check the setup

1. Open `https://shop.example.com` on a phone and log in as the owner.
2. Change the first password from the app.
3. Add an uptime monitor that calls `https://shop.example.com/api/v1/health` every 5 minutes.
4. Enable the firewall, leaving only SSH and HTTPS open:

   ```bash
   sudo ufw allow OpenSSH && sudo ufw allow 'Nginx Full' && sudo ufw enable
   ```

## Updating production

To release a new version:

```bash
cd /var/www/amin-traders/src
sudo -u amin git fetch --tags
sudo -u amin git checkout vX.Y.Z
sudo -u amin pnpm install --frozen-lockfile
sudo -u amin pnpm build

sudo -u amin env \
  DATABASE_URL='postgresql://amin_owner:OWNER_PASSWORD@localhost:5432/amin_traders' \
  pnpm --filter @amin/api db:deploy

sudo -u amin rsync -a --delete apps/web/dist/ /var/www/amin-traders/web/
sudo systemctl restart amin-api
curl -s https://shop.example.com/api/v1/health
```

Release outside shop hours. The API is down for a few seconds during the restart.

Before a release that includes migrations, take a backup first with `sudo systemctl start amin-backup.service`.

## Backups and restore

Backups are stored as `/var/backups/amin-traders/amin_<timestamp>.dump`. They are kept for 14 days, plus an off-server copy if `RCLONE_REMOTE` is set.

To restore a backup:

```bash
sudo systemctl stop amin-api
sudo -u postgres pg_restore --clean --if-exists --no-owner --role=amin_owner \
  -d amin_traders /var/backups/amin-traders/amin_YYYYMMDDTHHMMSSZ.dump
sudo systemctl start amin-api
```

Practise a restore on a spare database before go-live and once a month after.

## Troubleshooting

**`password authentication failed for user "amin"` in development**

Something else is answering on port 5432, usually another Postgres container or a local install.

- **To use the project database:** stop the other server, or change the published port in `docker-compose.yml` (for example `'5433:5432'`) and update `DATABASE_URL` to match.
- **To use the existing server instead:** create the role and database on it as an admin:

```sql
CREATE ROLE amin LOGIN PASSWORD 'change-me';
CREATE DATABASE amin_traders OWNER amin;
```

**`Port 5173 is already in use`**

The web dev server uses a fixed port. Stop the other process using it.

**Prisma client errors after pulling changes**

Regenerate the client and apply any new migrations:

```bash
pnpm install && pnpm --filter @amin/api db:deploy
```

**API will not start in production**

Run `journalctl -u amin-api -n 50`. Most often this is a missing or invalid variable in `/etc/amin-traders/api.env`, because the API checks its configuration at startup.

**`permission denied for table …` in production**

A table was created without the default grants. Run this as `amin_owner`:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO amin_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO amin_app;
```

## Documents

- [Product requirements (PRD)](docs/PRD.md)
- [Software requirements (SRS)](docs/SRS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development plan](docs/DEVELOPMENT_PLAN.md)
- [Original brief](docs/source/amin-traders-requirements.md)
