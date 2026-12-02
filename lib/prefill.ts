import { CASE_STUDIES, SERVICES, type IndustryId, type ServiceId } from "./catalog";

export type Prefill = { services: ServiceId[]; industry: IndustryId | ""; client: string };

// Deep links: /?service=cloud or /?from=<case-study-slug>. Unknown values are ignored.
export function readPrefill(query: Record<string, string | string[] | undefined>): Prefill {
  const study = CASE_STUDIES.find((c) => c.slug === query.from);
  const wanted = [query.service ?? [], study?.services ?? []].flat();
  const services = [...new Set(wanted)].filter((s): s is ServiceId => Object.hasOwn(SERVICES, s));
  return { services, industry: study?.industry ?? "", client: study?.client ?? "" };
}
