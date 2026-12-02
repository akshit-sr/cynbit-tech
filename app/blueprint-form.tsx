"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { BUDGETS, DEADLINES, INDUSTRIES, SERVICES, type ServiceId } from "@/lib/catalog";
import { LIMITS } from "@/lib/lead";
import type { Prefill } from "@/lib/prefill";

const STEPS = [
  "What do you want to achieve?",
  "Where are you starting from?",
  "What are the limits?",
  "Who is this plan for?",
];
const LAST = STEPS.length - 1;
const SERVICE_IDS = Object.keys(SERVICES) as ServiceId[];
const GROUPS = [...new Set(SERVICE_IDS.map((id) => SERVICES[id].group))];

// Which step holds each field, so a server error can send the visitor back to it.
const FIELD_STEP: Record<string, number> = {
  services: 0, industry: 1, company: 1, currentStack: 1,
  deadline: 2, budget: 2, details: 2, name: 3, email: 3, consent: 3,
};
const DRAFT_KEY = "blueprint-draft";
const TIMEOUT_MS = 10_000;
const NOT_SAVED = "Your answers are still here.";
// Consent is always a fresh choice, so it is neither saved nor restored.
const NOT_IN_DRAFT = ["id", "website", "consent"];

// ponytail: a draft lives in this browser until it is sent or cleared; no expiry.
function saveDraft(form: HTMLFormElement) {
  const entries = [...new FormData(form)].filter(([name]) => !NOT_IN_DRAFT.includes(name));
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(entries));
  } catch {
    // Storage can be full or blocked; the form still works without a draft.
  }
}

function restoreDraft(form: HTMLFormElement): boolean {
  let entries: [string, string][];
  try {
    entries = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "[]");
  } catch {
    return false;
  }
  if (!Array.isArray(entries) || entries.length === 0) return false;
  for (const [name, value] of entries) {
    if (NOT_IN_DRAFT.includes(name)) continue;
    for (const element of form.querySelectorAll<HTMLInputElement>(`[name="${CSS.escape(name)}"]`)) {
      if (element.type === "checkbox" || element.type === "radio") {
        if (element.value === value) element.checked = true;
      } else element.value = value;
    }
  }
  return true;
}

type Status = { kind: "idle" } | { kind: "sending" } | { kind: "error"; messages: string[] };

const field =
  "mt-1 w-full rounded-lg border border-muted bg-white px-3 py-2.5 text-base";
const choice =
  "flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-white px-3 py-2.5 hover:border-primary has-checked:border-primary has-checked:bg-primary/5";
const primary =
  "cursor-pointer rounded-full bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark";
const secondary =
  "cursor-pointer rounded-full border border-muted px-6 py-3 font-bold hover:border-primary";

type FieldProps = { label: string; optional?: boolean; children: ReactNode };

function Field({ label, optional, children }: FieldProps) {
  return (
    <label className="block font-semibold">
      {label}
      {optional && <span className="font-normal text-muted"> (optional)</span>}
      {children}
    </label>
  );
}

type RadioProps = { legend: string; name: string; options: [value: string, label: string][] };

function Radios({ legend, name, options }: RadioProps) {
  return (
    <fieldset>
      <legend className="font-semibold">{legend}</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        {options.map(([value, label]) => (
          <label key={value} className={choice}>
            <input type="radio" name={name} value={value} required className="mt-1 accent-primary" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function BlueprintForm({ prefill }: { prefill: Prefill }) {
  // Until the script runs, every step is visible and the form posts on its own.
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const [needsGoal, setNeedsGoal] = useState(false);
  const [restored, setRestored] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const form = useRef<HTMLFormElement>(null);
  const id = useRef<HTMLInputElement>(null);

  // The id makes a double click or retry harmless. Changed answers are a new submission.
  const renewId = () => {
    if (id.current) id.current.value = crypto.randomUUID();
  };

  useEffect(() => {
    // A deep link is a fresh start, so it wins over an old draft.
    const linked = prefill.services.length > 0 || prefill.industry !== "";
    if (!linked) setRestored(restoreDraft(form.current!));
    renewId();
    setReady(true);
    // Once, on first load: later renders must not overwrite what the visitor typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function clearAnswers() {
    form.current!.reset();
    localStorage.removeItem(DRAFT_KEY);
    renewId();
    setRestored(false);
    setStatus({ kind: "idle" });
    goTo(0);
  }

  async function send() {
    setStatus({ kind: "sending" });
    try {
      const response = await fetch("/api/blueprint", {
        method: "POST",
        body: new FormData(form.current!),
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const body = await response.json().catch(() => ({}));
      if (response.status === 201 && typeof body.id === "string") {
        localStorage.removeItem(DRAFT_KEY);
        location.assign(`/blueprint/${body.id}`);
        return;
      }
      const errors: Record<string, string> = body.errors ?? {};
      const steps = Object.keys(errors).map((field) => FIELD_STEP[field] ?? step);
      if (steps.length > 0 && Math.min(...steps) !== step) goTo(Math.min(...steps));
      const fallback = `Something went wrong (error ${response.status}). Please try again.`;
      setStatus({ kind: "error", messages: Object.values(errors).length ? Object.values(errors) : [fallback] });
    } catch (error) {
      const timedOut = error instanceof DOMException && error.name === "TimeoutError";
      setStatus({
        kind: "error",
        messages: [
          timedOut
            ? `This is taking too long. ${NOT_SAVED} Please try again.`
            : `We could not reach the server. ${NOT_SAVED} Check your connection and try again.`,
        ],
      });
    }
  }

  const section = (index: number) =>
    form.current!.querySelector<HTMLFieldSetElement>(`[data-step="${index}"]`)!;

  function isValid(index: number): boolean {
    if (index === 0) {
      const chosen = section(0).querySelector("input:checked") !== null;
      setNeedsGoal(!chosen);
      if (!chosen) section(0).querySelector("input")!.focus();
      return chosen;
    }
    const inputs = section(index).querySelectorAll<HTMLInputElement>("input, select, textarea");
    const invalid = [...inputs].find((input) => !input.checkValidity());
    invalid?.reportValidity();
    return !invalid;
  }

  function goTo(index: number) {
    setStep(index);
    // The step is shown on the next frame; moving focus announces it to screen readers.
    requestAnimationFrame(() => section(index).querySelector("legend")!.focus());
  }

  function onSubmit(event: FormEvent) {
    // Enter moves on, like the Next button, until the last step.
    // With the script running, the last step sends in the background, so a failure can be
    // retried here without losing anything. Without it, the browser posts the form itself.
    if (ready || !isValid(step) || step < LAST) event.preventDefault();
    if (!isValid(step) || status.kind === "sending") return;
    if (step < LAST) goTo(step + 1);
    else if (ready) void send();
  }

  const stepProps = (index: number) => ({
    "data-step": index,
    hidden: ready && index !== step,
    className: "mt-10 space-y-6",
  });

  const heading = (index: number) => (
    <legend tabIndex={-1} className="text-2xl font-bold tracking-tight">
      <span className="block text-sm font-semibold tracking-normal text-primary">
        Step {index + 1} of {STEPS.length}
      </span>
      {STEPS[index]}
    </legend>
  );

  return (
    <form
      ref={form}
      action="/api/blueprint"
      method="post"
      noValidate={ready}
      onSubmit={onSubmit}
      onChange={() => {
        renewId();
        setNeedsGoal(false);
        saveDraft(form.current!);
      }}
    >
      <input ref={id} type="hidden" name="id" />

      {restored && (
        <p className="mt-8 flex flex-wrap items-center gap-x-3 rounded-lg bg-notice px-4 py-3 text-notice-ink">
          We kept the answers you started earlier.
          <button type="button" onClick={clearAnswers} className="cursor-pointer font-bold underline underline-offset-4">
            Start over
          </button>
        </p>
      )}

      <fieldset {...stepProps(0)} aria-describedby="goal-help">
        {heading(0)}
        <p id="goal-help" className={needsGoal ? "font-semibold text-error" : "text-muted"} aria-live="polite">
          {needsGoal ? "Choose at least one goal to continue." : "Choose one or more goals."}
          {prefill.client && !needsGoal && ` We ticked the ones behind the ${prefill.client} case study.`}
        </p>
        {GROUPS.map((group) => (
          <fieldset key={group}>
            <legend className="font-semibold">{group}</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {SERVICE_IDS.filter((s) => SERVICES[s].group === group).map((s) => (
                <label key={s} className={choice}>
                  <input
                    type="checkbox"
                    name="services"
                    value={s}
                    defaultChecked={prefill.services.includes(s)}
                    className="mt-1 accent-primary"
                  />
                  {SERVICES[s].goal}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </fieldset>

      <fieldset {...stepProps(1)}>
        {heading(1)}
        <Field label="Industry">
          <select name="industry" required defaultValue={prefill.industry} className={field}>
            <option value="">Choose an industry</option>
            {Object.entries(INDUSTRIES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Company" optional>
          <input name="company" maxLength={LIMITS.company} autoComplete="organization" className={field} />
        </Field>
        <Field label="Tools or systems you use today" optional>
          <textarea name="currentStack" rows={3} maxLength={LIMITS.currentStack} className={field} />
        </Field>
      </fieldset>

      <fieldset {...stepProps(2)}>
        {heading(2)}
        <Radios
          legend="When do you need it?"
          name="deadline"
          options={Object.entries(DEADLINES).map(([value, { label }]) => [value, label])}
        />
        <Radios legend="Budget for the project" name="budget" options={Object.entries(BUDGETS)} />
        <Field label="Anything else we should know?" optional>
          <textarea name="details" rows={4} maxLength={LIMITS.details} className={field} />
        </Field>
      </fieldset>

      <fieldset {...stepProps(3)}>
        {heading(3)}
        <Field label="Name">
          <input name="name" required maxLength={LIMITS.name} autoComplete="name" className={field} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" required maxLength={LIMITS.email} autoComplete="email" className={field} />
        </Field>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consent" required className="mt-1 accent-primary" />
          I agree that this prototype stores these details. Nothing is sent to Cynbit.
        </label>
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>
            Website <input name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
      </fieldset>

      <div role="alert">
        {status.kind === "error" && (
          <div className="mt-8 rounded-lg border border-error bg-white p-4 text-error">
            <p className="font-bold">Your blueprint was not sent.</p>
            <ul className="mt-1 list-disc pl-5">
              {status.messages.map((message) => (
                <li key={message}>{message}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        {ready && step > 0 && (
          <button type="button" className={secondary} onClick={() => goTo(step - 1)}>
            Back
          </button>
        )}
        <button type="submit" disabled={status.kind === "sending"} className={`${primary} disabled:cursor-wait disabled:opacity-60`}>
          {!ready || step === LAST
            ? status.kind === "sending"
              ? "Saving..."
              : status.kind === "error"
                ? "Try again"
                : "Get my blueprint"
            : "Next"}
        </button>
      </div>
    </form>
  );
}
