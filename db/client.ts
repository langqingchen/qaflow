import "server-only";

import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import fs from "node:fs";
import path from "node:path";
import * as schema from "@/db/schema";
import { initializeDatabase } from "@/db/init";

export type Database = LibSQLDatabase<typeof schema>;

type DatabaseHolder = {
  client: Client;
  db: Database;
  ready: Promise<void>;
};

declare global {
  // eslint-disable-next-line no-var
  var __qaflowDatabase: DatabaseHolder | undefined;
}

function resolveDatabaseConfig(): { url: string; authToken?: string } {
  const configuredUrl = process.env.DATABASE_URL?.trim();
  const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;

  if (configuredUrl) {
    return { url: configuredUrl, authToken };
  }

  const dataDir = path.join(process.cwd(), "data");
  fs.mkdirSync(dataDir, { recursive: true });
  const databasePath = path.join(dataDir, "qaflow.db").replace(/\\/g, "/");
  return { url: `file:${databasePath}` };
}

export function getDatabase(): Database {
  if (!globalThis.__qaflowDatabase) {
    const config = resolveDatabaseConfig();
    const client = createClient({
      url: config.url,
      authToken: config.authToken
    });
    const db = drizzle(client, { schema });
    const ready = initializeDatabase(client);
    globalThis.__qaflowDatabase = { client, db, ready };
  }

  return globalThis.__qaflowDatabase.db;
}

export async function ensureDatabase(): Promise<Database> {
  const db = getDatabase();
  await globalThis.__qaflowDatabase?.ready;
  return db;
}

export function resetDatabaseHolderForTests(): void {
  globalThis.__qaflowDatabase = undefined;
}
