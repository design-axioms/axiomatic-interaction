#!/usr/bin/env node
/**
 * Layer 2 Automated Desktop AT Smoke Runner — Windows NVDA (via Guidepup).
 *
 * Designed to run on GitHub Actions `windows-latest` after `guidepup/setup-action`.
 * Starts NVDA before launching headed Chromium with `--force-renderer-accessibility`,
 * brings the Layer 2 qualification rig (`layer2/dist/`) to the foreground, drives
 * real OS keyboard input through Guidepup so NVDA speaks each station, and writes
 * a JSON + Markdown speech report into `layer2/reports/ci-nvda-smoke.{json,md}`.
 */

import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { createLayer2Server } from "../../layer2/serve.ts";

interface GuidepupScreenReader {
  start(): Promise<void>;
  stop(): Promise<void>;
  next(): Promise<void>;
  act(): Promise<void>;
  spokenPhraseLog(): Promise<string[]>;
  clearSpokenPhraseLog(): Promise<void>;
  press(key: string): Promise<void>;
}

interface GuidepupModule {
  nvda: GuidepupScreenReader;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const distDir = path.resolve(rootDir, "layer2/dist");
const reportsDir = path.resolve(rootDir, "layer2/reports");

async function loadGuidepup(): Promise<GuidepupModule> {
  const modName = "@guidepup/guidepup";
  return (await import(modName)) as GuidepupModule;
}

async function withTimeout<T>(
  promise: Promise<T>,
  ms: number,
  label: string,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        timer = setTimeout(() => {
          console.warn(
            `[nvda-smoke] timed out after ${ms}ms waiting for ${label}`,
          );
          resolve(null);
        }, ms);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function main(): Promise<void> {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error(
      `Missing ${path.join(distDir, "index.html")}. Run \`pnpm layer2:build\` first.`,
    );
  }

  const { nvda } = await loadGuidepup();
  const server = createLayer2Server({ distDir, reportsDir });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const url = `http://127.0.0.1:${port}/`;

  const stationLogs: Record<string, string[]> = {};
  const assertions: Array<{
    readonly station: string;
    readonly ok: boolean;
    readonly detail: string;
  }> = [];

  await nvda.start();
  const browser = await chromium.launch({
    headless: false,
    args: ["--force-renderer-accessibility", "--start-maximized"],
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    await page.bringToFront();
    // Click neutral body area so Windows routes OS keyboard focus into Chromium
    await page.mouse.click(20, 20);
    await page.waitForTimeout(800);

    // 1. T-HERO-SMOKE: Follow toggle + Notes dialog open/Escape close via OS keys.
    // Because #hero-notes-textarea has autofocus, NVDA enters Focus Mode inside the
    // dialog; the first Escape exits Focus Mode and the second dismisses <dialog>.
    await nvda.clearSpokenPhraseLog();
    await page.locator("#hero-follow-btn").focus();
    await page.waitForTimeout(400);
    await withTimeout(nvda.press("Space"), 4000, "nvda.press(Space)");
    await page.waitForTimeout(400);
    await page.locator("#hero-open-notes").focus();
    await page.waitForTimeout(300);
    await withTimeout(nvda.press("Enter"), 4000, "nvda.press(Enter)");
    await page.waitForTimeout(500);
    await withTimeout(nvda.press("Escape"), 4000, "nvda.press(Escape 1)");
    await page.waitForTimeout(400);
    if (await page.locator("#hero-notes-dialog").isVisible()) {
      await withTimeout(nvda.press("Escape"), 4000, "nvda.press(Escape 2)");
      await page.waitForTimeout(400);
    }
    const heroDialogClosed = await page
      .locator("#hero-notes-dialog")
      .isHidden();
    const heroSpoken = await nvda.spokenPhraseLog();
    stationLogs["T-HERO-SMOKE"] = heroSpoken;
    const heroJoined = heroSpoken.join(" | ").toLowerCase();
    assertions.push({
      station: "T-HERO-SMOKE",
      ok:
        heroDialogClosed &&
        heroSpoken.length > 0 &&
        heroJoined.includes("follow"),
      detail: `dialogClosed=${heroDialogClosed}, captured ${heroSpoken.length} NVDA utterance(s)`,
    });

    // 2. T-AT-STATUS: Activate Queue tab (updates polite status region after 250ms debounce) + native range
    await nvda.clearSpokenPhraseLog();
    await page.locator("#vo-tab-queue").focus();
    await page.waitForTimeout(400);
    await withTimeout(nvda.press("Enter"), 4000, "nvda.press(Enter queue tab)");
    await page.waitForTimeout(900);
    await page.locator("#vo-adjust-slider").focus();
    await page.waitForTimeout(400);
    await withTimeout(nvda.press("ArrowRight"), 4000, "nvda.press(ArrowRight)");
    await page.waitForTimeout(700);
    const statusSpoken = await nvda.spokenPhraseLog();
    stationLogs["T-AT-STATUS"] = statusSpoken;
    const statusJoined = statusSpoken.join(" | ").toLowerCase();
    assertions.push({
      station: "T-AT-STATUS",
      ok:
        statusSpoken.length > 0 &&
        (statusJoined.includes("queue") ||
          statusJoined.includes("cadence") ||
          statusJoined.includes("slider") ||
          statusJoined.includes("selected")),
      detail: `Captured ${statusSpoken.length} NVDA utterance(s)`,
    });

    // 3. T-CLOSE-REQ: Native <dialog> + [popover="auto"]
    await nvda.clearSpokenPhraseLog();
    await page.locator("#open-native-dialog").focus();
    await page.waitForTimeout(300);
    await withTimeout(nvda.press("Enter"), 4000, "nvda.press(Enter dialog)");
    await page.waitForTimeout(400);
    await withTimeout(
      nvda.press("Escape"),
      4000,
      "nvda.press(Escape dialog 1)",
    );
    await page.waitForTimeout(400);
    if (await page.locator("#l2-native-dialog").isVisible()) {
      await withTimeout(
        nvda.press("Escape"),
        4000,
        "nvda.press(Escape dialog 2)",
      );
      await page.waitForTimeout(400);
    }
    const dialogClosed = await page.locator("#l2-native-dialog").isHidden();

    await page.locator("#open-native-popover").focus();
    await page.waitForTimeout(300);
    await withTimeout(nvda.press("Enter"), 4000, "nvda.press(Enter popover)");
    await page.waitForTimeout(400);
    await withTimeout(
      nvda.press("Escape"),
      4000,
      "nvda.press(Escape popover 1)",
    );
    await page.waitForTimeout(400);
    if (await page.locator("#l2-native-popover").isVisible()) {
      await withTimeout(
        nvda.press("Escape"),
        4000,
        "nvda.press(Escape popover 2)",
      );
      await page.waitForTimeout(400);
    }
    const popoverClosed = await page.locator("#l2-native-popover").isHidden();

    const closeSpoken = await nvda.spokenPhraseLog();
    stationLogs["T-CLOSE-REQ"] = closeSpoken;
    assertions.push({
      station: "T-CLOSE-REQ",
      ok: dialogClosed && popoverClosed,
      detail: `dialogClosed=${dialogClosed}, popoverClosed=${popoverClosed}, utterances=${closeSpoken.length}`,
    });

    // 4. T-HASH-FOCUS: #l2-dest-good destination landing
    await nvda.clearSpokenPhraseLog();
    await page.locator("#hash-link-good").focus();
    await page.waitForTimeout(300);
    await withTimeout(nvda.press("Enter"), 4000, "nvda.press(Enter hash)");
    await page.waitForTimeout(500);
    const hashActiveId = await page.evaluate(
      () => document.activeElement?.id ?? "",
    );
    const hashSpoken = await nvda.spokenPhraseLog();
    stationLogs["T-HASH-FOCUS"] = hashSpoken;
    assertions.push({
      station: "T-HASH-FOCUS",
      ok: hashActiveId === "l2-dest-good",
      detail: `activeElement=#${hashActiveId}, utterances=${hashSpoken.length}`,
    });
  } finally {
    await browser.close();
    await nvda.stop();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  fs.mkdirSync(reportsDir, { recursive: true });
  const generatedAt = new Date().toISOString();
  const report = {
    runner: "windows-nvda-guidepup",
    generatedAt,
    buildSha: process.env.GITHUB_SHA ?? "local",
    assertions,
    stationLogs,
  };
  fs.writeFileSync(
    path.join(reportsDir, "ci-nvda-smoke.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

  const mdLines = [
    `### Windows NVDA (CI Guidepup) — ${generatedAt.slice(0, 10)}`,
    "",
    `- **Build SHA:** \`${report.buildSha}\``,
    "",
    "| Station | Result | Detail |",
    "| :--- | :--- | :--- |",
    ...assertions.map(
      (a) =>
        `| \`${a.station}\` | **${a.ok ? "Pass" : "Fail"}** | ${a.detail} |`,
    ),
    "",
    "#### Captured NVDA Speech Logs",
    ...Object.entries(stationLogs).flatMap(([station, lines]) => [
      "",
      `##### ${station}`,
      "```",
      ...(lines.length > 0 ? lines : ["(no utterances captured)"]),
      "```",
    ]),
  ];
  fs.writeFileSync(
    path.join(reportsDir, "ci-nvda-smoke.md"),
    `${mdLines.join("\n")}\n`,
    "utf8",
  );

  console.log(mdLines.join("\n"));
  const failed = assertions.filter((a) => !a.ok);
  if (failed.length > 0) {
    console.error(
      `NVDA smoke failed on: ${failed.map((f) => f.station).join(", ")}`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
