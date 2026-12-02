import { saveLead } from "@/lib/db";
import { parseLead, type LeadErrors } from "@/lib/lead";

const MAX_BYTES = 32_000;

export async function POST(request: Request): Promise<Response> {
  // Without JavaScript the browser posts the form itself and needs a page back, not JSON.
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;

  const fail = (status: number, errors: LeadErrors) =>
    wantsJson
      ? Response.json({ errors }, { status })
      : new Response(
          `Your details were not sent.\n\n${Object.values(errors).join("\n")}\n\nUse your browser's Back button to return to the form.`,
          { status, headers: { "Content-Type": "text/plain; charset=utf-8" } },
        );

  const succeed = (id: string) =>
    wantsJson
      ? Response.json({ id }, { status: 201 })
      : new Response(null, { status: 303, headers: { Location: `/blueprint/${id}` } });

  const length = Number(request.headers.get("content-length") ?? NaN);
  if (Number.isNaN(length)) return fail(411, { form: "The request has no length." });
  if (length > MAX_BYTES) return fail(413, { form: "The form is too large." });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400, { form: "The form could not be read." });
  }

  // Honeypot: people never see this field. Bots get a normal-looking answer and nothing is saved.
  if (form.get("website")) return succeed(crypto.randomUUID());

  const result = parseLead(form);
  if (!result.ok) return fail(422, result.errors);

  try {
    if ((await saveLead(result.lead)) === "capped")
      return fail(429, { form: "Too many requests right now. Please try again later." });
  } catch (error) {
    // The code only: database messages can repeat what the visitor typed.
    console.error("saveLead failed", (error as { code?: string }).code ?? "unknown");
    return fail(503, { form: "We could not save this right now. Please try again." });
  }
  return succeed(result.lead.id);
}
