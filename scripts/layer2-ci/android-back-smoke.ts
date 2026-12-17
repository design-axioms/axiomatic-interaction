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
import type { Page } from "@playwright/test";
import { createLayer2Server } from "../../layer2/serve.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const distDir = path.resolve(rootDir, "layer2/dist");
const reportsDir = path.resolve(rootDir, "layer2/reports");

function adb(args: readonly string[]): string {
  return execFileSync("adb", args, { encoding: "utf8" }).trim();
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

function getLogcatTail(lines = 40): string {
  try {
    return adb(["logcat", "-d", "-t", String(lines)]);
  } catch {
    return "(logcat unavailable)";
  }
}

function getWindowAndInputSummary(): Record<string, string> {
  const summary: Record<string, string> = {};
  try {
    const win = adb(["shell", "dumpsys", "window", "windows"]);
    const interesting = win
      .split("\n")
      .filter((line) =>
        /mCurrentFocus|mFocusedApp|Window #|isOnScreen|isVisible|ModalDialog|Popup|Chrome/.test(
          line,
        ),
      )
      .slice(0, 35)
      .join("\n");
    summary.windows = interesting;
  } catch {
    summary.windows = "(dumpsys window unavailable)";
  }
  try {
    const inp = adb(["shell", "dumpsys", "input"]);
    const idx = inp.indexOf("Input Dispatcher State:");
    const slice = idx >= 0 ? inp.slice(idx) : inp;
    summary.inputDispatcher = slice
      .split("\n")
      .filter((line) =>
        /FocusedWindow|FocusedApplication|InboundQueue|OutboundQueue|KeyEvent|BACK|Drop|Pending|TouchedWindow/.test(
          line,
        ),
      )
      .slice(0, 30)
      .join("\n");
  } catch {
    summary.inputDispatcher = "(dumpsys input unavailable)";
  }
  try {
    const ui = adb([
      "shell",
      "uiautomator dump /sdcard/axm-ui.xml >/dev/null 2>&1 && cat /sdcard/axm-ui.xml",
    ]);
    // Extract compact node summaries (package, class, text, content-desc)
    const nodes = [...ui.matchAll(/<node\b[^>]*>/g)]
      .map((m) => {
        const tag = m[0];
        const pkg = /package="([^"]*)"/.exec(tag)?.[1] ?? "";
        const text = /text="([^"]*)"/.exec(tag)?.[1] ?? "";
        const desc = /content-desc="([^"]*)"/.exec(tag)?.[1] ?? "";
        const cls = /class="([^"]*)"/.exec(tag)?.[1]?.split(".").pop() ?? "";
        if (!text && !desc) return "";
        return `${pkg}:${cls}(text=${JSON.stringify(text)}, desc=${JSON.stringify(desc)})`;
      })
      .filter(Boolean)
      .slice(0, 25);
    summary.uiNodes = nodes.join(" | ");
  } catch {
    summary.uiNodes = "(uiautomator unavailable)";
  }
  return summary;
}

async function pollUntil<T>(
  predicate: () => Promise<T | null>,
  options: { readonly timeoutMs: number; readonly intervalMs?: number },
): Promise<T | null> {
  const deadline = Date.now() + options.timeoutMs;
  const intervalMs = options.intervalMs ?? 100;
  while (true) {
    const value = await predicate();
    if (value !== null) return value;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return null;
    await new Promise((resolve) =>
      setTimeout(resolve, Math.min(intervalMs, remaining)),
    );
  }
}

async function collectDiagnostics(page: Page, contextLabel: string) {
  const focusedWindow = getFocusedWindow();
  let pageState: Record<string, unknown>;
  try {
    pageState = await Promise.race([
      page.evaluate(() => {
        const dialog = document.getElementById(
          "l2-native-dialog",
        ) as HTMLDialogElement | null;
        const popover = document.getElementById("l2-native-popover");
        const watcher = document.getElementById("l2-watcher-sheet");
        const broken = document.getElementById("l2-broken-modal");
        return {
          url: window.location.href,
          visibilityState: document.visibilityState,
          hasFocus: document.hasFocus(),
          scrollY: Math.round(window.scrollY),
          activeElement: document.activeElement
            ? `${document.activeElement.tagName.toLowerCase()}#${document.activeElement.id}`
            : null,
          overlays: {
            nativeDialogOpen: dialog?.open ?? null,
            nativePopoverOpen: popover?.matches(":popover-open") ?? null,
            watcherSheetHidden: watcher?.hidden ?? null,
            brokenModalHidden: broken?.hidden ?? null,
          },
          readout:
            document.getElementById("close-req-readout")?.textContent?.trim() ??
            "",
        };
      }),
      new Promise<Record<string, unknown>>((resolve) =>
        setTimeout(() => resolve({ evaluateTimedOut: true }), 2000),
      ),
    ]);
  } catch (err) {
    pageState = {
      url: page.url(),
      evaluateError: err instanceof Error ? err.message : String(err),
    };
  }
  return { contextLabel, focusedWindow, pageState };
}

async function logFailureDiagnostics(
  page: Page,
  contextLabel: string,
  includeLogcat = false,
): Promise<void> {
  const diag = await collectDiagnostics(page, contextLabel);
  console.error(`[android-back-smoke:diag] ${JSON.stringify(diag, null, 2)}`);
  if (includeLogcat) {
    const osState = getWindowAndInputSummary();
    console.error(
      `[android-back-smoke:os]\n${JSON.stringify(osState, null, 2)}`,
    );
    console.error(`[android-back-smoke:logcat]\n${getLogcatTail(40)}`);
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

    // Pre-grant POST_NOTIFICATIONS and suppress system ANR/crash dialogs so
    // background emulator apps cannot steal focus during KEYCODE_BACK tests.
    try {
      adb(["shell", "settings", "put", "global", "hide_error_dialogs", "1"]);
    } catch {
      // Ignore if setting cannot be applied
    }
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

    // Wait until Android's input service is registered and Chrome can receive
    // key events reliably (reactivecircus/android-emulator-runner exits boot
    // check as soon as sys.boot_completed=1, before InputManagerService /
    // BOOT_COMPLETED broadcasts finish settling).
    await pollUntil(
      async () => {
        try {
          const svc = adb(["shell", "service", "check", "input"]);
          return svc.includes("found") ? svc : null;
        } catch {
          return null;
        }
      },
      { timeoutMs: 10000, intervalMs: 250 },
    );

    const devices = await android.devices();
    const firstDevice = devices[0];
    if (!firstDevice) {
      throw new Error("No Android emulator/device found via adb.");
    }
    const device = firstDevice;

    const context = await device.launchBrowser();

    try {
      // Wait for Chrome's initial tab + Android BackPressManager / predictive-back
      // callback registration to settle before using the tab. Opening a fresh
      // tab (rather than Playwright's `am start -a ACTION_VIEW -d about:blank`
      // external-app intent tab) avoids Chrome's FROM_EXTERNAL_APP minimize-on-back
      // path, and establishing a real user-initiated link navigation gives
      // Chrome's TabHistory / OnBackInvokedDispatcher a valid back-stack entry.
      const page = await context.newPage();

      // Dismiss any Android OS system dialog covering Chrome during cold boot
      for (let i = 0; i < 2; i++) {
        const focusWin = getFocusedWindow();
        if (focusWin.includes("com.android.chrome")) break;
        console.log(
          `[android-back-smoke] dismissing non-Chrome window: ${focusWin}`,
        );
        await device.shell("input keyevent 4");
        await pollUntil(
          async () => {
            const nextWin = getFocusedWindow();
            return nextWin !== focusWin ||
              nextWin.includes("com.android.chrome")
              ? nextWin
              : null;
          },
          { timeoutMs: 2000, intervalMs: 100 },
        );
      }

      async function navigateToRig(): Promise<void> {
        // Establish a real 2-entry history stack (`prevUrl` -> `rigUrl`) via
        // an actual link click on `prevUrl` so Chrome Android registers a real
        // user-activated back-history entry with `OnBackInvokedDispatcher`
        // (and never falls through to `moveTaskToBack` / NexusLauncher on API 36).
        await page.goto(prevUrl, { waitUntil: "domcontentloaded" });
        await page.evaluate((targetUrl: string) => {
          const a = document.createElement("a");
          a.id = "__axm_seed_nav";
          a.href = targetUrl;
          a.textContent = "Enter Layer 2 Rig";
          a.style.cssText =
            "position:fixed;top:16px;left:16px;z-index:99999;padding:16px;background:#000;color:#fff;";
          document.body.prepend(a);
        }, rigUrl);
        await Promise.all([
          page.waitForURL(rigUrl, { waitUntil: "domcontentloaded" }),
          page.locator("#__axm_seed_nav").click(),
        ]);
        // Wait for rig.js (`defer`) to finish initial render and self-audit.
        await page.waitForFunction(
          () => {
            const badge = document.getElementById("self-audit-badge");
            return (
              document.readyState === "complete" &&
              badge !== null &&
              !badge.textContent?.includes("Auditing")
            );
          },
          { timeout: 10000 },
        );
        // Scroll T-CLOSE-REQ into view once so each case's trigger sits inside
        // the viewport without repeated cross-document scroll animations.
        await page.locator("#station-T-CLOSE-REQ").scrollIntoViewIfNeeded();
      }

      async function assertChromeReadyForCase(caseName: string): Promise<void> {
        const focusWin = getFocusedWindow();
        if (!focusWin.includes("com.android.chrome")) {
          await logFailureDiagnostics(
            page,
            `pre-${caseName}-not-foreground`,
            true,
          );
          throw new Error(
            `[${caseName}] Chrome is not the focused Android window before test case: ${focusWin}`,
          );
        }
        // Verify the compositor is actively ticking rAF (fails fast with real
        // diagnostics rather than stalling 30s inside Playwright's stability wait).
        const rafResult = await Promise.race([
          page.evaluate(
            () =>
              new Promise<{
                readonly ok: true;
                readonly visibilityState: DocumentVisibilityState;
                readonly hasFocus: boolean;
              }>((resolve) =>
                requestAnimationFrame(() =>
                  resolve({
                    ok: true,
                    visibilityState: document.visibilityState,
                    hasFocus: document.hasFocus(),
                  }),
                ),
              ),
          ),
          new Promise<{ readonly ok: false }>((resolve) =>
            setTimeout(() => resolve({ ok: false }), 3000),
          ),
        ]);
        if (!rafResult.ok || rafResult.visibilityState !== "visible") {
          await logFailureDiagnostics(
            page,
            `pre-${caseName}-raf-or-visibility-stalled`,
            true,
          );
          throw new Error(
            `[${caseName}] Chrome page not actively rendering before click (${JSON.stringify(rafResult)}, focus=${focusWin})`,
          );
        }
      }

      async function ensureRigPage(caseName: string): Promise<void> {
        if (page.url() !== rigUrl) {
          await navigateToRig();
        }
        await assertChromeReadyForCase(caseName);
      }

      /**
       * After sending real Android `KEYCODE_BACK`, poll until the overlay is
       * dismissed or Chrome navigates away from `rigUrl` (up to `timeoutMs`).
       */
      async function waitForBackOutcome(
        overlaySelector: string,
        timeoutMs = 4000,
      ): Promise<{
        readonly dismissed: boolean;
        readonly navigatedAway: boolean;
        readonly elapsedMs: number;
      }> {
        const start = Date.now();
        const outcome = await pollUntil(
          async () => {
            if (page.url() !== rigUrl) {
              return { dismissed: false, navigatedAway: true };
            }
            try {
              const hidden = await page.locator(overlaySelector).isHidden();
              if (hidden) {
                return { dismissed: true, navigatedAway: false };
              }
            } catch {
              // Execution context destroyed mid-navigation; confirm on next tick.
              if (page.url() !== rigUrl) {
                return { dismissed: false, navigatedAway: true };
              }
            }
            return null;
          },
          { timeoutMs, intervalMs: 100 },
        );
        const elapsedMs = Date.now() - start;
        if (outcome) {
          return { ...outcome, elapsedMs };
        }
        return {
          dismissed: false,
          navigatedAway: page.url() !== rigUrl,
          elapsedMs,
        };
      }

      await navigateToRig();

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

      async function runNativeCase(spec: {
        readonly name: string;
        readonly triggerSelector: string;
        readonly overlaySelector: string;
        readonly fallbackClose: () => Promise<void>;
        readonly extraDetail?: string;
      }): Promise<void> {
        try {
          await ensureRigPage(spec.name);
          await page.locator(spec.triggerSelector).click();
          let opened = false;
          try {
            await page
              .locator(spec.overlaySelector)
              .waitFor({ state: "visible", timeout: 5000 });
            opened = true;
          } catch {
            opened = false;
          }
          // Wait for Chrome's user-activation + CloseWatcher IPC to settle
          // before injecting OS-level KEYCODE_BACK.
          const preBackTs = new Date().toISOString();
          if (opened) {
            await page.evaluate(
              () =>
                new Promise<void>((resolve) =>
                  requestAnimationFrame(() => resolve()),
                ),
            );
          }
          const preBackFocus = getFocusedWindow();
          console.log(
            `[android-back-smoke] [${spec.name}] sending KEYCODE_BACK at ${preBackTs} (opened=${opened}, focus=${preBackFocus})`,
          );
          const keyOut = (await device.shell("input keyevent 4"))
            .toString("utf8")
            .trim();
          const postBackFocus = getFocusedWindow();
          if (keyOut || postBackFocus !== preBackFocus) {
            console.log(
              `[android-back-smoke] [${spec.name}] keyevent out=${JSON.stringify(keyOut)} postFocus=${postBackFocus}`,
            );
          }
          const { dismissed, navigatedAway, elapsedMs } =
            await waitForBackOutcome(spec.overlaySelector, 4000);
          if (!opened || !dismissed) {
            await logFailureDiagnostics(page, `${spec.name}-failed`, true);
          }
          if (!navigatedAway && !dismissed) {
            await spec.fallbackClose();
            await page
              .locator(spec.overlaySelector)
              .waitFor({ state: "hidden", timeout: 3000 })
              .catch(() => {});
          }
          const extra = spec.extraDetail ? `, ${spec.extraDetail}` : "";
          results.push({
            name: spec.name,
            ok: opened && dismissed,
            detail: `opened=${opened}, dismissedByKeycodeBack=${dismissed}, navigatedAway=${navigatedAway}, elapsedMs=${elapsedMs}${extra}`,
          });
        } catch (err) {
          await logFailureDiagnostics(page, `${spec.name}-exception`, true);
          throw err;
        }
      }

      // 1. Native <dialog>
      await runNativeCase({
        name: "native-<dialog>",
        triggerSelector: "#open-native-dialog",
        overlaySelector: "#l2-native-dialog",
        fallbackClose: () =>
          page.evaluate(() => {
            (
              document.getElementById(
                "l2-native-dialog",
              ) as HTMLDialogElement | null
            )?.close();
          }),
      });

      // 2. Native [popover="auto"]
      await runNativeCase({
        name: 'native-[popover="auto"]',
        triggerSelector: "#open-native-popover",
        overlaySelector: "#l2-native-popover",
        fallbackClose: () =>
          page.evaluate(() => {
            (
              document.getElementById("l2-native-popover") as HTMLElement | null
            )?.hidePopover?.();
          }),
      });

      // 3. Native CloseWatcher Sheet
      await runNativeCase({
        name: "native-CloseWatcher",
        triggerSelector: "#open-watcher-sheet",
        overlaySelector: "#l2-watcher-sheet",
        fallbackClose: () =>
          page
            .locator("#l2-watcher-close-btn")
            .click()
            .catch(() => {}),
        extraDetail: `hasCloseWatcher=${hasCloseWatcher}`,
      });

      // 4. Negative control: Broken <div> Modal (Escape keydown ONLY)
      // Must NOT cleanly dismiss the overlay while staying on the same page:
      // KEYCODE_BACK should either leave it stuck open or navigate back away from the page.
      try {
        await ensureRigPage("negative-control-broken-div-modal");
        await page.locator("#open-broken-modal").click();
        let brokenOpened = false;
        try {
          await page
            .locator("#l2-broken-modal")
            .waitFor({ state: "visible", timeout: 5000 });
          brokenOpened = true;
        } catch {
          brokenOpened = false;
        }
        await device.shell("input keyevent 4");

        // Bounded observation window: exit immediately if Chrome navigates away
        // or (unexpectedly) hides the broken modal; otherwise confirm after
        // 1500ms that it stayed stuck open on the same page.
        const negStart = Date.now();
        const negOutcome = await pollUntil(
          async () => {
            if (page.url() !== rigUrl) {
              return { kind: "navigated" as const };
            }
            try {
              const hidden = await page.evaluate(
                () =>
                  document.getElementById("l2-broken-modal")?.hidden ?? null,
              );
              if (hidden === true) {
                return { kind: "unexpectedly-closed" as const };
              }
            } catch {
              // Execution context can reset mid-navigation; wait for URL to settle.
              const settled = await pollUntil(
                async () => (page.url() !== rigUrl ? true : null),
                { timeoutMs: 2000, intervalMs: 100 },
              );
              if (settled) return { kind: "navigated" as const };
            }
            return null;
          },
          { timeoutMs: 1500, intervalMs: 100 },
        );
        const negElapsedMs = Date.now() - negStart;

        const urlAfterBack = page.url();
        const navigatedAway =
          negOutcome?.kind === "navigated" || urlAfterBack !== rigUrl;
        let readout = navigatedAway ? "navigated-away" : "";
        let stillVisibleOnSamePage = false;
        if (!navigatedAway) {
          try {
            const state = await page.evaluate(() => ({
              hidden:
                document.getElementById("l2-broken-modal")?.hidden ?? null,
              readout:
                document
                  .getElementById("close-req-readout")
                  ?.textContent?.trim() ?? "",
            }));
            stillVisibleOnSamePage = state.hidden === false;
            readout = state.readout;
          } catch (err) {
            const settled = await pollUntil(
              async () => (page.url() !== rigUrl ? true : null),
              { timeoutMs: 2000, intervalMs: 100 },
            );
            if (!settled) throw err;
            readout = "navigated-away";
          }
        }
        const finalUrl = page.url();
        const finalNavigatedAway = navigatedAway || finalUrl !== rigUrl;
        const ok =
          brokenOpened && (stillVisibleOnSamePage || finalNavigatedAway);
        if (!ok) {
          await logFailureDiagnostics(
            page,
            "negative-control-broken-div-modal-failed",
            true,
          );
        }
        results.push({
          name: "negative-control-broken-div-modal",
          ok,
          detail: `opened=${brokenOpened}, ignoredBack=${stillVisibleOnSamePage}, navigatedAway=${finalNavigatedAway}, elapsedMs=${negElapsedMs}, urlAfter=${finalUrl}, readout=${readout}`,
        });
      } catch (err) {
        await logFailureDiagnostics(
          page,
          "negative-control-broken-div-modal-exception",
          true,
        );
        throw err;
      }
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
