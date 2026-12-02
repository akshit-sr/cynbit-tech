"use client";

import { useEffect, useState } from "react";

const button =
  "cursor-pointer rounded-full border border-muted px-5 py-2.5 font-bold hover:border-primary";

export function ShareButtons() {
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => setReady(true), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(location.href);
      setMessage("Link copied.");
    } catch {
      setMessage("Could not copy. Copy the address from your browser instead.");
    }
  }

  // The row keeps its height before the script runs, so nothing below it moves.
  return (
    <div className="mt-5 flex min-h-12 flex-wrap items-center gap-3 print:hidden">
      {ready && (
        <>
          <button type="button" className={button} onClick={copy}>
            Copy link
          </button>
          <button type="button" className={button} onClick={() => print()}>
            Print or save as PDF
          </button>
        </>
      )}
      <p role="status" className="text-muted">
        {message}
      </p>
    </div>
  );
}
