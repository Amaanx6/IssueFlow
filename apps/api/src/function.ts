import { createApp } from "./app.js";
import { database, ensureConnection } from "./config/database.js";
import { env, authConfig } from "./config/env.js";

export default createApp(
  env.WEB_ORIGIN,
  {
    state: database.state,
    async ready() {
      await ensureConnection(env.MONGODB_URI);
      return database.ping();
    },
    async ping() {
      await ensureConnection(env.MONGODB_URI);
      return database.state() === "connected";
    },
  },
  false,
  authConfig,
);
