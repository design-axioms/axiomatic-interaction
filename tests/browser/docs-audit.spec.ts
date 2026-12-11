import fs from "node:fs";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { AUDIT_RULES } from "../../packages/interaction/auditor.ts";
import { audit } from "../../packages/interaction/playwright.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const docsSiteDir = path.resolve(rootDir, ".docs-site");

const MIME_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

function createStaticDocsServer(dir: string): http.Server {
  return http.createServer((req, res) => {
    const rawPath = (req.url ?? "/").split("?")[0] ?? "/";
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawPath);
    } catch {
      res.writeHead(400);
      res.end("Bad Request");
      return;
    }

    const rel = decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    let filePath = path.resolve(dir, rel);
    if (!filePath.startsWith(dir + path.sep) && filePath !== dir) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": "no-store",
      Connection: "close",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

test.describe("Built Typebook Docs & Isolated Layer 2 Rig Audit", () => {
  let server: http.Server;
  let baseUrl: string;

  test.beforeAll(async () => {
    if (!fs.existsSync(path.join(docsSiteDir, "index.html"))) {
      throw new Error(
        `Missing built docs site at ${docsSiteDir}. Run \`pnpm docs:build\` first.`,
      );
    }
    server = createStaticDocsServer(docsSiteDir);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  test.afterAll(async () => {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  test("all built docs and API pages pass @design-axioms/interaction audit(page, { root: 'main' }) with zero hard failures", async ({
    page,
  }) => {
    const routes = [
      "/index.html",
      "/getting-started/index.html",
      "/getting-started/patterns.html",
      "/getting-started/auditor.html",
      "/getting-started/layer2-protocol.html",
      "/getting-started/verification.html",
      "/getting-started/modality-study.html",
      "/modules/playwright.html",
      "/modules/auditor.html",
    ];

    for (const route of routes) {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const onConsole = (msg: { type(): string; text(): string }) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      };
      const onPageError = (err: Error) => pageErrors.push(err.message);
      page.on("console", onConsole);
      page.on("pageerror", onPageError);

      await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
      const report = await audit(page, { root: "main" });

      page.off("console", onConsole);
      page.off("pageerror", onPageError);

      expect(consoleErrors, `console errors on ${route}`).toEqual([]);
      expect(pageErrors, `page errors on ${route}`).toEqual([]);
      expect(report.domUnchanged, `DOM intact on ${route}`).toBe(true);
      expect(report.hardFailures, `hard target failures on ${route}`).toEqual(
        [],
      );
      const failures = report.results.filter((r) => r.status === "fail");
      expect(failures, `failed audit rules on ${route}`).toEqual([]);
    }

    // Verify all 10 exported semantic rule IDs are documented in auditor.html
    await page.goto(`${baseUrl}/getting-started/auditor.html`, {
      waitUntil: "networkidle",
    });
    const auditorMainText = await page.locator("main").textContent();
    for (const rule of AUDIT_RULES) {
      expect(auditorMainText, `missing rule ${rule.id}`).toContain(rule.id);
    }
  });

  test("patterns.html runs all 3 relocated interactive proofs cleanly and passes Layer 1b probed audit", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/getting-started/patterns.html`, {
      waitUntil: "networkidle",
    });

    // Verify all 3 custom elements mounted visibly
    const dismissProof = page.locator("axm-dismiss-proof");
    const exploreProof = page.locator("axm-explore-proof");
    const focusProof = page.locator("axm-focus-proof");
    await expect(dismissProof).toBeVisible();
    await expect(exploreProof).toBeVisible();
    await expect(focusProof).toBeVisible();

    // Layer 1b probed audit on main (tests resize survival + live popover open/explore/Escape/focus-return)
    const probedReport = await audit(page, { root: "main", probe: true });
    expect(probedReport.domUnchanged).toBe(true);
    expect(probedReport.hardFailures).toEqual([]);
    expect(probedReport.results.filter((r) => r.status === "fail")).toEqual([]);
    expect(
      probedReport.results.find((r) => r.id === "state-survives-resize")
        ?.status,
    ).toBe("pass");
    expect(
      probedReport.results.find((r) => r.id === "native-close-request")?.status,
    ).toBe("pass");
    expect(
      probedReport.results.find((r) => r.id === "focus-survives-close")?.status,
    ).toBe("pass");

    // 1. Exercise Proof 3.2: IME & Platform Dismissal
    await dismissProof.locator('input[value="ime"]').check();
    await dismissProof.locator('[data-role="esc-btn"]').click();
    await expect(dismissProof.locator('[data-role="prob-badge"]')).toHaveText(
      "Dialog closed · draft lost",
    );
    await expect(dismissProof.locator('[data-role="sol-badge"]')).toHaveText(
      "IME canceled · draft kept",
    );
    await dismissProof.locator('[data-role="esc-btn"]').click();
    await expect(dismissProof.locator('[data-role="sol-badge"]')).toHaveText(
      "Closed on 2nd Escape",
    );

    await dismissProof.locator('input[value="platform"]').check();
    await dismissProof.locator('[data-close-channel="Xbox B"]').click();
    await expect(dismissProof.locator('[data-role="prob-badge"]')).toHaveText(
      "Stuck open · Xbox B ignored",
    );
    await expect(dismissProof.locator('[data-role="sol-badge"]')).toHaveText(
      "Dismissed via Xbox B",
    );

    // 2. Exercise Proof 3.3: Exploration vs. Commitment
    await exploreProof.locator('input[value="keyboard"]').check();
    await exploreProof.locator('[data-role="tab-next"]').click();
    await expect(exploreProof.locator('[data-role="prob-active"]')).toHaveText(
      "Active: Staging",
    );
    await expect(exploreProof.locator('[data-role="prob-badge"]')).toHaveText(
      "1 unintended switch",
    );
    await expect(exploreProof.locator('[data-role="sol-active"]')).toHaveText(
      "Active: Production",
    );
    await expect(exploreProof.locator('[data-role="sol-badge"]')).toHaveText(
      "0 unintended switches · viewing Staging",
    );
    await exploreProof.locator('[data-role="enter-btn"]').click();
    await expect(exploreProof.locator('[data-role="sol-active"]')).toHaveText(
      "Active: Staging",
    );
    await expect(exploreProof.locator('[data-role="sol-badge"]')).toHaveText(
      "Committed Staging explicitly",
    );

    // 3. Exercise Proof 3.4A: Trigger disappears while popover is open
    await focusProof.locator('[data-role="trig-sol-more"]').click();
    await expect(
      focusProof.locator('[data-role="trig-sol-pop-hide"]'),
    ).toBeVisible();
    await focusProof.locator('[data-role="trig-sol-pop-hide"]').click();
    await focusProof.locator('[data-role="trig-sol-close"]').click();
    await expect(
      focusProof.locator('[data-role="trig-sol-session"]'),
    ).toBeFocused();
    await expect(focusProof.locator('[data-role="trig-sol-badge"]')).toHaveText(
      "Focus -> Session (active)",
    );

    // 4. Exercise Proof 3.4B: Move neighbour + aria-disabled at list boundary
    await focusProof.locator('input[value="boundary"]').check();
    const solMoveUpRow2 = focusProof.locator(
      '[data-role="reorder-list"] button[aria-label="Move Up: Verify index scan"]',
    );
    await solMoveUpRow2.click();
    await expect(solMoveUpRow2).toHaveAttribute("aria-disabled", "true");
    await expect(solMoveUpRow2).toBeFocused();
    await expect(
      focusProof.locator('[data-role="reorder-badge"]'),
    ).toContainText("Focus kept on");
    // Button stays focused at boundary via aria-disabled="true"; pressing Enter announces polite no-op
    await page.keyboard.press("Enter");
    await expect(
      focusProof.locator('[data-role="reorder-status"]'),
    ).toContainText("Verify index scan on iad1 is already first.");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test("rig/index.html stays epistemically isolated (zero Typebook/Color runtime) and disables local-only host save cleanly", async ({
    page,
  }) => {
    // Verify Layer 2 Protocol page links straight into the isolated Rig
    await page.goto(`${baseUrl}/getting-started/layer2-protocol.html`, {
      waitUntil: "networkidle",
    });
    const rigLink = page.locator('main a[href="../rig/index.html"]').first();
    await expect(rigLink).toBeVisible();
    await Promise.all([
      page.waitForURL(/\/rig\/index\.html$/),
      rigLink.click(),
    ]);
    await page.waitForLoadState("networkidle");
    expect(page.url()).toContain("/rig/index.html");

    // Reload rig/index.html cleanly to verify zero console/page errors on the standalone rig
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.goto(`${baseUrl}/rig/index.html`, { waitUntil: "networkidle" });

    // Verify epistemic isolation: zero Typebook runtime/styles, zero Axiomatic Color reactive sheet
    const isolation = await page.evaluate(() => {
      const scripts = [...document.querySelectorAll("script[src]")].map((s) =>
        s.getAttribute("src"),
      );
      const links = [
        ...document.querySelectorAll('link[rel="stylesheet"]'),
      ].map((l) => l.getAttribute("href"));
      const hasReaderMeta = Boolean(
        document.querySelector('meta[name="reader-context"]'),
      );
      const hasProofStyles = Boolean(
        document.getElementById("axm-interaction-proofs-style"),
      );
      const backLink = document.querySelector<HTMLAnchorElement>(
        ".rig-header a.rig-back-link",
      );
      const stationsRoot = document.getElementById("stations-root");
      const backLinkOutsideStations = Boolean(
        backLink && stationsRoot && !stationsRoot.contains(backLink),
      );
      return {
        scripts,
        links,
        hasReaderMeta,
        hasProofStyles,
        backLinkHref: backLink?.getAttribute("href") ?? null,
        backLinkOutsideStations,
      };
    });

    expect(isolation.scripts).toEqual(["./rig.js"]);
    expect(isolation.links).toEqual(["./styles.css"]);
    expect(isolation.hasReaderMeta).toBe(false);
    expect(isolation.hasProofStyles).toBe(false);
    expect(isolation.backLinkHref).toBe(
      "../getting-started/layer2-protocol.html",
    );
    expect(isolation.backLinkOutsideStations).toBe(true);

    // Local-only host write-back disabled cleanly under /rig/ static preview; Copy Markdown stays live
    await expect(page.locator("#save-report-btn")).toBeDisabled();
    await expect(page.locator("#save-report-btn")).toContainText(
      "pnpm layer2:serve",
    );
    await expect(page.locator("#save-report-btn-bottom")).toBeDisabled();
    await expect(page.locator("#copy-report-btn")).toBeEnabled();
    await expect(page.locator("#evidence-markdown")).not.toHaveValue("");

    // Layer 1a audit on #stations-root passes cleanly with zero failures
    const rigReport = await audit(page, { root: "#stations-root" });
    expect(rigReport.domUnchanged).toBe(true);
    expect(rigReport.hardFailures).toEqual([]);
    expect(rigReport.results.filter((r) => r.status === "fail")).toEqual([]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
