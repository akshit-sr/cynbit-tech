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
  const form = useRef<HTMLFormElement>(null);
  const id = useRef<HTMLInputElement>(null);

  // The id makes a double click or retry harmless. Changed answers are a new submission.
  const renewId = () => {
    if (id.current) id.current.value = crypto.randomUUID();
  };

  useEffect(() => {
    renewId();
    setReady(true);
  }, []);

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
    if (!isValid(step)) event.preventDefault();
    else if (step < LAST) {
      event.preventDefault();
      goTo(step + 1);
    }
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
      }}
    >
      <input ref={id} type="hidden" name="id" />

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

      <div className="mt-8 flex flex-wrap gap-3">
        {ready && step > 0 && (
          <button type="button" className={secondary} onClick={() => goTo(step - 1)}>
            Back
          </button>
        )}
        <button type="submit" className={primary}>
          {ready && step < LAST ? "Next" : "Get my blueprint"}
        </button>
      </div>
    </form>
  );
}
