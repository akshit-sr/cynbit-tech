"use client";

export default function BlueprintError() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-14">
      <h1 className="text-3xl font-extrabold tracking-tight">We could not load this blueprint.</h1>
      <p className="mt-3 text-lg text-muted">Please try again in a moment.</p>
      <button
        type="button"
        onClick={() => location.reload()}
        className="mt-6 cursor-pointer rounded-full bg-primary px-6 py-3 font-bold text-white hover:bg-primary-dark"
      >
        Try again
      </button>
    </main>
  );
}
