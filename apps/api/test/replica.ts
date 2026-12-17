import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { beforeAll, afterAll } from "vitest";
import mongoose from "mongoose";
import { assertTestUri } from "./isolation.js";
export function testReplica(suffixes: string[]) {
  const prefix = "run_" + randomUUID().replaceAll("-", "") + "_";
  const connection = mongoose.createConnection();
  beforeAll(async () => {
    const file = new URL("../.env", import.meta.url);
    if (existsSync(file)) process.loadEnvFile(file);
    const uri = process.env.MONGODB_TEST_URI;
    assertTestUri(uri, process.env.MONGODB_URI);
    try {
      await connection.openUri(uri, {
        dbName: "issueflow_test",
        serverSelectionTimeoutMS: 5000,
      });
      if (connection.name !== "issueflow_test") throw Error();
      const hello = await connection.db!.command({ hello: 1 });
      if (!hello.setName || !hello.isWritablePrimary) throw Error();
    } catch {
      throw Error("Unable to verify writable test replica set");
    }
  });

  afterAll(async () => {
    try {
      if (connection.readyState === 1 && connection.name === "issueflow_test") {
        for (const suffix of suffixes) {
          const name = prefix + suffix;
          if (await connection.db!.listCollections({ name }).hasNext())
            await connection.db!.dropCollection(name);
        }
      }
    } finally {
      await connection.close();
    }
  });

  return { prefix, connection };
}
