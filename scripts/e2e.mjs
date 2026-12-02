// End-to-end checks in headless Chrome. Needs a running server with a database:
//   bun run build && bun run start   then   bun run e2e [http://localhost:3000]
// It submits a few test leads to that server's database.
import { launch, sleep } from "./cdp.mjs";

const BASE = process.argv[2] ?? "http://localhost:3000";
let failures = 0;
function check(name, passed, detail = "") {
  if (!passed) failures++;
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}${detail && !passed ? `  (${detail})` : ""}`);
}

const visibleStep = `[...document.querySelectorAll("[data-step]")].filter((s) => !s.hidden).map((s) => s.dataset.step).join()`;
const SUBMIT = "form button[type=submit]";
const text = (selector) => `document.querySelector(${JSON.stringify(selector)})?.innerText ?? ""`;

async function fillToLastStep(p) {
  await p.click("input[value=legacy-migration]");
  await p.click(SUBMIT);
  await p.evaluate(`(() => {
    const select = document.querySelector("select[name=industry]");
    select.value = "retail";
    select.dispatchEvent(new Event("change", { bubbles: true }));
  })()`);
  await p.click(SUBMIT);
  await p.click("input[name=deadline][value='1-month']");
  await p.click("input[name=budget][value=unsure]");
  await p.click(SUBMIT);
  await p.type("[name=name]", "E2E Person");
  await p.type("[name=email]", "e2e@example.com");
  await p.click("[name=consent]");
}

const browser = await launch();
try {
  // The happy path, on a phone-sized screen.
  let p = await browser.page();
  await p.goto(`${BASE}/`);
  check("only the first step shows", (await p.evaluate(visibleStep)) === "0");
  await p.click(SUBMIT);
  check("an empty first step is blocked with a message", /at least one goal/.test(await p.evaluate(text("#goal-help"))));
  await fillToLastStep(p);
  check("reaches step 4", (await p.evaluate(visibleStep)) === "3");
  await p.click("button[type=button]");
  check("Back keeps answers", (await p.evaluate(`document.querySelector("[name=deadline]:checked")?.value`)) === "1-month");
  await p.click(SUBMIT);

  // Network failure on submit: the case that loses leads on cynbit.in/contact today.
  await p.send("Fetch.enable", { patterns: [{ urlPattern: "*/api/blueprint" }] });
  let mode = "fail";
  const held = [];
  p.on((m) => {
    if (m.method !== "Fetch.requestPaused") return;
    const { requestId } = m.params;
    if (mode === "fail") p.send("Fetch.failRequest", { requestId, errorReason: "InternetDisconnected" });
    else if (mode === "hold") held.push(requestId);
    else p.send("Fetch.continueRequest", { requestId });
  });
  await p.click(SUBMIT);
  await sleep(500);
  check("offline: says it was not sent", /could not reach the server/.test(await p.evaluate(text("[role=alert]"))));
  check("offline: button can be pressed again", (await p.evaluate(`document.querySelector("${SUBMIT}").disabled`)) === false);
  check("offline: answers are still there", (await p.evaluate(`document.querySelector("[name=email]").value`)) === "e2e@example.com");

  mode = "hold";
  await p.click(SUBMIT);
  check("while sending: button is disabled", (await p.evaluate(`document.querySelector("${SUBMIT}").innerText`)) === "Saving...");
  await sleep(10_500);
  check("slow server: times out after 10 seconds", /taking too long/.test(await p.evaluate(text("[role=alert]"))));
  for (const requestId of held) await p.send("Fetch.failRequest", { requestId, errorReason: "Aborted" }).catch(() => {});

  // Reload mid-way: the draft survives.
  // A deployed server may start cold, so wait for the restore instead of a fixed time.
  await p.reload();
  check("reload: earlier answers are restored", await p.waitFor(`document.querySelector("[name=email]")?.value === "e2e@example.com"`));
  check("reload: says so, with a way to start over", /kept the answers/.test(await p.evaluate("document.body.innerText")));
  check("reload: consent is not restored", (await p.evaluate(`document.querySelector("[name=consent]").checked`)) === false);

  mode = "pass";
  for (let step = 0; step < 3; step++) await p.click(SUBMIT);
  await p.click("[name=consent]");
  await p.click(SUBMIT);
  await sleep(2500);
  const path = await p.evaluate("location.pathname");
  check("retry succeeds and opens the blueprint", /^\/blueprint\/[0-9a-f-]{36}$/.test(path), path);
  const plan = await p.evaluate("document.body.innerText");
  check("blueprint shows services, timeline and questions", ["Legacy migration", "Days 1 to 3", "Questions for the first call"].every((t) => plan.includes(t)));
  check("blueprint hides name and email", !/E2E Person|e2e@example.com/.test(await p.evaluate("document.documentElement.outerHTML")));
  check("no sideways scrolling", await p.evaluate("document.documentElement.scrollWidth <= innerWidth"));
  await p.goto(`${BASE}/`);
  check("a sent blueprint clears the draft", !/kept the answers/.test(await p.evaluate("document.body.innerText")));
  check("no script errors", p.errors.length === 0, p.errors.join(" | "));

  // Deep link from a case study.
  p = await browser.page({ width: 1280, height: 900 });
  await p.goto(`${BASE}/?from=fintech-payments-evolution`);
  const ticked = await p.evaluate(`[...document.querySelectorAll("[name=services]:checked")].map((e) => e.value).join()`);
  check("case-study link pre-ticks its goals", ticked === "backend,cloud", ticked);
  check("case-study link picks its industry", (await p.evaluate(`document.querySelector("select").value`)) === "finance");

  // Without JavaScript every step is visible, labelled and posts normally.
  p = await browser.page({ js: false });
  await p.goto(`${BASE}/`);
  const fields = (await p.accessibilityTree()).filter(
    (n) => !n.ignored && ["checkbox", "radio", "textbox", "combobox"].includes(n.role?.value),
  );
  check("no JavaScript: all 27 fields visible and labelled", fields.length === 27 && fields.every((n) => n.name?.value), fields.length);

  p = await browser.page();
  await p.goto(`${BASE}/blueprint/not-a-real-id`);
  check("unknown blueprint is a 404", /could not be found/.test(await p.evaluate("document.body.innerText")));
} finally {
  await browser.close();
}
console.log(failures === 0 ? "\nAll checks passed." : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
