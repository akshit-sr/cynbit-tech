import {
  CASE_STUDIES,
  DEADLINES,
  INDUSTRIES,
  PHASES,
  SERVICES,
  type BudgetId,
  type DeadlineId,
  type IndustryId,
  type ServiceId,
} from "./catalog";

export type Answers = {
  services: ServiceId[];
  industry: IndustryId;
  deadline: DeadlineId;
  budget: BudgetId;
  currentStack: string;
};

export type Blueprint = {
  services: { id: ServiceId; name: string; group: string; reason: string }[];
  // Days are 1-based and inclusive; null when there is no fixed date.
  phases: { name: string; share: number; days: { from: number; to: number } | null }[];
  caseStudies: { slug: string; client: string; title: string; url: string; reason: string }[];
  flags: string[];
  questions: string[];
};

function pairOf(id: ServiceId): ServiceId | undefined {
  const service = SERVICES[id];
  return "pairsWith" in service ? service.pairsWith : undefined;
}

function recommend(picked: ServiceId[]): Blueprint["services"] {
  const reasons = new Map<ServiceId, string>();
  for (const id of picked) reasons.set(id, `You chose: ${SERVICES[id].goal}`);
  for (const id of picked) {
    const pair = pairOf(id);
    if (pair && !reasons.has(pair)) reasons.set(pair, `Worth considering with ${SERVICES[id].name}`);
  }
  return [...reasons].map(([id, reason]) => ({
    id,
    name: SERVICES[id].name,
    group: SERVICES[id].group,
    reason,
  }));
}

function schedule(deadline: DeadlineId): Blueprint["phases"] {
  const total = DEADLINES[deadline].days;
  let share = 0;
  let previousEnd = 0;
  return PHASES.map((phase) => {
    if (total === null) return { ...phase, days: null };
    share += phase.share;
    const from = previousEnd + 1;
    // Rounding the running total keeps phases gap-free and ends exactly on the deadline.
    previousEnd = Math.round((total * share) / 100);
    return { ...phase, days: { from, to: previousEnd } };
  });
}

function matchCaseStudies(picked: ServiceId[], industry: IndustryId): Blueprint["caseStudies"] {
  return CASE_STUDIES.map((study) => {
    const shared = study.services.filter((id) => picked.includes(id));
    const sameIndustry = study.industry === industry;
    const reasons: string[] = shared.map((id) => SERVICES[id].name);
    if (sameIndustry) reasons.push(INDUSTRIES[industry]);
    return { study, reasons, score: shared.length * 2 + (sameIndustry ? 1 : 0) };
  })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ study, reasons }) => ({
      slug: study.slug,
      client: study.client,
      title: study.title,
      url: `https://cynbit.in/case-studies/${study.slug}`,
      reason: `Matches on: ${reasons.join(", ")}`,
    }));
}

function findFlags(a: Answers): string[] {
  const flags: string[] = [];
  if (a.deadline === "1-month" && a.services.length > 1)
    flags.push("Several goals within a month is tight. Consider launching one first.");
  if (a.services.length > 3)
    flags.push("This covers many goals. Rank them so the first release stays small.");
  if (a.budget === "under-2k" && a.services.length > 1)
    flags.push("The budget may not cover every goal. Agree which one comes first.");
  if (a.industry === "health")
    flags.push("Health data may need privacy and compliance checks before design starts.");
  if (a.industry === "finance")
    flags.push("Payments or financial data may need regulatory and security review.");
  if (a.services.includes("legacy-migration") && !a.currentStack.trim())
    flags.push("The current system is not described yet, so migration effort is unknown.");
  return flags;
}

function findQuestions(a: Answers): string[] {
  const questions: string[] = a.services.map((id) => SERVICES[id].question);
  if (a.budget === "unsure") questions.push("What budget range would make this worthwhile?");
  if (a.deadline === "flexible") questions.push("Is there an event or date that would set the pace?");
  return questions;
}

export function buildBlueprint(answers: Answers): Blueprint {
  const services = [...new Set(answers.services)];
  const a = { ...answers, services };
  return {
    services: recommend(services),
    phases: schedule(a.deadline),
    caseStudies: matchCaseStudies(services, a.industry),
    flags: findFlags(a),
    questions: findQuestions(a),
  };
}
