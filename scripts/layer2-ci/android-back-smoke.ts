#!/usr/bin/env node
/**
 * Layer 2 Automated Android System Back (`KEYCODE_BACK`) Verification Runner.
 *
 * Designed for GitHub Actions `ubuntu-latest` + `reactivecircus/android-emulator-runner@v2`
 * (API 34, x86_64). Serves `layer2/dist/` locally, maps port 4339 into the
 * emulator via `adb reverse`, connects to Chrome on Android over CDP, opens
 * each overlay in `T-CLOSE-REQ`, sends real Android `adb shell input keyevent 4`
 * (`KEYCODE_BACK`), and records whether native surfaces dismiss cleanly while
 * the negative-control Broken `<div>` Modal does not.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createLayer2Server } from "../../layer2/serve.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const distDir = path.resolve(rootDir, "layer2/dist");
const reportsDir = path.resolve(rootDir, "layer2/reports");

function adb(args: readonly string[]): string {
  return execFileSync("adb", args, { encoding: "utf8" }).trim();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForCdp(endpoint: string, timeoutMs = 30_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${endpoint}/json/version`);
      if (res.ok) return;
    } catch {
      // Retry until Chrome exposes DevTools socket
    }
    await sleep(500);
  }
  throw new Error(`Timed out waiting for Android Chrome CDP at ${endpoint}`);
}

interface BackCaseResult {
  readonly name: string;
  readonly ok: boolean;
  readonly detail: string;
}

async function main(): Promise<void> {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error(
      `Missing ${path.join(distDir, "index.html")}. Run \`pnpm layer2:build\` first.`,
    );
  }

  const server = createLayer2Server({ distDir, reportsDir });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const rigUrl = `http://127.0.0.1:${port}/`;

  const results: BackCaseResult[] = [];

  try {
    adb(["reverse", `tcp:${port}`, `tcp:${port}`]);
    adb(["forward", "tcp:9222", "localabstract:chrome_devtools_remote"]);

    // Dismiss Chrome first-run promo if present and launch rig URL
    try {
      adb([
        "shell",
        "am",
        "start",
        "-n",
        "com.android.chrome/com.google.android.apps.chrome.Main",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        rigUrl,
      ]);
    } catch {
      adb([
        "shell",
        "am",
        "start",
        "-a",
        "android.intent.action.VIEW",
        "-d",
        rigUrl,
      ]);
    }

    await waitForCdp("http://127.0.0.1:9222");
    const browser = await chromium.connectOverCDP("http://127.0.0.1:9222");

    try {
      const context = browser.contexts()[0] ?? (await browser.newContext());
      const page = context.pages()[0] ?? (await context.newPage());
      await page.goto(rigUrl, { waitUntil: "networkidle" });
      await sleep(500);

      // 1. Native <dialog>
      await page.locator("#open-native-dialog").click();
      await sleep(400);
      const dialogOpened = await page.locator("#l2-native-dialog").isVisible();
      adb(["shell", "input", "keyevent", "4"]);
      await sleep(600);
      const dialogClosed = await page.locator("#l2-native-dialog").isHidden();
      results.push({
        name: "native-<dialog>",
        ok: dialogOpened && dialogClosed,
        detail: `opened=${dialogOpened}, dismissedByKeycodeBack=${dialogClosed}`,
      });

      // 2. Native [popover="auto"]
      await page.locator("#open-native-popover").click();
      await sleep(400);
      const popOpened = await page.locator("#l2-native-popover").isVisible();
      adb(["shell", "input", "keyevent", "4"]);
      await sleep(600);
      const popClosed = await page.locator("#l2-native-popover").isHidden();
      results.push({
        name: 'native-[popover="auto"]',
        ok: popOpened && popClosed,
        detail: `opened=${popOpened}, dismissedByKeycodeBack=${popClosed}`,
      });

      // 3. Native CloseWatcher Sheet
      await page.locator("#open-watcher-sheet").click();
      await sleep(400);
      const sheetOpened = await page.locator("#l2-watcher-sheet").isVisible();
      adb(["shell", "input", "keyevent", "4"]);
      await sleep(600);
      const sheetClosed = await page.locator("#l2-watcher-sheet").isHidden();
      results.push({
        name: "native-CloseWatcher",
        ok: sheetOpened && sheetClosed,
        detail: `opened=${sheetOpened}, dismissedByKeycodeBack=${sheetClosed}`,
      });

      // 4. Negative control: Broken <div> Modal (Escape keydown ONLY)
      await page.locator("#open-broken-modal").click();
      await sleep(400);
      const brokenOpened = await page.locator("#l2-broken-modal").isVisible();
      const urlBeforeBack = page.url();
      adb(["shell", "input", "keyevent", "4"]);
      await sleep(700);
      const stillVisibleOnSamePage =
        page.url() === urlBeforeBack &&
        (await page.locator("#l2-broken-modal").isVisible());
      const navigatedAway = page.url() !== urlBeforeBack;
      results.push({
        name: "negative-control-broken-div-modal",
        ok: brokenOpened && (stillVisibleOnSamePage || navigatedAway),
        detail: `opened=${brokenOpened}, ignoredBack=${stillVisibleOnSamePage}, navigatedAway=${navigatedAway}`,
      });
    } finally {
      await browser.close();
    }
  } finally {
    try {
      adb(["reverse", "--remove", `tcp:${port}`]);
    } catch {
      // Ignore cleanup errors
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  fs.mkdirSync(reportsDir, { recursive: true });
  const generatedAt = new Date().toISOString();
  const androidRelease = (() => {
    try {
      return adb(["shell", "getprop", "ro.build.version.release"]);
    } catch {
      return "unknown";
    }
  })();

  const report = {
    runner: "android-emulator-keycode-back",
    generatedAt,
    androidRelease,
    buildSha: process.env.GITHUB_SHA ?? "local",
    results,
  };
  fs.writeFileSync(
    path.join(reportsDir, "ci-android-back-smoke.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

  const md = [
    `### Android Emulator KEYCODE_BACK (CI) — ${generatedAt.slice(0, 10)}`,
    "",
    `- **Android Release:** \`${androidRelease}\``,
    `- **Build SHA:** \`${report.buildSha}\``,
    "",
    "| Surface | Result | Detail |",
    "| :--- | :--- | :--- |",
    ...results.map(
      (r) => `| \`${r.name}\` | **${r.ok ? "Pass" : "Fail"}** | ${r.detail} |`,
    ),
  ].join("\n");
  fs.writeFileSync(
    path.join(reportsDir, "ci-android-back-smoke.md"),
    `${md}\n`,
    "utf8",
  );

  console.log(md);
  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    console.error(
      `Android KEYCODE_BACK verification failed on: ${failed.map((f) => f.name).join(", ")}`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
