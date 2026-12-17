import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

// Stable order and IDs keep retries safe even after the original issues are edited.
const samples = [
  [
    "address",
    "Keep the delivery address after a declined card",
    "todo",
    "high",
    2,
    "Decline a test card and try again. Keep the shipping fields intact while clearing sensitive card data.",
  ],
  [
    "voucher",
    "Show voucher expiry in the shopper's time zone",
    "todo",
    "medium",
    4,
    "Display the expiry time beside the discount and reject expired vouchers before payment.",
  ],
  [
    "invoice",
    "Include tax breakdown in the PDF invoice",
    "todo",
    "low",
    7,
    "List the taxable amount and tax separately. The final total must match the emailed receipt.",
  ],
  [
    "access",
    "Make payment errors accessible to screen readers",
    "todo",
    "high",
    -1,
    "Move focus to the first invalid field and announce its error without reading the entire form.",
  ],
  [
    "wallet",
    "Reconcile pending wallet payments after a timeout",
    "in_progress",
    "urgent",
    -2,
    "Check the provider reference before offering another attempt. A confirmed payment must lead to one order.",
  ],
  [
    "refund",
    "Add a refund timeline to order details",
    "in_progress",
    "medium",
    1,
    "Show requested, approved and credited timestamps, including a clear pending state.",
  ],
  [
    "mobile",
    "Keep the pay button visible above the mobile keyboard",
    "in_progress",
    "high",
    0,
    "Verify the checkout form at 390 px and 360 px. The keyboard must not cover the action or validation message.",
  ],
  [
    "cart",
    "Restore the guest cart after sign-in",
    "in_progress",
    "medium",
    3,
    "Merge matching items by product and variant. Preserve quantities when returning from sign-in.",
  ],
  [
    "receipt",
    "Include shipping fees in receipt totals",
    "done",
    "medium",
    -3,
    "Show delivery fees separately and compare the grand total with the captured payment.",
  ],
  [
    "stock",
    "Block checkout when the last item sells out",
    "done",
    "urgent",
    -2,
    "Recheck availability before capture and show the unavailable item in the cart.",
  ],
  [
    "history",
    "Sort order history by newest purchase first",
    "done",
    "low",
    -1,
    "Use a stable secondary sort for purchases with identical timestamps across pages.",
  ],
  [
    "discount",
    "Clear the discount when a voucher is removed",
    "done",
    "high",
    0,
    "Recalculate the order total and remove the discount row before sending the payment request.",
  ],
];

export async function populate(request, id, confirm, log = console.log) {
  if (!/^[a-f0-9]{24}$/i.test(id)) throw Error("Invalid project ID.");
  const path = "/projects/" + id;
  const project = await request(path);
  if (project.viewerRole !== "owner" || project.state !== "active")
    throw Error("Choose an active project you own.");
  const github = await request(path + "/github");
  if (github.state !== "connected")
    throw Error("Connect a sandbox GitHub repository first.");
  const existing = new Set();
  for (let page = 1; ; page++) {
    const rows = await request(path + "/issues?pageSize=50&page=" + page);
    for (const row of rows) existing.add(row.title.trim().toLowerCase());
    if (rows.length < 50) break;
  }
  const pending = samples.filter(
    ([, title]) => !existing.has(title.toLowerCase()),
  );
  log(project.name + " (" + project.key + ") → " + github.repositoryName);
  for (const [, title, status] of pending) log("[" + status + "] " + title);
  if (!pending.length) return log("All sample titles already exist.");
  if (!(await confirm(github.repositoryName, pending.length)))
    return log("Cancelled.");
  const today = new Date().toISOString().slice(0, 10);
  for (const [slug, title, status, priority, offset, description] of pending) {
    const current = await request(path + "/github");
    if (
      current.id !== github.id ||
      current.state !== "connected" ||
      current.repositoryId !== github.repositoryId ||
      current.generation !== github.generation
    )
      throw Error(
        "The GitHub connection changed. Review the project before continuing.",
      );
    const due = new Date(today);
    due.setUTCDate(due.getUTCDate() + offset);
    const key = "checkout-demo-v1-" + id + "-" + slug;
    const issue = await request(
      path + "/issues",
      {
        title,
        description:
          description + "\n\nSample issue for the IssueFlow checkout demo.",
        status,
        priority,
        assigneeId: project.owner.id,
        dueDate: due.toISOString().slice(0, 10),
      },
      key,
    );
    log(issue.key + "  " + issue.title);
  }
  log(
    "IssueFlow requests complete. Check GitHub sync status before recording.",
  );
}

async function main() {
  const url = new URL(process.argv[2] ?? "");
  if (
    !["https://issueflow.mubashirbuilds.me", "http://localhost:5173"].includes(
      url.origin,
    )
  )
    throw Error("Use your IssueFlow production or localhost project URL.");
  const id = url.pathname.match(/^\/projects\/([a-f0-9]{24})(?:\/|$)/i)?.[1];
  if (!id) throw Error("Copy the URL of an open project.");
  if (!process.stdin.isTTY) throw Error("Use an interactive terminal.");
  let hidden = false;
  const output = new Writable({
    write(chunk, encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const rl = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  let cookie;
  async function request(path, data, key) {
    const response = await fetch(url.origin + "/api" + path, {
      method: data ? "POST" : "GET",
      redirect: "error",
      signal: AbortSignal.timeout(75000),
      headers: {
        Origin: url.origin,
        "X-IssueFlow-Request": "1",
        ...(data && { "Content-Type": "application/json" }),
        ...(key && { "Idempotency-Key": key }),
        ...(cookie && { Cookie: cookie }),
      },
      body: data ? JSON.stringify(data) : undefined,
    });
    const result = await response.json();
    if (!response.ok)
      throw Error(
        path +
          " " +
          response.status +
          " " +
          (result.error?.message ?? "Request failed"),
      );
    if (path === "/auth/login") {
      cookie = response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ");
      if (!cookie) throw Error("No session cookie received.");
    }
    return result.data;
  }
  try {
    const email = (await rl.question("IssueFlow email: ")).trim();
    process.stdout.write("IssueFlow password (hidden): ");
    hidden = true;
    const password = await rl.question("");
    hidden = false;
    process.stdout.write("\n");
    await request("/auth/login", { email, password });
    await populate(
      request,
      id,
      async (repo, count) =>
        (
          await rl.question(
            "Create up to " +
              count +
              " issues and sync them to GitHub? Type " +
              repo +
              " to confirm: ",
          )
        ).trim() === repo,
    );
  } finally {
    rl.close();
  }
}

if (import.meta.main)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
