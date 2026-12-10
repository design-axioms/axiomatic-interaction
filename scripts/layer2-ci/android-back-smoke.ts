#!/usr/bin/env node
/**
 * Layer 2 Automated Android System Back (`KEYCODE_BACK`) Verification Runner.
 *
 * Designed for GitHub Actions `ubuntu-latest` + `reactivecircus/android-emulator-runner@v2`
 * (API 36, x86_64, Chrome 133+ with `CloseWatcher` enabled). Serves `layer2/dist/` locally,
 * maps the port into the emulator via `adb reverse`, launches Chrome on Android via
 * Playwright's `_android` driver, opens each overlay in `T-CLOSE-REQ`, sends real Android
 * `input keyevent 4` (`KEYCODE_BACK`), and records whether native surfaces dismiss cleanly
 * while the negative-control Broken `<div>` Modal does not.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { _android as android } from "@playwright/test";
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

function getFocusedWindow(): string {
  try {
    const out = adb(["shell", "dumpsys", "window"]);
    const match = out.match(/mCurrentFocus=.*$/m);
    return match ? match[0] : "unknown";
  } catch {
    return "unknown";
  }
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
  const prevUrl = `http://127.0.0.1:${port}/?entry=prev`;
  const rigUrl = `http://127.0.0.1:${port}/`;

  const results: BackCaseResult[] = [];
  let userAgent = "unknown";
  let hasCloseWatcher = false;

  try {
    adb(["reverse", `tcp:${port}`, `tcp:${port}`]);

    // Pre-grant POST_NOTIFICATIONS so Android 13–16 does not pop a system
    // permission dialog over Chrome on first launch (which would swallow Back #1).
    try {
      adb([
        "shell",
        "pm",
        "grant",
        "com.android.chrome",
        "android.permission.POST_NOTIFICATIONS",
      ]);
    } catch {
      // Ignore if permission is not declared or already granted
    }

    const devices = await android.devices();
    const device = devices[0];
    if (!device) {
      throw new Error("No Android emulator/device found via adb.");
    }

    const context = await device.launchBrowser();

    try {
      let initialPage = context.pages()[0];
      if (!initialPage) {
        await sleep(500);
        initialPage = context.pages()[0] ?? (await context.newPage());
      }
      const page = initialPage;

      // Dismiss any Android OS system dialog covering Chrome before testing
      for (let i = 0; i < 2; i++) {
        const focusWin = getFocusedWindow();
        if (focusWin.includes("com.android.chrome")) break;
        console.log(
          `[android-back-smoke] dismissing non-Chrome window: ${focusWin}`,
        );
        await device.shell("input keyevent 4");
        await sleep(500);
      }

      // Establish a real 2-entry history stack (`prevUrl` -> `rigUrl`) so an
      // unhandled KEYCODE_BACK navigates back cleanly rather than closing the tab.
      await page.goto(prevUrl, { waitUntil: "networkidle" });
      await page.goto(rigUrl, { waitUntil: "networkidle" });
      await sleep(500);

      const env = await page.evaluate(() => ({
        ua: navigator.userAgent,
        closeWatcher:
          typeof (window as unknown as { CloseWatcher?: unknown })
            .CloseWatcher === "function",
        historyLength: window.history.length,
      }));
      userAgent = env.ua;
      hasCloseWatcher = env.closeWatcher;
      console.log(
        `[android-back-smoke] UA=${userAgent} CloseWatcher=${hasCloseWatcher} history=${env.historyLength} focus=${getFocusedWindow()}`,
      );

      async function ensureRigPage(): Promise<void> {
        if (page.url() !== rigUrl) {
          await page.goto(prevUrl, { waitUntil: "networkidle" });
          await page.goto(rigUrl, { waitUntil: "networkidle" });
          await sleep(400);
        }
      }

      // 1. Native <dialog>
      await ensureRigPage();
      await page.locator("#open-native-dialog").click();
      await sleep(500);
      const dialogOpened = await page.locator("#l2-native-dialog").isVisible();
      await device.shell("input keyevent 4");
      await sleep(700);
      const dialogNavigatedAway = page.url() !== rigUrl;
      const dialogClosed =
        !dialogNavigatedAway &&
        (await page.locator("#l2-native-dialog").isHidden());
      if (!dialogNavigatedAway && !dialogClosed) {
        await page.evaluate(() => {
          (
            document.getElementById(
              "l2-native-dialog",
            ) as HTMLDialogElement | null
          )?.close();
        });
      }
      results.push({
        name: "native-<dialog>",
        ok: dialogOpened && dialogClosed,
        detail: `opened=${dialogOpened}, dismissedByKeycodeBack=${dialogClosed}, navigatedAway=${dialogNavigatedAway}`,
      });

      // 2. Native [popover="auto"]
      await ensureRigPage();
      await page.locator("#open-native-popover").click();
      await sleep(500);
      const popOpened = await page.locator("#l2-native-popover").isVisible();
      await device.shell("input keyevent 4");
      await sleep(700);
      const popNavigatedAway = page.url() !== rigUrl;
      const popClosed =
        !popNavigatedAway &&
        (await page.locator("#l2-native-popover").isHidden());
      if (!popNavigatedAway && !popClosed) {
        await page.evaluate(() => {
          (
            document.getElementById("l2-native-popover") as HTMLElement | null
          )?.hidePopover?.();
        });
      }
      results.push({
        name: 'native-[popover="auto"]',
        ok: popOpened && popClosed,
        detail: `opened=${popOpened}, dismissedByKeycodeBack=${popClosed}, navigatedAway=${popNavigatedAway}`,
      });

      // 3. Native CloseWatcher Sheet
      await ensureRigPage();
      await page.locator("#open-watcher-sheet").click();
      await sleep(500);
      const sheetOpened = await page.locator("#l2-watcher-sheet").isVisible();
      await device.shell("input keyevent 4");
      await sleep(700);
      const sheetNavigatedAway = page.url() !== rigUrl;
      const sheetClosed =
        !sheetNavigatedAway &&
        (await page.locator("#l2-watcher-sheet").isHidden());
      if (!sheetNavigatedAway && !sheetClosed) {
        await page
          .locator("#close-watcher-sheet")
          .click()
          .catch(() => {});
      }
      results.push({
        name: "native-CloseWatcher",
        ok: sheetOpened && sheetClosed,
        detail: `opened=${sheetOpened}, dismissedByKeycodeBack=${sheetClosed}, navigatedAway=${sheetNavigatedAway}, hasCloseWatcher=${hasCloseWatcher}`,
      });

      // 4. Negative control: Broken <div> Modal (Escape keydown ONLY)
      // Must NOT cleanly dismiss the overlay while staying on the same page:
      // KEYCODE_BACK should either leave it stuck open or navigate back away from the page.
      await ensureRigPage();
      await page.locator("#open-broken-modal").click();
      await sleep(500);
      const brokenOpened = await page.locator("#l2-broken-modal").isVisible();
      await device.shell("input keyevent 4");
      await sleep(1200);
      let urlAfterBack = page.url();
      let navigatedAway = urlAfterBack !== rigUrl;
      let brokenState: { hidden: boolean | string | null; readout: string };
      if (navigatedAway) {
        brokenState = { hidden: null, readout: "navigated-away" };
      } else {
        try {
          brokenState = await page.evaluate(() => ({
            hidden: document.getElementById("l2-broken-modal")?.hidden ?? null,
            readout:
              document
                .getElementById("close-req-readout")
                ?.textContent?.trim() ?? "",
          }));
        } catch (err) {
          // If Chrome navigated away mid-evaluate(), wait briefly for the URL to settle
          // and confirm whether KEYCODE_BACK actually left the rig page.
          await sleep(800);
          urlAfterBack = page.url();
          navigatedAway = urlAfterBack !== rigUrl;
          if (!navigatedAway) throw err;
          brokenState = { hidden: null, readout: "navigated-away" };
        }
      }
      const stillVisibleOnSamePage =
        !navigatedAway && brokenState.hidden === false;
      results.push({
        name: "negative-control-broken-div-modal",
        ok: brokenOpened && (stillVisibleOnSamePage || navigatedAway),
        detail: `opened=${brokenOpened}, ignoredBack=${stillVisibleOnSamePage}, navigatedAway=${navigatedAway}, urlAfter=${urlAfterBack}, readout=${brokenState.readout}`,
      });
    } finally {
      await context.close();
      await device.close();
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
    userAgent,
    hasCloseWatcher,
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
    `- **User-Agent:** \`${userAgent}\``,
    `- **CloseWatcher:** \`${hasCloseWatcher}\``,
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
