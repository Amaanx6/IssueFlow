# GitHub integration: local and production

Use a separate GitHub App and MongoDB database for development. Register its OAuth callback as `http://localhost:5173/api/github/callback` (Vite proxies `/api` to port 4000). Enable OAuth during installation and grant Issues read/write, Pull requests read and Metadata read. Install on a sandbox repository. Configure the development app ID, client ID, client secret, private key, slug, webhook secret, worker secret and encryption key in `apps/api/.env`. Use `WEB_ORIGIN=http://localhost:5173` and the matching callback. Restart the API after editing environment variables. Never copy production credentials into development.

For inbound webhooks, expose the local API through an HTTPS tunnel and register its `/api/github/webhook` URL on the development app. Keep the OAuth callback on localhost. Outbound synchronization works without the tunnel. Production retains its existing app and callback.

## Verification

Run `pnpm build`, `pnpm lint`, and the API integration suite with an isolated MongoDB replica set (`MONGODB_TEST_URI`). On both environments, authorize, select installation and repository, consent, connect, refresh the integration page, create an issue, verify the remote issue, close it remotely, and verify inbound synchronization. Verify API errors remain JSON and static assets still load on hard refresh.

## Performance

Production no longer sends a separate MongoDB ping for every authenticated API request; readiness still executes a real ping. Slow requests log method, status, elapsed milliseconds and request ID without query strings or credentials. GitHub installation tokens are reused until near expiration. If synchronous GitHub work is too slow, optionally set `GITHUB_DEFER_SYNC=true` only where a reliable worker is configured. This moves synchronization off request paths; the existing scheduled worker runs approximately every five minutes and may be delayed by GitHub Actions. Keep the default false for immediate synchronization. Compare warm and cold request timings and database region before changing infrastructure.
