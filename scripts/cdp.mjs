// Minimal Chrome DevTools Protocol client for the check scripts. No dependencies.
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CHROME =
  process.env.CHROME ??
  {
    win32: "C:/Program Files/Google/Chrome/Application/chrome.exe",
    darwin: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  }[process.platform] ??
  "google-chrome";

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Matches Lighthouse's mobile profile: Slow 4G and a 4x slower CPU.
export const SLOW_MOBILE = { latency: 150, download: 1.6e6 / 8, upload: 7.5e5 / 8, cpu: 4 };

export async function launch() {
  const profile = mkdtempSync(join(tmpdir(), "blueprint-cdp-"));
  const port = 9300 + Math.floor(Math.random() * 500);
  const chrome = spawn(
    CHROME,
    ["--headless=new", `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, "--no-first-run", "about:blank"],
    { stdio: "ignore" },
  );
  chrome.on("error", () => {}); // A wrong path is reported below, after the wait.
  let version;
  for (let i = 0; i < 60 && !version; i++) {
    version = await fetch(`http://127.0.0.1:${port}/json/version`).then((r) => r.json()).catch(() => sleep(250));
  }
  if (!version) {
    chrome.kill();
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    throw new Error(`Chrome did not start. Set CHROME to its path (tried ${CHROME}).`);
  }

  const ws = new WebSocket(version.webSocketDebuggerUrl);
  await new Promise((resolve) => (ws.onopen = resolve));
  let next = 0;
  const pending = new Map();
  const listeners = new Set();
  ws.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) pending.get(message.id)?.(message);
    else for (const listener of listeners) listener(message);
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++next;
      pending.set(id, (m) => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });

  async function page({ width = 390, height = 844, js = true, throttle } = {}) {
    const { browserContextId } = await send("Target.createBrowserContext");
    const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
    const { sessionId: s } = await send("Target.attachToTarget", { targetId, flatten: true });
    const errors = [];
    const handlers = new Set();
    listeners.add((m) => {
      if (m.sessionId !== s) return;
      if (m.method === "Runtime.exceptionThrown") errors.push(m.params.exceptionDetails.exception?.description);
      for (const handler of handlers) handler(m);
    });
    for (const domain of ["Page", "Runtime", "Network", "Accessibility"]) await send(`${domain}.enable`, {}, s);
    await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 600 }, s);
    if (!js) await send("Emulation.setScriptExecutionDisabled", { value: true }, s);
    if (throttle) {
      const { latency, download, upload, cpu } = throttle;
      await send("Network.emulateNetworkConditions", { offline: false, latency, downloadThroughput: download, uploadThroughput: upload }, s);
      await send("Emulation.setCPUThrottlingRate", { rate: cpu }, s);
    }
    await send("Page.addScriptToEvaluateOnNewDocument", {
      source: `window.__vitals = { lcp: 0, cls: 0 };
        new PerformanceObserver((l) => { for (const e of l.getEntries()) __vitals.lcp = e.startTime; })
          .observe({ type: "largest-contentful-paint", buffered: true });
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) __vitals.cls += e.value; })
          .observe({ type: "layout-shift", buffered: true });`,
    }, s);

    const evaluate = async (expression) => {
      const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true }, s);
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? expression);
      return result.value;
    };
    return {
      errors,
      evaluate,
      on: (handler) => handlers.add(handler),
      send: (method, params) => send(method, params, s),
      goto: async (url, wait = 2500) => {
        await send("Page.navigate", { url }, s);
        await sleep(wait);
      },
      // Polls until the expression is truthy, for results that wait on the network or hydration.
      waitFor: async (expression, timeout = 10_000) => {
        for (const end = Date.now() + timeout; Date.now() < end; await sleep(200)) {
          if (await evaluate(expression).catch(() => false)) return true;
        }
        return false;
      },
      reload: async (wait = 2500) => {
        await send("Page.reload", {}, s);
        await sleep(wait);
      },
      click: async (selector) => {
        const [x, y] = await evaluate(`(() => {
          const el = document.querySelector(${JSON.stringify(selector)});
          el.scrollIntoView({ block: "center" });
          const r = el.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        })()`);
        for (const type of ["mousePressed", "mouseReleased"])
          await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }, s);
        await sleep(300);
      },
      type: async (selector, text) => {
        await evaluate(`document.querySelector(${JSON.stringify(selector)}).focus()`);
        await send("Input.insertText", { text }, s);
      },
      press: async (key) => {
        const code = { Enter: 13, " ": 32 }[key];
        await send("Input.dispatchKeyEvent", { type: "keyDown", key, windowsVirtualKeyCode: code, text: key === "Enter" ? "\r" : key }, s);
        await send("Input.dispatchKeyEvent", { type: "keyUp", key, windowsVirtualKeyCode: code }, s);
        await sleep(300);
      },
      accessibilityTree: async () => (await send("Accessibility.getFullAXTree", {}, s)).nodes,
      close: () => send("Target.disposeBrowserContext", { browserContextId }),
    };
  }

  async function close() {
    await send("Browser.close").catch(() => {});
    ws.close();
    chrome.kill();
    await sleep(500);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }

  return { page, close };
}
