# AchaLá Cloudflare D1 API

The application stores relational data in a Cloudflare D1 database. The Worker is the only service with a D1 binding. The app's server routes call it with a private `ACHALA_DB_API_SECRET`; browser code never receives that secret.

## Resources

- Account: configure your own Cloudflare account.
- D1: configure a database for this project.
- Worker: choose a Worker name in your account.
- API URL: use the Worker URL assigned by Cloudflare.

## Environment variables

Set `ACHALA_DB_API_URL` and `ACHALA_DB_API_SECRET` as server-only environment variables in the hosting provider. Do not prefix them with `NEXT_PUBLIC_` or place the secret in browser code. On Netlify, use the Cloudflare Worker secret binding named `NETLIFY_API_SECRET`. The existing `API_SECRET` binding remains available to the earlier AchaLá preview.

For Netlify, add both variables to the site's runtime environment before publishing. For local development, copy `.env.example` to `.env.local` and use the URL and secret through a private environment file.

## Database schema

Apply the existing Drizzle migrations in `drizzle/0000_fearless_red_wolf.sql` and `drizzle/0001_gigantic_hemingway.sql`, then `migrations/0002_team_demo_sessions.sql`. The app creates demo experiences, availability slots, and demo bookings idempotently on its first API request.

## API behavior

- `POST /query`: one parameterized D1 statement (`first`, `all`, or `run`).
- `POST /batch`: up to 100 parameterized statements in one D1 batch.
- Requests require `Authorization: Bearer <secret>` matching `API_SECRET` or `NETLIFY_API_SECRET`, and reject browser-origin requests.
- The Worker returns no CORS headers; the browser communicates with the site's same-origin server routes.
