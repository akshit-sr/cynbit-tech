import { readPrefill } from "@/lib/prefill";
import { BlueprintForm } from "./blueprint-form";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Home({ searchParams }: Props) {
  const prefill = readPrefill(await searchParams);
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-14">
      <h1 className="text-4xl font-extrabold tracking-tight text-balance sm:text-5xl">
        Get a project plan before the first call.
      </h1>
      <p className="mt-4 text-lg text-muted">
        Answer four short steps about what you are building. You get a tailored blueprint straight
        away: suggested services, a phased timeline and relevant work.
      </p>
      <BlueprintForm prefill={prefill} />
    </main>
  );
}
