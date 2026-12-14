# Amin Traders: Production deployment

How to set up, update, back up and restore the app on a production server. For local development, see the [README](../README.md).

The app is designed for one small Linux server (VPS) running Ubuntu 24.04. All parts run on that server:

| Component            | Where it listens                                       |
| -------------------- | ------------------------------------------------------ |
| Nginx                | Ports 80 and 443. Serves the web app, proxies `/api/`. |
| API (systemd)        | `127.0.0.1:3000` only                                  |
| PostgreSQL 16        | localhost only                                         |
| Nightly backup timer | –                                                      |

In the steps below, replace `shop.example.com` with your domain. Point the domain's DNS `A` record at the server before you start.

## First-time setup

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

## Updating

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

**API will not start**

Run `journalctl -u amin-api -n 50`. Most often this is a missing or invalid variable in `/etc/amin-traders/api.env`, because the API checks its configuration at startup.

**`permission denied for table …`**

A table was created without the default grants. Run this as `amin_owner`:

```sql
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO amin_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO amin_app;
```
## Restore drill

Use an isolated PostgreSQL database for verification. Never point the drill at the live database.

```bash
DUMP_FILE=/var/backups/amin-traders/amin_latest.dump \
RESTORE_DATABASE_URL=postgresql://amin:change-me@localhost:5433/amin_restore \
./deploy/restore-drill.sh
```

The drill requires a fresh database with no application tables. Compare the restored stock, buyer dues, supplier payables and latest cash closing with the source snapshot. Record the date, dump filename, totals and result before approving a release.

## Nightly reconciliation

Install `deploy/amin-reconcile.service` and `deploy/amin-reconcile.timer` in the same way as the backup units. The timer runs at 02:30 Asia/Dhaka. Start the service once on staging and check `journalctl -u amin-reconcile.service`. The service exits with an error if stock movements and batch balances differ or a payment is overallocated. An owner can run the same check at `/api/v1/audit-log/consistency`. Connect failed units to the staging alert destination and verify delivery before the pilot.

## Purchase-batch migration history

The purchase-line index change now belongs to `20261214020000_purchase_line_batches`. The restored `20261214010000_phase3_integrity` matches the original Phase 3 file. If staging applied the edited Phase 3 file from commit `538c33b`, check its recorded checksum and actual indexes on a database copy before deploying. A disposable test database can be rebuilt. For any database with records to retain, back it up and have the database operator reconcile its migration history on the copy before changing the live database.
