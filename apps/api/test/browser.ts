import { randomBytes, randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { createServer } from "node:http";
import { once } from "node:events";
import { existsSync } from "node:fs";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { assertTestUri } from "./isolation.js";

const file = new URL("../.env", import.meta.url);
if (existsSync(file)) process.loadEnvFile(file);
const uri = process.env.MONGODB_TEST_URI;
assertTestUri(uri, process.env.MONGODB_URI);
const connection = mongoose.createConnection();
const prefix = "browser_" + randomUUID().replaceAll("-", "") + "_";
const server = createServer();
try {
  try {
    await connection.openUri(uri, {
      dbName: "issueflow_test",
      serverSelectionTimeoutMS: 5000,
    });
    if (connection.name !== "issueflow_test") throw Error();
    const hello = await connection.db!.command({ hello: 1 });
    if (!hello.setName || !hello.isWritablePrimary) throw Error();
  } catch {
    throw Error("Cannot verify test replica set");
  }
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw Error("Missing port");
  const origin = "http://127.0.0.1:" + address.port;
  server.on(
    "request",
    createApp(
      origin,
      {
        state: () => "connected",
        ping: async () => connection.readyState === 1,
      },
      true,
      {
        connection,
        prefix,
        secret: randomBytes(64).toString("hex"),
        secure: false,
        vercel: false,
      },
    ),
  );
  const script = fileURLToPath(
    new URL("../../web/e2e/browser.mjs", import.meta.url),
  );
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [script, origin],
    {
      env: {
        ...process.env,
        JWT_SECRET: "",
        MONGODB_URI: "",
        MONGODB_TEST_URI: "",
      },
    },
  );
  console.log(stdout);
} finally {
  server.close();
  try {
    if (connection.readyState === 1 && connection.name === "issueflow_test") {
      for (const suffix of ["users", "auth_windows"]) {
        const name = prefix + suffix;
        if (await connection.db!.listCollections({ name }).hasNext())
          await connection.db!.dropCollection(name);
      }
    }
  } finally {
    await connection.close();
  }
}
