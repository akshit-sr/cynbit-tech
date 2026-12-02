import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test";
import { db, getProject, saveLead } from "@/lib/db";
import { parseLead } from "@/lib/lead";
import { POST } from "./route";

const url = process.env.TEST_DATABASE_URL;
const used: string[] = [];

function makeForm(change: Record<string, string> = {}) {
  const id = crypto.randomUUID();
  used.push(id);
  const fields = {
    id,
    services: "full-stack",
    industry: "retail",
    deadline: "3-months",
    budget: "unsure",
    name: "Robert'); drop table blueprints;--",
    email: "test@example.com",
    consent: "on",
    ...change,
  };
  return new URLSearchParams(fields);
}

function post(body: string, headers: Record<string, string> = {}) {
  return POST(
    new Request("http://localhost/api/blueprint", {
      method: "POST",
      body,
      headers: {
        accept: "application/json",
        "content-type": "application/x-www-form-urlencoded",
        "content-length": String(body.length),
        ...headers,
      },
    }),
  );
}

describe("without a database", () => {
  test("rejects bad requests before saving", async () => {
    const tooLong = { "content-length": "32001" };
    expect((await post("", tooLong)).status).toBe(413);
    expect((await post("", { "content-length": "x" })).status).toBe(411);
    expect((await post("{}", { "content-type": "application/json" })).status).toBe(400);
    const invalid = await post(makeForm({ email: "nope" }).toString());
    expect(invalid.status).toBe(422);
    expect(Object.keys((await invalid.json()).errors)).toEqual(["email"]);
  });

  test("answers plain form posts with text, not JSON", async () => {
    const response = await post(makeForm({ email: "nope" }).toString(), { accept: "text/html" });
    expect(response.headers.get("content-type")).toStartWith("text/plain");
    expect(await response.text()).toContain("Enter a valid email address.");
  });

  test("returns 503 and logs no personal data when saving fails", async () => {
    const before = process.env.DATABASE_URL;
    delete process.env.DATABASE_URL;
    const log = spyOn(console, "error").mockImplementation(() => {});
    const response = await post(makeForm().toString());
    expect(response.status).toBe(503);
    expect(JSON.stringify(log.mock.calls)).not.toContain("test@example.com");
    log.mockRestore();
    if (before) process.env.DATABASE_URL = before;
  });
});

describe.skipIf(!url)("with a database", () => {
  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    await db().file(`${process.cwd()}/db/schema.sql`);
  });
  afterAll(async () => {
    await db()`delete from blueprints where id in ${db()(used)}`;
    await db().end();
  });
  const rows = (id: string) => db()`select * from blueprints where id = ${id}`;

  test("stores the lead exactly as sent", async () => {
    const form = makeForm();
    const response = await post(form.toString());
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: form.get("id") });
    const [row] = await rows(form.get("id")!);
    expect(row!.name).toBe("Robert'); drop table blueprints;--");
    expect(row!.answers.services).toEqual(["full-stack"]);
  });

  test("reads back the plan without contact details, and nothing for unknown ids", async () => {
    const form = makeForm({ details: "Two shops" });
    await post(form.toString());
    const project = await getProject(form.get("id")!);
    expect(Object.keys(project!).sort()).toEqual(["answers", "details"]);
    expect(project!.details).toBe("Two shops");
    expect(await getProject(crypto.randomUUID())).toBeNull();
    expect(await getProject("1 or 1=1")).toBeNull();
  });

  test("redirects plain form posts to the blueprint", async () => {
    const form = makeForm();
    const response = await post(form.toString(), { accept: "text/html" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`/blueprint/${form.get("id")}`);
  });

  test("saves one row when the same submission is retried at once", async () => {
    const body = makeForm();
    const responses = await Promise.all(Array.from({ length: 8 }, () => post(body.toString())));
    expect(responses.map((r) => r.status)).toEqual(Array(8).fill(201));
    expect(await rows(body.get("id")!)).toHaveLength(1);
  });

  test("saves nothing when the honeypot is filled", async () => {
    const form = makeForm({ website: "spam" });
    expect((await post(form.toString())).status).toBe(201);
    expect(await rows(form.get("id")!)).toHaveLength(0);
  });

  test("caps new leads but still accepts a retry of a saved one", async () => {
    const leadOf = (body: URLSearchParams) => {
      const form = new FormData();
      body.forEach((value, key) => form.append(key, value));
      const result = parseLead(form);
      if (!result.ok) throw new Error("invalid test lead");
      return result.lead;
    };
    const saved = leadOf(makeForm());
    expect(await saveLead(saved)).toBe("saved");
    expect(await saveLead(saved, 0)).toBe("saved");
    expect(await saveLead(leadOf(makeForm()), 0)).toBe("capped");
  });
});
