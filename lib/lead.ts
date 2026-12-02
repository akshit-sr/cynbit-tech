import type { Answers } from "./blueprint";
import { BUDGETS, DEADLINES, INDUSTRIES, SERVICES } from "./catalog";

export type Lead = {
  id: string;
  name: string;
  email: string;
  company: string;
  details: string;
  answers: Answers;
};

export type LeadErrors = Record<string, string>;

export const LIMITS = { name: 100, email: 254, company: 100, currentStack: 500, details: 2000 };

export const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// hasOwn, not `in`: "constructor" must not count as a valid choice.
const isKey = <T extends object>(options: T, value: unknown): value is keyof T =>
  typeof value === "string" && Object.hasOwn(options, value);

export function parseLead(
  form: FormData,
): { ok: true; lead: Lead } | { ok: false; errors: LeadErrors } {
  const errors: LeadErrors = {};

  const text = (field: keyof typeof LIMITS): string => {
    const raw = form.get(field);
    // Control characters other than tab and newline go; Postgres rejects NUL outright.
    const value =
      typeof raw === "string"
        ? raw.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim()
        : "";
    if (value.length > LIMITS[field]) errors[field] = `Use ${LIMITS[field]} characters or fewer.`;
    return value;
  };

  const name = text("name");
  const email = text("email");
  const company = text("company");
  const currentStack = text("currentStack");
  const details = text("details");
  if (!name) errors.name = "Enter your name.";
  if (!errors.email && !EMAIL.test(email)) errors.email = "Enter a valid email address.";
  if (form.get("consent") !== "on") errors.consent = "Agree to your details being stored.";

  const id = form.get("id") || crypto.randomUUID();
  if (typeof id !== "string" || !UUID.test(id)) errors.id = "Reload the page and try again.";

  const services = [...new Set(form.getAll("services"))];
  const known = services.filter((s) => isKey(SERVICES, s));
  if (known.length === 0 || known.length !== services.length)
    errors.services = "Choose at least one goal from the list.";

  const industry = form.get("industry");
  const deadline = form.get("deadline");
  const budget = form.get("budget");
  if (!isKey(INDUSTRIES, industry)) errors.industry = "Choose an industry.";
  if (!isKey(DEADLINES, deadline)) errors.deadline = "Choose a deadline.";
  if (!isKey(BUDGETS, budget)) errors.budget = "Choose a budget.";

  if (
    Object.keys(errors).length > 0 ||
    typeof id !== "string" ||
    !isKey(INDUSTRIES, industry) ||
    !isKey(DEADLINES, deadline) ||
    !isKey(BUDGETS, budget)
  )
    return { ok: false, errors };

  const answers: Answers = { services: known, industry, deadline, budget, currentStack };
  return { ok: true, lead: { id, name, email, company, details, answers } };
}
