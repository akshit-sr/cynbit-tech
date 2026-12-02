import { db } from "../lib/db";

await db().file(`${import.meta.dir}/schema.sql`);
await db().end();
console.log("Database is ready.");
