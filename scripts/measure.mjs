// Compares load performance of pages on an emulated slow phone, alternating runs.
//   bun run measure https://cynbit.in/contact https://your-deployment.example/
// Each run uses a fresh browser profile, so nothing is cached.
import { SLOW_MOBILE, launch } from "./cdp.mjs";

const urls = process.argv.slice(2);
const RUNS = Number(process.env.RUNS ?? 5);
if (urls.length === 0) {
  console.error("Usage: bun run measure <url> [url...]");
  process.exit(1);
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

const results = new Map(urls.map((url) => [url, []]));
const browser = await launch();
try {
  for (let run = 1; run <= RUNS; run++) {
    for (const url of urls) {
      const page = await browser.page({ throttle: SLOW_MOBILE });
      await page.goto(url, 12_000);
      const sample = await page.evaluate(`(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const bytes = performance.getEntriesByType("resource").reduce((sum, e) => sum + e.transferSize, nav.transferSize);
        return { ttfb: nav.responseStart, lcp: __vitals.lcp, cls: __vitals.cls, kb: bytes / 1024 };
      })()`);
      results.get(url).push(sample);
      await page.close();
      console.error(`run ${run}/${RUNS}  ${url}  LCP ${Math.round(sample.lcp)} ms`);
    }
  }
} finally {
  await browser.close();
}

// Transfer size counts only what the page reports; cross-origin files without
// Timing-Allow-Origin show as 0, so compare it only between same-origin pages.
console.log("\n| Page | Median LCP | Median TTFB | LCP minus TTFB | Median CLS | Median transfer |");
console.log("|---|---|---|---|---|---|");
for (const [url, samples] of results) {
  const m = (key) => median(samples.map((s) => s[key]));
  const lcpAfterTtfb = median(samples.map((s) => s.lcp - s.ttfb));
  console.log(
    `| ${url} | ${Math.round(m("lcp"))} ms | ${Math.round(m("ttfb"))} ms | ${Math.round(lcpAfterTtfb)} ms | ${m("cls").toFixed(3)} | ${Math.round(m("kb"))} KB |`,
  );
}
