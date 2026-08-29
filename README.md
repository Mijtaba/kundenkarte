# TreuePass

TreuePass is deployed as one Node.js service: Express serves the production React build and the API from the same origin. It starts with no stores, customers, transactions, or wallet passes.

## Deploy on a Node host

1. Use Node.js 20 or newer.
2. Copy `.env.example` to the host's private environment settings and set at least:
   - `NODE_ENV=production`
   - `APP_ENV=production`
   - `APP_URL=https://your-domain.example`
   - `PORT` supplied by the host, or `3000`
   - `DATA_FILE` on a persistent disk or volume
   - a unique `SETUP_TOKEN` for first-run setup only
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM_EMAIL` before enabling customer registration
3. Install and build:

```bash
npm ci
npm run build
```

4. Start the service:

```bash
npm start
```

5. Configure the host health check to call `GET /api/health`.

Open the deployed URL after the service starts. Enter the setup token once, create the first store plus merchant and platform-admin accounts, then sign in using the relevant email and password. The application stores all pilot data in `DATA_FILE`; losing that mounted file loses the pilot data.

## Docker

```bash
docker build -t treuepass .
docker run --env-file .env -p 3000:3000 -v treuepass-data:/app/data treuepass
```

For a managed host, use `npm ci && npm run build` as the build command, `npm start` as the start command, and mount a persistent volume at the directory containing `DATA_FILE`.

## External Services

The core loyalty flow works without seeded data. Live email delivery, Stripe billing, Apple Wallet, and Google Wallet require their corresponding environment credentials before those actions are enabled. Private APIs use per-user password sessions and derive tenant access server-side.
