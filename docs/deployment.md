# Production Deployment

Games GT now supports PostgreSQL-backed runtime persistence. The JSON file store remains for local development and tests; production must use PostgreSQL.

## Required Environment

Set these in your hosting provider:

```text
NODE_ENV=production
STORAGE_DRIVER=postgres
DATABASE_URL=postgresql://...
APP_ORIGIN=https://your-real-domain.example
SUPER_ADMIN_NICKNAME=superadmin
SUPER_ADMIN_PASSWORD=<long unique password>
PORT=4174
TRUST_PROXY=1
COOKIE_SECURE=1
```

`APP_ORIGIN` must exactly match the public URL students and teachers use. `SUPER_ADMIN_PASSWORD` cannot be the development default.
Keep `COOKIE_SECURE=1` for real HTTPS deployments. The local Compose file sets `COOKIE_SECURE=0` only because it serves the production image on plain `http://localhost`.

## Build And Start

For a Docker host, build and run the included image. The image starts with:

```text
pnpm start:migrate
```

That runs `prisma migrate deploy` first, then starts the Node server.

For a platform with separate commands:

```powershell
pnpm install --frozen-lockfile
pnpm build
pnpm db:migrate
pnpm start
```

## Local Production Smoke

With Docker installed:

```powershell
docker compose up --build
```

Open `http://localhost:4174`.

The Compose file includes a local PostgreSQL database and uses an intentionally weak sample password. Change `SUPER_ADMIN_PASSWORD` before any real deployment.

## Storage Modes

- `STORAGE_DRIVER=json`: local development only, data stored in `DATA_FILE`.
- `STORAGE_DRIVER=postgres`: production path, data stored in PostgreSQL through Prisma.

If `NODE_ENV=production`, the server refuses to start unless `STORAGE_DRIVER=postgres`, `DATABASE_URL`, `APP_ORIGIN`, and a non-default super admin password are present.

## Operational Checks

- Health check: `GET /api/health`
- Deployment should run exactly one app instance until row-level transactions replace the current whole-store transaction adapter.
- Backups should target the PostgreSQL database, not the app container.
- After deployment, create a teacher account, create a session, join from two student phones, run one known Prisoner's Dilemma round, close the round, and export CSV.
