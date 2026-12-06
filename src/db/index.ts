import { drizzle } from "drizzle-orm/netlify-db";
import * as schema from "./schema";

const createDb = () => drizzle({ schema });
type Database = ReturnType<typeof createDb>;

const globalForDb = globalThis as typeof globalThis & {
  __auralisDb?: Database;
};

/**
 * Returns the Netlify Database client. The connection is configured
 * automatically by Netlify and created on first use, so importing this module
 * never requires database credentials (e.g. during `next build`).
 */
export function getDb(): Database {
  if (!globalForDb.__auralisDb) {
    globalForDb.__auralisDb = createDb();
  }
  return globalForDb.__auralisDb;
}

/** Lazily-initialised client, usable exactly like a regular Drizzle instance. */
export const db = new Proxy({} as Database, {
  get(_target, prop) {
    const instance = getDb();
    const value = Reflect.get(instance, prop, instance);
    return typeof value === "function" ? value.bind(instance) : value;
  },
});
