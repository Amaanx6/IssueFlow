import { createApp } from "./app.js";
import { database, ensureConnection } from "./config/database.js";
import { env } from "./config/env.js";

export default createApp(env.WEB_ORIGIN, {
  state: database.state,
  async ping() {
    await ensureConnection(env.MONGODB_URI);
    return database.ping();
  },
});
