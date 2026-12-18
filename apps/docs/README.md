# Product demo

The [demo player](../web/public/demo.html) uses `apps/web/public/product-demo.mp4`. Vite copies both files to the web build. Check playback while signed out after deployment.

## Optional checkout sample data

Use a disposable project and GitHub repository. The importer creates real issues through the API. Public repositories expose the sample descriptions and may notify watchers.

1. Create a project such as **Checkout experience** with key `PAY`. Connect its GitHub repository first.
2. Open the project issue list and copy its URL. From the repository root, run the following with Node 24.

```powershell
$projectUrl = Read-Host "Paste the IssueFlow project URL"
node scripts/demo-issues.mjs "$projectUrl"
```

3. Sign in with your IssueFlow owner account at the terminal prompts. The password is hidden. Check the displayed repository and issue list. Type the exact repository name, including its owner, to proceed. Press Enter to cancel.
4. Check Dashboard, My issues and the project board. On an empty project, expect four issues in each status and two overdue open issues. Check both open and closed issues on GitHub. Allow time for queued jobs.

The script accepts the production hostname and localhost on port 5173. It skips existing titles and uses stable request keys per project. After a timeout, rerun the same command. If a previous sample was renamed or deleted, check its original receipt before retrying with changed data. The script never deletes existing records.
