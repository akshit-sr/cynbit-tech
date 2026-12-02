import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { buildBlueprint } from "@/lib/blueprint";
import { BUDGETS, DEADLINES, INDUSTRIES } from "@/lib/catalog";
import { getProject } from "@/lib/db";
import { ShareButtons } from "./share-buttons";

export const metadata: Metadata = { title: "Your project blueprint | Concept prototype" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 print:mt-6">
      <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

const card = "rounded-lg border border-line bg-white p-4 break-inside-avoid";
const bullets = "mt-3 list-disc space-y-2 pl-5";

export default async function BlueprintPage({ params }: { params: Promise<{ id: string }> }) {
  const project = await getProject((await params).id);
  if (!project) notFound();

  const { answers, details } = project;
  const plan = buildBlueprint(answers);
  const facts = [
    ["Industry", INDUSTRIES[answers.industry]],
    ["Deadline", DEADLINES[answers.deadline].label],
    ["Budget", BUDGETS[answers.budget]],
    ["Current tools", answers.currentStack],
    ["Your notes", details],
  ].filter(([, value]) => value);

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14 print:py-4">
      <h1 className="text-4xl font-extrabold tracking-tight text-balance">Your project blueprint</h1>
      <p className="mt-3 text-lg text-muted">
        Saved. Anyone with this link can see the plan, but not your name or email.
      </p>
      <ShareButtons />

      <dl className="mt-8 grid gap-4 sm:grid-cols-3">
        {facts.map(([label, value], index) => (
          <div key={label} className={index > 2 ? "min-w-0 sm:col-span-3" : "min-w-0"}>
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="font-semibold whitespace-pre-wrap wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>

      <Section title="Suggested services">
        <ul className="mt-3 grid gap-3">
          {plan.services.map((service) => (
            <li key={service.id} className={card}>
              <p className="text-sm text-primary">{service.group}</p>
              <p className="font-bold">{service.name}</p>
              <p className="text-muted">{service.reason}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section title="Phased timeline">
        <p className="mt-1 text-muted">
          An illustration that divides your deadline across Cynbit&apos;s six phases. It is not an
          estimate from Cynbit.
        </p>
        <ol className="mt-4 space-y-3">
          {plan.phases.map((phase, index) => {
            const start = plan.phases.slice(0, index).reduce((sum, p) => sum + p.share, 0);
            return (
              <li key={phase.name} className="break-inside-avoid">
                <div className="flex flex-wrap justify-between gap-x-4">
                  <span className="font-semibold">
                    {index + 1}. {phase.name}
                  </span>
                  <span className="text-muted">
                    {phase.days
                      ? `Days ${phase.days.from} to ${phase.days.to}`
                      : `${phase.share}% of the time`}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1 h-2 rounded-full bg-line print:[print-color-adjust:exact]">
                  <div
                    className="h-2 rounded-full bg-primary print:[print-color-adjust:exact]"
                    style={{ marginLeft: `${start}%`, width: `${phase.share}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      </Section>

      <Section title="Relevant work">
        {plan.caseStudies.length === 0 ? (
          <p className="mt-3 text-muted">No published case study matches these goals closely.</p>
        ) : (
          <ul className="mt-3 grid gap-3">
            {plan.caseStudies.map((study) => (
              <li key={study.slug} className={card}>
                <a href={study.url} className="font-bold text-primary underline underline-offset-4">
                  {study.client}: {study.title}
                </a>
                <p className="text-muted">{study.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {plan.flags.length > 0 && (
        <Section title="Worth checking early">
          <ul className={bullets}>
            {plan.flags.map((flag) => (
              <li key={flag}>{flag}</li>
            ))}
          </ul>
        </Section>
      )}

      <Section title="Questions for the first call">
        <ul className={bullets}>
          {plan.questions.map((question) => (
            <li key={question}>{question}</li>
          ))}
        </ul>
      </Section>

      <p className="mt-10 print:hidden">
        <Link href="/" className="font-semibold text-primary underline underline-offset-4">
          Start another blueprint
        </Link>
      </p>
    </main>
  );
}
