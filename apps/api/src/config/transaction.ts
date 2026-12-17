import type { Connection, ClientSession } from "mongoose";

export async function transaction<T>(
  connection: Connection,
  work: (session: ClientSession) => Promise<T>,
) {
  const hello = await connection.db?.command({ hello: 1 }, { timeoutMS: 2500 });
  if (!hello?.setName && hello?.msg !== "isdbgrid")
    throw Error("Transactions require a replica set or sharded cluster.");
  return connection.transaction(work);
}
