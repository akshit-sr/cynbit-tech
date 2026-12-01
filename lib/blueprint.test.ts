import { describe, expect, test } from "bun:test";
import { buildBlueprint, type Answers } from "./blueprint";
import {
  CASE_STUDIES,
  DEADLINES,
  INDUSTRIES,
  PHASES,
  SERVICES,
  type DeadlineId,
  type IndustryId,
  type ServiceId,
} from "./catalog";

const base: Answers = {
  services: ["full-stack"],
  industry: "other",
  deadline: "3-months",
  budget: "2k-10k",
  currentStack: "",
};
const build = (change: Partial<Answers> = {}) => buildBlueprint({ ...base, ...change });
const serviceIds = Object.keys(SERVICES) as ServiceId[];

test("catalog has 12 services, 13 unique case studies and shares that sum to 100", () => {
  expect(serviceIds).toHaveLength(12);
  expect(new Set(CASE_STUDIES.map((c) => c.slug)).size).toBe(13);
  expect(PHASES.reduce((sum, p) => sum + p.share, 0)).toBe(100);
});

describe("services", () => {
  test("list picks first, then pairings, with reasons and no duplicates", () => {
    const { services } = build({ services: ["legacy-migration", "backend"] });
    expect(services.map((s) => [s.id, s.reason])).toEqual([
      ["legacy-migration", "You chose: Modernize an old system"],
      ["backend", "You chose: Make our backend faster or more reliable"],
      ["cloud", "Worth considering with Backend systems"],
    ]);
    expect(build({ services: ["cloud", "cloud"] }).services).toHaveLength(1);
  });

  test("build for every service with at most one pairing", () => {
    for (const id of serviceIds) {
      const ids = build({ services: [id] }).services.map((s) => s.id);
      expect(ids[0]).toBe(id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.length).toBeLessThanOrEqual(2);
    }
  });
});

describe("phases", () => {
  test("are contiguous, non-empty and end on the deadline", () => {
    for (const deadline of Object.keys(DEADLINES) as DeadlineId[]) {
      const total = DEADLINES[deadline].days;
      if (total === null) continue;
      let next = 1;
      for (const { days } of build({ deadline }).phases) {
        expect(days!.from).toBe(next);
        expect(days!.to).toBeGreaterThanOrEqual(days!.from);
        next = days!.to + 1;
      }
      expect(next - 1).toBe(total);
    }
  });

  test("have no days without a fixed date", () => {
    expect(build({ deadline: "flexible" }).phases.every((p) => p.days === null)).toBe(true);
  });
});

describe("case studies", () => {
  test("rank a service and industry match first and explain it", () => {
    const [first] = build({ services: ["ai-integration"], industry: "health" }).caseStudies;
    expect(first).toEqual({
      slug: "wizhealth-ai-diagnostic",
      client: "WizHealth",
      title: "AI diagnostic triage",
      url: "https://cynbit.in/case-studies/wizhealth-ai-diagnostic",
      reason: "Matches on: AI stack integration, Healthcare",
    });
  });

  test("rank a service match above an industry-only match", () => {
    const slugs = build({ services: ["technical-seo"], industry: "health" }).caseStudies.map((c) => c.slug);
    expect(slugs[0]).toBe("retail-seo-growth");
    expect(slugs).toHaveLength(3);
  });

  test("are empty rather than padded when nothing matches", () => {
    expect(build({ services: ["voice-agents"], industry: "other" }).caseStudies).toEqual([]);
  });

  test("never exceed three and always share a service or industry", () => {
    for (const service of serviceIds)
      for (const industry of Object.keys(INDUSTRIES) as IndustryId[]) {
        const matches = build({ services: [service], industry }).caseStudies;
        expect(matches.length).toBeLessThanOrEqual(3);
        for (const { slug } of matches) {
          const study = CASE_STUDIES.find((c) => c.slug === slug)!;
          expect(study.services.includes(service) || study.industry === industry).toBe(true);
        }
      }
  });
});

describe("flags and questions", () => {
  const flagged = (text: string, change: Partial<Answers>) =>
    build(change).flags.some((f) => f.includes(text));

  test("flag only when the rule applies", () => {
    const two: ServiceId[] = ["full-stack", "funnel"];
    expect(build().flags).toEqual([]);
    expect(flagged("tight", { deadline: "1-month", services: two })).toBe(true);
    expect(flagged("tight", { deadline: "1-month" })).toBe(false);
    expect(flagged("budget", { budget: "under-2k", services: two })).toBe(true);
    expect(flagged("budget", { budget: "under-2k" })).toBe(false);
    expect(flagged("many goals", { services: serviceIds.slice(0, 4) })).toBe(true);
    expect(flagged("many goals", { services: serviceIds.slice(0, 3) })).toBe(false);
    expect(flagged("Health data", { industry: "health" })).toBe(true);
    expect(flagged("regulatory", { industry: "finance" })).toBe(true);
    expect(flagged("migration effort", { services: ["legacy-migration"], currentStack: " " })).toBe(true);
    expect(flagged("migration effort", { services: ["legacy-migration"], currentStack: "PHP" })).toBe(false);
  });

  test("duplicate picks do not count as several goals", () => {
    expect(build({ deadline: "1-month", services: ["cloud", "cloud"] }).flags).toEqual([]);
  });

  test("ask about each pick plus any open budget or date", () => {
    expect(build({ services: ["cloud", "funnel"] }).questions).toHaveLength(2);
    expect(build({ budget: "unsure", deadline: "flexible" }).questions).toHaveLength(3);
  });
});
