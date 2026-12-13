import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import WebSocket from "ws";

const PORT = 3470;
const CDP_PORT = 9242;
const CHROME_BIN = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const SAVE_SCREENSHOTS = process.argv.includes("--screenshots");
const OUT_DIR = path.resolve("docs/screenshots");
const AXE_SOURCE = fs.readFileSync(path.resolve("node_modules/axe-core/axe.min.js"), "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForUrl(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return res;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Timeout waiting for ${url}`);
}

async function main() {
  if (!fs.existsSync(CHROME_BIN)) {
    throw new Error(`Google Chrome binary not found at ${CHROME_BIN}`);
  }
  if (SAVE_SCREENSHOTS) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
  }

  const server = spawn("npx", ["next", "start", "-p", String(PORT)], { stdio: "ignore" });
  const userDataDir = `/tmp/sankatsetu-e2e-${Date.now()}`;
  let chrome;
  let ws;

  try {
    const t0 = performance.now();
    const homeRes = await waitForUrl(`http://127.0.0.1:${PORT}/`);
    const homeLatencyMs = Math.round(performance.now() - t0);

    chrome = spawn(
      CHROME_BIN,
      [
        "--headless=new",
        "--disable-gpu",
        "--no-sandbox",
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        "--window-size=1440,980",
        "about:blank",
      ],
      { stdio: "ignore" },
    );
    await waitForUrl(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
    const pageTarget = targets.find((t) => t.type === "page") ?? targets[0];
    ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    await new Promise((res, rej) => {
      ws.once("open", res);
      ws.once("error", rej);
    });

    let id = 0;
    const pending = new Map();
    const consoleErrors = [];
    const failedRequests = [];
    ws.on("message", (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      } else if (msg.method === "Runtime.exceptionThrown") {
        consoleErrors.push(JSON.stringify(msg.params.exceptionDetails));
      } else if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        consoleErrors.push(msg.params.args.map((a) => a.value ?? a.description).join(" "));
      } else if (msg.method === "Network.responseReceived" && msg.params.response.status >= 400) {
        failedRequests.push(`${msg.params.response.status} ${msg.params.response.url}`);
      }
    });

    const send = (method, params = {}) => {
      const reqId = ++id;
      return new Promise((resolve, reject) => {
        pending.set(reqId, { resolve, reject });
        ws.send(JSON.stringify({ id: reqId, method, params }));
      });
    };

    const evalExpr = async (expression) => {
      const res = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      if (res.exceptionDetails) throw new Error(JSON.stringify(res.exceptionDetails));
      return res.result?.value;
    };

    const capture = async (filename) => {
      if (!SAVE_SCREENSHOTS) return;
      const { data } = await send("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT_DIR, filename), Buffer.from(data, "base64"));
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");

    // 1. Desktop (1440x980)
    await send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 980,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await send("Page.navigate", { url: `http://127.0.0.1:${PORT}/` });
    await sleep(1800);
    await evalExpr(`document.fonts.ready`);
    await evalExpr(AXE_SOURCE);

    // Check WCAG 2.2 SC 2.5.8 target size (>= 24x24px) for visible buttons/links
    const targetSizeCheck = await evalExpr(`(() => {
      const els = [...document.querySelectorAll('button, a')];
      const undersized = [];
      for (const el of els) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (el.classList.contains('sr-only')) continue;
        if (rect.width < 24 || rect.height < 24) {
          undersized.push({
            tag: el.tagName,
            text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 40),
            w: Math.round(rect.width),
            h: Math.round(rect.height),
          });
        }
      }
      return undersized;
    })()`);

    const runAxe = () =>
      evalExpr(`(async () => {
        const r = await window.axe.run(document, {
          runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']
        });
        return r.violations.map(v => ({ id: v.id, impact: v.impact, count: v.nodes.length, help: v.help }));
      })()`);

    const axeOverview = await runAxe();
    await capture("01-flood-triage-overview.png");

    // Interactive checklist & ArrowRight tab navigation & rendered rationale check
    const urgencyBasisRendered = await evalExpr(`document.body.innerText.includes('Urgency basis:')`);
    await evalExpr(`document.querySelector('[role="checkbox"]')?.click()`);
    await sleep(150);
    const completedUpdated = await evalExpr(`document.body.innerText.includes('1/3 completed')`);

    await evalExpr(`document.getElementById('tab-summary')?.focus()`);
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "ArrowRight",
      code: "ArrowRight",
      windowsVirtualKeyCode: 39,
    });
    await sleep(450);
    const axeEvidence = await runAxe();
    await capture("02-evidence-and-gaps.png");

    // Verified resources tab (also verify authority roles block is rendered)
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.getAttribute('role') === 'tab' && b.textContent.includes('Verified resources'))?.click()`);
    await sleep(450);
    const authorityRolesRendered = await evalExpr(`document.body.innerText.includes('Authorities & roles to contact')`);
    const axeResources = await runAxe();

    // Shareable brief tab
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.getAttribute('role') === 'tab' && b.textContent.includes('Shareable brief'))?.click()`);
    await sleep(450);
    const axeReport = await runAxe();
    await capture("03-shareable-brief.png");

    // Responder update tab
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.getAttribute('role') === 'tab' && b.textContent.includes('Responder update'))?.click()`);
    await sleep(450);
    const axeFollowup = await runAxe();

    // Modal open & Escape close
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Gemini API'))?.click()`);
    await sleep(300);
    const axeModal = await runAxe();
    await send("Input.dispatchKeyEvent", {
      type: "keyDown",
      key: "Escape",
      code: "Escape",
      windowsVirtualKeyCode: 27,
    });
    await sleep(200);
    const modalClosed = await evalExpr(`!document.querySelector('[role="dialog"]')`);

    // Hindi scenario + Hindi UI capture + <html lang="hi"> sync check
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Hindi voice report'))?.click()`);
    await sleep(700);
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'हिन्दी')?.click()`);
    await sleep(350);
    const hindiHtmlLangSynced = await evalExpr(`document.documentElement.lang === 'hi'`);
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.getAttribute('role') === 'tab' && b.textContent.includes('सत्यापित सहायता'))?.click()`);
    await sleep(450);
    await capture("04-verified-resources-hindi.png");

    // Switch back to EN + flood scenario for Tablet & Mobile responsiveness checks
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'EN')?.click()`);
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.textContent.includes('Flooded street'))?.click()`);
    await sleep(600);
    await evalExpr(`[...document.querySelectorAll('button')].find(b => b.getAttribute('role') === 'tab' && b.textContent.includes('Overview & actions'))?.click()`);
    await sleep(300);

    // 2. Tablet (768x1024)
    await send("Emulation.setDeviceMetricsOverride", {
      width: 768,
      height: 1024,
      deviceScaleFactor: 2,
      mobile: false,
    });
    await sleep(300);
    const tabletOverflow = await evalExpr(`document.documentElement.scrollWidth > window.innerWidth`);

    // 3. Mobile (390x844)
    await send("Emulation.setDeviceMetricsOverride", {
      width: 390,
      height: 844,
      deviceScaleFactor: 2,
      mobile: true,
    });
    await sleep(350);
    const mobileOverflow = await evalExpr(`document.documentElement.scrollWidth > window.innerWidth`);
    await capture("05-mobile-responsive.png");

    const summary = {
      homeStatus: homeRes.status,
      homeLatencyMs,
      completedUpdated,
      urgencyBasisRendered,
      authorityRolesRendered,
      hindiHtmlLangSynced,
      modalClosed,
      tabletOverflow,
      mobileOverflow,
      undersizedTargets: targetSizeCheck,
      axeViolations: {
        overview: axeOverview,
        evidence: axeEvidence,
        resources: axeResources,
        report: axeReport,
        followup: axeFollowup,
        modal: axeModal,
      },
      consoleErrors,
      failedRequests,
    };

    console.log("E2E_VERIFICATION_RESULT", JSON.stringify(summary, null, 2));

    const hasViolations = Object.values(summary.axeViolations).some((list) => list.length > 0);
    if (
      hasViolations ||
      !completedUpdated ||
      !urgencyBasisRendered ||
      !authorityRolesRendered ||
      !hindiHtmlLangSynced ||
      !modalClosed ||
      tabletOverflow ||
      mobileOverflow ||
      targetSizeCheck.length > 0 ||
      consoleErrors.length > 0 ||
      failedRequests.length > 0
    ) {
      process.exitCode = 1;
    }
  } finally {
    try { ws?.close(); } catch {}
    try { chrome?.kill("SIGKILL"); } catch {}
    try { server?.kill("SIGKILL"); } catch {}
    await sleep(300);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error("E2E_FAILED:", err);
  process.exit(1);
});
