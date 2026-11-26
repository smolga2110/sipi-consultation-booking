import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const connection = globalThis as typeof globalThis & { consultationPool?: Pool };
export const pool = connection.consultationPool ?? new Pool({ connectionString: process.env.DATABASE_URL });
if (process.env.NODE_ENV !== "production") connection.consultationPool = pool;
export const db = drizzle(pool, { schema });
