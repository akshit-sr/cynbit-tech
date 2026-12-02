import { expect, test } from "bun:test";
import { LIMITS, parseLead } from "./lead";

type Fields = Record<string, string | string[] | null>;

const valid: Fields = {
  id: "7b0c1f0e-3d56-4d1c-9a55-0c8f5a4f2b11",
  services: ["full-stack"],
  industry: "retail",
  deadline: "3-months",
  budget: "unsure",
  name: "Test Person",
  email: "test@example.com",
  consent: "on",
};

function parse(change: Fields = {}) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ ...valid, ...change }))
    for (const item of Array.isArray(value) ? value : value === null ? [] : [value])
      form.append(key, item);
  return parseLead(form);
}
const errorFields = (change: Fields) => {
  const result = parse(change);
  return result.ok ? [] : Object.keys(result.errors);
};
const lead = (change: Fields) => {
  const result = parse(change);
  if (!result.ok) throw new Error(JSON.stringify(result.errors));
  return result.lead;
};

test("accepts a valid form and fills optional fields", () => {
  expect(lead({})).toEqual({
    id: valid.id as string,
    name: "Test Person",
    email: "test@example.com",
    company: "",
    details: "",
    answers: {
      services: ["full-stack"],
      industry: "retail",
      deadline: "3-months",
      budget: "unsure",
      currentStack: "",
    },
  });
});

test("creates an id when the form has none, and rejects a malformed one", () => {
  expect(lead({ id: null }).id).toMatch(/^[0-9a-f-]{36}$/);
  expect(errorFields({ id: "1; drop table blueprints" })).toEqual(["id"]);
});

test("names each field that is missing or not on the list", () => {
  for (const field of ["services", "industry", "deadline", "budget", "name", "email", "consent"])
    expect(errorFields({ [field]: null })).toEqual([field]);
  for (const field of ["services", "industry", "deadline", "budget"])
    for (const bad of ["nope", "constructor", "__proto__"])
      expect(errorFields({ [field]: bad })).toEqual([field]);
  expect(errorFields({ services: ["full-stack", "nope"] })).toEqual(["services"]);
});

test("checks email shape", () => {
  for (const email of ["a", "a@b", "a b@c.de", "a@b@c.de"])
    expect(errorFields({ email })).toEqual(["email"]);
});

test("allows text at its limit and rejects one character more", () => {
  for (const [field, limit] of Object.entries(LIMITS)) {
    const fit = (n: number) => (field === "email" ? "@b.co".padStart(n, "a") : "x".repeat(n));
    expect(errorFields({ [field]: fit(limit) })).toEqual([]);
    expect(errorFields({ [field]: fit(limit + 1) })).toEqual([field]);
  }
});

test("removes duplicate goals and control characters but keeps line breaks", () => {
  expect(lead({ services: ["cloud", "cloud"] }).answers.services).toEqual(["cloud"]);
  expect(lead({ details: " one\r\ntwo\u0000 " }).details).toBe("one\ntwo");
  expect(errorFields({ name: " \u0000 " })).toEqual(["name"]);
});
