# Configure the GitHub App

[README](../README.md) · [Synchronization behavior](github-integration.md)

Use a development app and a sandbox repository for local work. Keep development grants, secrets and databases separate from production.

| Setting | Local | Production |
| --- | --- | --- |
| Web origin | `http://localhost:5173` | `https://issueflow.mubashirbuilds.me` |
| OAuth callback | `http://localhost:5173/api/github/callback` | `https://issueflow.mubashirbuilds.me/api/github/callback` |
| Webhook | Public HTTPS tunnel to the local API, path `/api/github/webhook` | `https://issueflow.mubashirbuilds.me/api/github/webhook` |

1. Register the callback and enable authorization during installation. Grant Issues read/write, Pull requests read and Metadata read. Enable webhooks for issues and pull requests. Confirm installation and repository access changes reach the webhook handler.
2. Install the app on the intended account. Grant access to the sandbox repository. Authorization alone can leave the installation selector empty.
3. Set these variables in `apps/api/.env` locally and the server environment on Vercel. Restart locally or redeploy after changes.

| Variable | Value |
| --- | --- |
| `GITHUB_APP_ID`, `GITHUB_APP_SLUG` | Numeric app ID and slug from the installation URL |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | OAuth credentials from the same app |
| `GITHUB_PRIVATE_KEY` | Entire PEM including begin and end lines. The loader accepts literal `\\n` separators. |
| `GITHUB_CALLBACK_URL` | Exact callback above, with the same origin as `WEB_ORIGIN` |
| `GITHUB_WEBHOOK_SECRET` | Random value shared with the webhook configuration |
| `GITHUB_WORKER_SECRET` | Separate random value accepted by the worker endpoint |
| `GITHUB_ENCRYPTION_KEY` | Stable 32-byte key encoded as 64 hexadecimal characters for encrypted grants |
| `GITHUB_DEFER_SYNC` | Default `false`. Set `true` only with a functioning worker schedule. |

Generate each random value independently with `node -p "require('node:crypto').randomBytes(32).toString('hex')"`. Keep the encryption key stable across deployments. Never place secrets in `VITE_*` variables.

### Link the project

As project owner, open its GitHub integration, authorize the account, select the installation and repository, review the sharing consent and connect. Reload the project. Confirm the same repository appears. Test with a new issue in that project.

### Schedule retries

In the repository hosting [the workflow](../.github/workflows/github-sync.yml), set the Actions secret `ISSUEFLOW_GITHUB_WORKER_SECRET` equal to the production API's `GITHUB_WORKER_SECRET`. The workflow calls the production worker on a five-minute schedule and supports manual dispatch. Check its target before using a fork. Scheduled runs may start late.

For local deferred work, call the local endpoint from a trusted terminal with the local secret already set in the shell environment.

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:4000/api/github/worker -Headers @{ Authorization = "Bearer $env:GITHUB_WORKER_SECRET" }
```

If outbound creation works but inbound updates stall, check webhook delivery status, signature configuration and the tunnel. A local callback can work even when GitHub cannot reach the local webhook.
