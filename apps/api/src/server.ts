import { env, authConfig } from "./config/env.js";
import { database, connect, disconnect } from "./config/database.js";
import { createApp } from "./app.js";

const server = createApp(
  env.WEB_ORIGIN,
  database,
  env.NODE_ENV === "production",
  authConfig,
).listen(env.PORT, () => {
  console.info("API listening on", env.PORT);
  void connect(env.MONGODB_URI);
});
function shutdown() {
  const deadline = setTimeout(() => server.closeAllConnections(), 5000);
  server.close(async () => {
    clearTimeout(deadline);
    await disconnect();
  });
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
