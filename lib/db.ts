import postgres from "postgres";
import { UUID, type Lead } from "./lead";

// Kept on globalThis so hot reloads in development reuse the connection.
const store = globalThis as { blueprintDb?: postgres.Sql };

export function db(): postgres.Sql {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  // prepare: false keeps this working behind Supabase's transaction pooler.
  return (store.blueprintDb ??= postgres(process.env.DATABASE_URL, {
    max: 5,
    idle_timeout: 20,
    connect_timeout: 5,
    prepare: false,
    onnotice: () => {},
  }));
}

// ponytail: one global cap, so a flood blocks everyone for an hour; limit per IP if that happens.
const HOURLY_CAP = 200;

export async function saveLead(lead: Lead, cap = HOURLY_CAP): Promise<"saved" | "capped"> {
  const sql = db();
  const { id, name, email, company, details, answers } = lead;
  // A retry reuses its id, so it can never create a second row.
  const inserted = await sql`
    insert into blueprints (id, name, email, company, details, answers)
    select ${id}::uuid, ${name}, ${email}, ${company}, ${details}, ${sql.json(answers)}::jsonb
    where (select count(*) from blueprints where created_at > now() - interval '1 hour') < ${cap}
    on conflict (id) do nothing
    returning id`;
  if (inserted.length > 0) return "saved";
  const existing = await sql`select 1 from blueprints where id = ${id}`;
  return existing.length > 0 ? "saved" : "capped";
}

// Leaves out name, email and company: the page this feeds can be shared by link.
export async function getProject(id: string): Promise<Pick<Lead, "answers" | "details"> | null> {
  if (!UUID.test(id)) return null;
  const [row] = await db()<Pick<Lead, "answers" | "details">[]>`
    select answers, details from blueprints where id = ${id}`;
  return row ?? null;
}
