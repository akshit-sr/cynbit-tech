// Services, process phases and case studies are from cynbit.in (December 2026).
// Case-study tags and phase shares are this prototype's own reading of that content.

type Service = {
  name: string;
  group: string;
  goal: string;
  question: string;
  pairsWith?: string;
};

export const SERVICES = {
  "ai-agents": {
    name: "Autonomous agents",
    group: "AI automation",
    goal: "Have an AI assistant handle leads or coordination",
    question: "Which decisions may the agent make alone, and which need a person?",
    pairsWith: "ai-integration",
  },
  "llm-automation": {
    name: "LLM automation",
    group: "AI automation",
    goal: "Cut manual data entry or document handling",
    question: "Which documents or data take the most time, and how many arrive each week?",
  },
  "voice-agents": {
    name: "AI voice agents",
    group: "AI automation",
    goal: "Answer or make calls with a voice assistant",
    question: "Which calls and languages should the voice agent cover first?",
    pairsWith: "ai-integration",
  },
  "ai-integration": {
    name: "AI stack integration",
    group: "AI automation",
    goal: "Add AI to a product or tools we already use",
    question: "Which existing tools need the AI features, and do they have APIs?",
  },
  "full-stack": {
    name: "Full-stack development",
    group: "Software and cloud",
    goal: "Build a new web or mobile app",
    question: "Who are the first users, and what is the one task they must complete?",
  },
  backend: {
    name: "Backend systems",
    group: "Software and cloud",
    goal: "Make our backend faster or more reliable",
    question: "What load do you see today, and where does the system fail first?",
    pairsWith: "cloud",
  },
  cloud: {
    name: "Cloud infrastructure",
    group: "Software and cloud",
    goal: "Move to the cloud or scale on it",
    question: "Where is it hosted today, and how much downtime is acceptable?",
  },
  "legacy-migration": {
    name: "Legacy migration",
    group: "Software and cloud",
    goal: "Modernize an old system",
    question: "Which parts of the old system must keep running during the change?",
    pairsWith: "backend",
  },
  "performance-ads": {
    name: "Performance ads",
    group: "Digital marketing",
    goal: "Get more leads from paid ads",
    question: "What does a qualified lead cost you today, and on which channels?",
    pairsWith: "funnel",
  },
  "technical-seo": {
    name: "Technical SEO",
    group: "Digital marketing",
    goal: "Be found more often in search",
    question: "Which searches and locations matter most to you?",
  },
  "crm-automation": {
    name: "CRM automation",
    group: "Digital marketing",
    goal: "Follow up with leads automatically",
    question: "Which CRM do you use, and where do leads go quiet?",
  },
  funnel: {
    name: "Funnel optimization",
    group: "Digital marketing",
    goal: "Turn more visitors into customers",
    question: "Where do visitors drop off today, and how do you measure it?",
  },
} as const satisfies Record<string, Service>;
export type ServiceId = keyof typeof SERVICES;

export const INDUSTRIES = {
  health: "Healthcare",
  retail: "Retail and fashion",
  education: "Education",
  finance: "Finance and payments",
  food: "Food and supply chain",
  media: "Media and entertainment",
  marketing: "Marketing and agencies",
  other: "Something else",
} as const;
export type IndustryId = keyof typeof INDUSTRIES;

export const DEADLINES = {
  "1-month": { label: "Within a month", days: 28 },
  "3-months": { label: "Within 3 months", days: 91 },
  "6-months": { label: "Within 6 months", days: 182 },
  flexible: { label: "No fixed date", days: null },
} as const;
export type DeadlineId = keyof typeof DEADLINES;

export const BUDGETS = {
  "under-2k": "Under $2,000",
  "2k-10k": "$2,000 to $10,000",
  "over-10k": "Over $10,000",
  unsure: "Not sure yet",
} as const;
export type BudgetId = keyof typeof BUDGETS;

// ponytail: fixed shares (sum 100) for every project; replace with Cynbit's delivery data.
export const PHASES = [
  { name: "Discovery and audit", share: 10 },
  { name: "Strategy and blueprinting", share: 10 },
  { name: "High-fidelity design", share: 15 },
  { name: "Technical implementation", share: 40 },
  { name: "Quality and integrity check", share: 15 },
  { name: "Deployment and evolution", share: 10 },
] as const;

export type CaseStudy = {
  slug: string;
  client: string;
  title: string;
  industry: Exclude<IndustryId, "other"> | null;
  services: readonly ServiceId[];
};

export const CASE_STUDIES: readonly CaseStudy[] = [
  { slug: "wizhealth-ai-diagnostic", client: "WizHealth", title: "AI diagnostic triage", industry: "health", services: ["ai-integration"] },
  { slug: "pragya-healths-remote-monitoring", client: "Pragya Healths", title: "Remote patient monitoring", industry: "health", services: ["full-stack"] },
  { slug: "wild-basil-supply-chain", client: "Wild Basil", title: "Food supply chain transparency", industry: "food", services: ["full-stack"] },
  { slug: "sofiasa-erp-modernization", client: "Sofiasa", title: "ERP modernization", industry: null, services: ["legacy-migration", "full-stack"] },
  { slug: "econtentprep-adaptive-learning", client: "EContentPrep", title: "Adaptive learning pathways", industry: "education", services: ["full-stack", "ai-integration"] },
  { slug: "cloudy-tales-collaboration", client: "Cloudy Tales", title: "Real-time collaborative writing", industry: "media", services: ["backend", "cloud"] },
  { slug: "urban-wardrobe-ar-integration", client: "Urban Wardrobe", title: "AR virtual try-on", industry: "retail", services: ["full-stack"] },
  { slug: "evento-ticketing-scalability", client: "Evento", title: "Scaling real-time ticketing", industry: "media", services: ["backend", "cloud"] },
  { slug: "marketing-addict-ai-optimization", client: "Marketing Addict", title: "AI campaign optimization", industry: "marketing", services: ["ai-integration", "performance-ads"] },
  { slug: "fashion-headless-commerce", client: "EliteVogue", title: "Headless commerce", industry: "retail", services: ["full-stack", "legacy-migration"] },
  { slug: "retail-seo-growth", client: "TrendMart", title: "Hyper-local SEO", industry: "retail", services: ["technical-seo", "funnel"] },
  { slug: "healthcare-cloud-migration", client: "CarePlus Health", title: "Health data cloud migration", industry: "health", services: ["cloud"] },
  { slug: "fintech-payments-evolution", client: "GlobalPay", title: "Cross-border payments", industry: "finance", services: ["backend", "cloud"] },
];
