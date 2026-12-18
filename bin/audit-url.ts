#!/usr/bin/env node
/**
 * Non-invasive Web-Native Interaction CLI auditor.
 *
 * Default: Layer 1a strictly read-only static snapshot on `document.body`
 * (behavioral rules always report `"not-probed"` unless probed).
 * Opt-in `--probe`: Layer 1b Playwright behavioral probes (resize survival,
 * overlay dismissal, explore-without-commit, focus return).
 *
 * Usage:
 *   node bin/audit-url.ts <url1> [url2 ...] [--root=<selector>] [--browser=chromium|firefox|webkit|all] [--wait-until=load|domcontentloaded|networkidle|commit] [--probe] [--probe-clicks] [--json]
 */

import { chromium, firefox, webkit } from "@playwright/test";
import type { BrowserType } from "@playwright/test";
import { audit } from "../packages/interaction/playwright.ts";
import type { AuditReport } from "../packages/interaction/playwright.ts";

type BrowserChoice = "chromium" | "firefox" | "webkit";

const args = process.argv.slice(2);
const jsonOut = args.includes("--json");
const runClickProbes = args.includes("--probe-clicks");
const runProbes = args.includes("--probe") || runClickProbes;

const rootFlag = args.find((a) => a.startsWith("--root="));
const rootSelector = rootFlag ? rootFlag.slice("--root=".length) : "body";

const browserFlag = args.find((a) => a.startsWith("--browser="));
const browserArg = (
  browserFlag ? browserFlag.slice("--browser=".length) : "chromium"
).toLowerCase();

type WaitUntilOption = "load" | "domcontentloaded" | "networkidle" | "commit";
const waitUntilFlag = args.find((a) => a.startsWith("--wait-until="));
const waitUntilRaw = (
  waitUntilFlag ? waitUntilFlag.slice("--wait-until=".length) : "load"
).toLowerCase();
const waitUntil: WaitUntilOption =
  waitUntilRaw === "load" ||
  waitUntilRaw === "domcontentloaded" ||
  waitUntilRaw === "networkidle" ||
  waitUntilRaw === "commit"
    ? waitUntilRaw
    : (() => {
        console.error(
          `Invalid --wait-until="${waitUntilRaw}". Expected load, domcontentloaded, networkidle, or commit.`,
        );
        process.exit(1);
      })();

const browserChoices: readonly BrowserChoice[] =
  browserArg === "all"
    ? ["chromium", "firefox", "webkit"]
    : browserArg === "chromium" ||
        browserArg === "firefox" ||
        browserArg === "webkit"
      ? [browserArg]
      : [];

if (browserChoices.length === 0) {
  console.error(
    `Invalid --browser="${browserArg}". Expected chromium, firefox, webkit, or all.`,
  );
  process.exit(1);
}

const urls = args.filter((a) => !a.startsWith("--"));
if (urls.length === 0) {
  console.error(
    "Usage: node bin/audit-url.ts <url1> [url2 ...] [--root=<selector>] [--browser=chromium|firefox|webkit|all] [--probe] [--probe-clicks] [--json]",
  );
  process.exit(1);
}

const BROWSER_TYPES: Readonly<Record<BrowserChoice, BrowserType>> = {
  chromium,
  firefox,
  webkit,
};

interface CliAuditEntry extends AuditReport {
  readonly browser: BrowserChoice;
  readonly consoleErrors: readonly string[];
  readonly pageErrors: readonly string[];
}

const reports: CliAuditEntry[] = [];

for (const browserName of browserChoices) {
  const browser = await BROWSER_TYPES[browserName].launch();
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
  });

  try {
    for (const url of urls) {
      const page = await context.newPage();
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err) => pageErrors.push(String(err)));

      await page.goto(url, { waitUntil });
      const report = await audit(page, {
        root: rootSelector,
        probe: runProbes,
        probeClicks: runClickProbes,
      });
      reports.push({
        browser: browserName,
        ...report,
        consoleErrors,
        pageErrors,
      });
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

if (jsonOut) {
  console.log(JSON.stringify(reports, null, 2));
} else {
  for (const r of reports) {
    console.log(
      `\n=== [${r.browser} | ${r.layer}] ${r.title || r.url} (${r.url}) ===`,
    );
    console.log(
      `Root: ${r.rootSelector} | Stops: ${r.counts.stops} | Regions: ${r.counts.regions} | Overlays: ${r.counts.overlays} | Switch: ${
        r.switchStats.hasGroups
          ? `grouped avg ${r.switchStats.groupStepsAvg} vs flat ${r.switchStats.flatStepsAvg}`
          : `flat ${r.switchStats.flatStepsAvg}`
      } | DOM intact: ${r.domUnchanged}`,
    );
    if (r.probes) {
      console.log(
        `  Layer 1b probes: resize=${r.probes.resizeChecked} | overlay=${r.probes.overlayProbed} (${r.probes.overlayNote}) | labelSwapChecked=${r.probes.labelSwapButtonsChecked}`,
      );
    }
    for (const item of r.results) {
      console.log(
        `  [${item.status.toUpperCase()}] ${item.id} (${item.category}, ${item.scope}): ${item.detail}`,
      );
    }
    if (r.hashAudit.linksChecked > 0) {
      console.log(
        `  Hash audit: ${r.hashAudit.linksChecked} link(s), malformed=${JSON.stringify(r.hashAudit.malformedFragments)}, missing=${JSON.stringify(r.hashAudit.missingTargets)}, nonFocusable=${JSON.stringify(r.hashAudit.nonFocusableTargets)}, missingArrivalStyle=${JSON.stringify(r.hashAudit.missingArrivalStyle)}, missingScrollMargin=${JSON.stringify(r.hashAudit.missingScrollMargin)}`,
      );
    }
    if (r.consoleErrors.length > 0 || r.pageErrors.length > 0) {
      console.log(
        `  Runtime errors: console=${r.consoleErrors.length}, page=${r.pageErrors.length}`,
      );
    }
  }
}
