#!/usr/bin/env node
/**
 * Non-invasive Pillar 3 CLI auditor.
 * Default: Layer 1a strictly read-only static snapshot (never overclaims PASS on unprobed behavior).
 * Opt-in `--probe`: Layer 1b Playwright behavioral probes (resize survival, overlay dismissal/explore/focus-return, Q7 label-swap).
 *
 * Usage: node bin/audit-url.ts <url1> [url2 ...] [--probe] [--probe-clicks] [--json]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import type { Page } from "@playwright/test";
import type {
  AuditResultItem,
  ObservedRuntimeEvidence,
} from "../packages/interaction/auditor.ts";

interface BrowserAuditorApi {
  auditSnapshot(
    stageEl: Element,
    observed?: ObservedRuntimeEvidence,
  ): {
    readonly kernel: {
      readonly stops: readonly { readonly nonSemantic: boolean }[];
      readonly overlays: readonly unknown[];
      readonly regions: readonly unknown[];
    };
    readonly results: AuditResultItem[];
    readonly spacing: {
      readonly hardFailures: readonly {
        readonly type: string;
        readonly label: string;
        readonly detail: string;
      }[];
      readonly coarseWarnings: readonly {
        readonly type: string;
        readonly label: string;
        readonly detail: string;
      }[];
    };
    readonly hashAudit: {
      readonly linksChecked: number;
      readonly malformedFragments: readonly string[];
      readonly missingTargets: readonly string[];
      readonly nonFocusableTargets: readonly string[];
      readonly missingFocusStyle: readonly string[];
      readonly unverifiedDueToCors?: boolean;
    };
    readonly switchStats: {
      readonly hasGroups: boolean;
      readonly groupStepsAvg: string;
      readonly flatStepsAvg: string;
    };
  };
  recoverTier1Kernel(stageEl: Element): {
    readonly stops: readonly {
      readonly nonSemantic: boolean;
      readonly disabled: boolean;
    }[];
  };
  isElementVisible(el: Element | null | undefined): el is HTMLElement;
  isElementDisabled(el: Element): boolean;
  getAccessibleName(el: Element): string;
  buildAgentYaml(stageEl: Element): { readonly yaml: string };
}

interface ProbeSummary {
  readonly enabled: boolean;
  readonly resizeChecked: boolean;
  readonly overlayProbed: boolean;
  readonly overlayNote: string;
  readonly labelSwapButtonsChecked: number;
  readonly observed: ObservedRuntimeEvidence;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const iifePath = path.resolve(
  __dirname,
  "../packages/interaction/dist/auditor.iife.js",
);
if (!fs.existsSync(iifePath)) {
  console.error(
    "Missing packages/interaction/dist/auditor.iife.js. Run `pnpm build` first.",
  );
  process.exit(1);
}
const auditorBundle = fs.readFileSync(iifePath, "utf8");

const args = process.argv.slice(2);
const jsonOut = args.includes("--json");
const runClickProbes = args.includes("--probe-clicks");
const runProbes = args.includes("--probe") || runClickProbes;
const urls = args.filter((a) => !a.startsWith("--"));
if (!urls.length) {
  console.error(
    "Usage: node bin/audit-url.ts <url1> [url2 ...] [--probe] [--probe-clicks] [--json]",
  );
  process.exit(1);
}

const waitFrames = async (page: Page) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
};

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width: 1280, height: 900 },
});
const reports: Record<string, unknown>[] = [];

try {
  for (const url of urls) {
    const page = await context.newPage();
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => pageErrors.push(String(err)));

    await page.goto(url, { waitUntil: "networkidle" });
    await waitFrames(page);

    // Phase A: Strictly read-only Layer 1a snapshot (no interaction, verify DOM untouched)
    const staticSnapshot = await page.evaluate((code: string) => {
      const fn = new Function(
        `${code}\nreturn __axmAuditor;`,
      ) as () => BrowserAuditorApi;
      const auditor = fn();
      (
        window as unknown as { __axmLoadedAuditor?: BrowserAuditorApi }
      ).__axmLoadedAuditor = auditor;
      const root = document.querySelector("main") || document.body;
      const beforeHtml = document.body.innerHTML;
      const audit = auditor.auditSnapshot(root);
      const afterHtml = document.body.innerHTML;
      const observerMutatedDom = beforeHtml !== afterHtml;
      if (observerMutatedDom) {
        const i10 = audit.results.find((r) => r.id === "I10");
        if (i10) {
          i10.status = "fail";
          i10.detail = "Observer mutated inspected DOM!";
        }
      }
      const agent = auditor.buildAgentYaml(root);
      return {
        title: document.title,
        url: location.href,
        domUnchanged: !observerMutatedDom,
        stopCount: audit.kernel.stops.length,
        nonSemanticStops: audit.kernel.stops.filter((s) => s.nonSemantic)
          .length,
        overlayCount: audit.kernel.overlays.length,
        regionCount: audit.kernel.regions.length,
        switchStats: audit.switchStats,
        hashAudit: audit.hashAudit,
        hardFailures: audit.spacing.hardFailures.map((x) => ({
          type: x.type,
          label: x.label,
          detail: x.detail,
        })),
        coarseWarnings: audit.spacing.coarseWarnings.map((x) => ({
          type: x.type,
          label: x.label,
          detail: x.detail,
        })),
        results: audit.results,
        agentLineCount: agent.yaml.split("\n").filter(Boolean).length,
      };
    }, auditorBundle);

    let finalReport: Record<string, unknown> = {
      layer: "1a-static",
      ...staticSnapshot,
      consoleErrors,
      pageErrors,
    };

    if (runProbes) {
      let observed: ObservedRuntimeEvidence = {
        observerMutatedDom: !staticSnapshot.domUnchanged,
      };

      // Probe 1: Responsive Resize Survival (I5)
      const beforeResize = await page.evaluate(() => {
        const auditor = (
          window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
        ).__axmLoadedAuditor;
        const root = document.querySelector("main") || document.body;
        const stops = auditor
          .recoverTier1Kernel(root)
          .stops.filter((s) => !s.nonSemantic && !s.disabled).length;
        const selected = [
          ...root.querySelectorAll(
            "[aria-selected='true'], [aria-current='true'], [aria-current='page']",
          ),
        ].map(
          (el) =>
            auditor.getAccessibleName(el) || el.id || el.tagName.toLowerCase(),
        );
        return { stops, selected };
      });

      await page.setViewportSize({ width: 360, height: 900 });
      await waitFrames(page);
      await page.waitForTimeout(80);

      const afterResize = await page.evaluate(() => {
        const auditor = (
          window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
        ).__axmLoadedAuditor;
        const root = document.querySelector("main") || document.body;
        const stops = auditor
          .recoverTier1Kernel(root)
          .stops.filter((s) => !s.nonSemantic && !s.disabled).length;
        const selected = [
          ...root.querySelectorAll(
            "[aria-selected='true'], [aria-current='true'], [aria-current='page']",
          ),
        ].map(
          (el) =>
            auditor.getAccessibleName(el) || el.id || el.tagName.toLowerCase(),
        );
        return { stops, selected };
      });

      await page.setViewportSize({ width: 1280, height: 900 });
      await waitFrames(page);
      await page.waitForTimeout(80);

      if (beforeResize.stops > 0 && afterResize.stops === 0) {
        observed = {
          ...observed,
          stateSurvivalFailed:
            "Narrowing viewport to 360px eliminated all visible interactive stops.",
        };
      } else if (
        beforeResize.selected.length > 0 &&
        JSON.stringify(beforeResize.selected) !==
          JSON.stringify(afterResize.selected)
      ) {
        observed = {
          ...observed,
          stateSurvivalFailed:
            "Responsive resize lost or altered active Selection/Current state.",
        };
      } else {
        observed = { ...observed, stateSurvivalVerified: true };
      }

      // Probe 2: Overlay Exploration + CloseRequest + Focus Return (I3, I4, I6)
      // Uses read-only overlay trigger detection for popovertarget / commandfor / aria-haspopup="dialog|menu|listbox|true"
      // (explicitly rejecting aria-haspopup="false" and non-type="button" controls inside <form>).
      const overlayPrep = await page.evaluate(() => {
        const auditor = (
          window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
        ).__axmLoadedAuditor;
        const root = document.querySelector("main") || document.body;
        const overlaySelector =
          "dialog[open], [popover]:popover-open, [role='dialog']:not([hidden]), [role='alertdialog']:not([hidden])";
        const findOpenOverlays = (): HTMLElement[] => {
          try {
            return [...document.querySelectorAll(overlaySelector)].filter(
              (el): el is HTMLElement => auditor.isElementVisible(el),
            );
          } catch {
            return [
              ...document.querySelectorAll(
                "dialog[open], [role='dialog']:not([hidden]), [role='alertdialog']:not([hidden])",
              ),
            ].filter((el): el is HTMLElement => auditor.isElementVisible(el));
          }
        };

        const openBefore = findOpenOverlays();
        const probeWindow = window as unknown as {
          __axmOverlayProbeState?: {
            preOpen: Set<HTMLElement>;
            targetOverlay: HTMLElement | null;
            trigger: HTMLButtonElement | null;
            triggerRegion: Element | null;
          };
        };

        if (openBefore.length > 0) {
          const targetOverlay = openBefore[openBefore.length - 1] ?? null;
          probeWindow.__axmOverlayProbeState = {
            preOpen: new Set(openBefore),
            targetOverlay,
            trigger: null,
            triggerRegion: null,
          };
          return { hasOverlay: true, clickedTrigger: false };
        }

        const triggerSelector = [
          "button[popovertarget]:not([disabled])",
          "button[commandfor]:not([disabled])",
          "button[aria-haspopup='dialog']:not([disabled])",
          "button[aria-haspopup='menu']:not([disabled])",
          "button[aria-haspopup='listbox']:not([disabled])",
          "button[aria-haspopup='true']:not([disabled])",
          "button[aria-controls][aria-expanded='false']:not([disabled])",
        ].join(",");

        const candidates = [
          ...root.querySelectorAll<HTMLButtonElement>(triggerSelector),
        ];
        const trigger = candidates.find((b) => {
          if (!auditor.isElementVisible(b) || auditor.isElementDisabled(b)) {
            return false;
          }
          // Reject aria-haspopup="false" defensively
          if (b.getAttribute("aria-haspopup")?.toLowerCase() === "false") {
            return false;
          }
          // Never click a <button> inside <form> unless type="button" explicitly
          if (
            b.closest("form") &&
            b.getAttribute("type")?.toLowerCase() !== "button"
          ) {
            return false;
          }
          return true;
        });

        if (!trigger) {
          probeWindow.__axmOverlayProbeState = {
            preOpen: new Set(),
            targetOverlay: null,
            trigger: null,
            triggerRegion: null,
          };
          return { hasOverlay: false, clickedTrigger: false };
        }

        const triggerRegion =
          trigger.closest(
            "nav, section, article, [role='region'], [role='tablist'], [role='toolbar']",
          ) ?? root;
        probeWindow.__axmOverlayProbeState = {
          preOpen: new Set(openBefore),
          targetOverlay: null,
          trigger,
          triggerRegion,
        };
        trigger.focus();
        trigger.click();
        return { hasOverlay: false, clickedTrigger: true };
      });

      await waitFrames(page);
      await page.waitForTimeout(80);

      // Snapshot external selection AFTER opening (before Tab/Arrow exploration) so trigger-induced
      // updates are never misattributed to exploration.
      const overlayAfterOpen = await page.evaluate(() => {
        const auditor = (
          window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
        ).__axmLoadedAuditor;
        const root = document.querySelector("main") || document.body;
        const probeState = (
          window as unknown as {
            __axmOverlayProbeState?: {
              preOpen: Set<HTMLElement>;
              targetOverlay: HTMLElement | null;
              trigger: HTMLButtonElement | null;
              triggerRegion: Element | null;
            };
          }
        ).__axmOverlayProbeState;

        const overlaySelector =
          "dialog[open], [popover]:popover-open, [role='dialog']:not([hidden]), [role='alertdialog']:not([hidden])";
        let openNow: HTMLElement[];
        try {
          openNow = [...document.querySelectorAll(overlaySelector)].filter(
            (el): el is HTMLElement => auditor.isElementVisible(el),
          );
        } catch {
          openNow = [
            ...document.querySelectorAll(
              "dialog[open], [role='dialog']:not([hidden]), [role='alertdialog']:not([hidden])",
            ),
          ].filter((el): el is HTMLElement => auditor.isElementVisible(el));
        }

        const targetOverlay =
          probeState?.targetOverlay ??
          openNow.find((el) => !probeState?.preOpen.has(el)) ??
          openNow[openNow.length - 1] ??
          null;

        if (probeState) {
          probeState.targetOverlay = targetOverlay;
        }
        if (!targetOverlay) {
          return {
            open: false,
            isMenuOrListbox: false,
            extSelBeforeExplore: [] as string[],
          };
        }

        const isMenuOrListbox = Boolean(
          targetOverlay.matches("[role='menu'], [role='listbox']") ||
          targetOverlay.querySelector("[role='menu'], [role='listbox']"),
        );

        const extSelBeforeExplore = [
          ...root.querySelectorAll(
            "[aria-selected='true'], [aria-current='true'], [aria-current='page']",
          ),
        ]
          .filter((el) => !targetOverlay.contains(el))
          .map(
            (el) => `${el.tagName}:${el.id}:${auditor.getAccessibleName(el)}`,
          );

        return {
          open: true,
          isMenuOrListbox,
          extSelBeforeExplore,
        };
      });

      let overlayProbed = false;
      let overlayNote = overlayPrep.clickedTrigger
        ? "Triggered candidate did not open a recognizable overlay"
        : "No open or triggerable overlay present";
      if (overlayAfterOpen.open) {
        overlayProbed = true;
        await page.keyboard.press("Tab");
        if (overlayAfterOpen.isMenuOrListbox) {
          await page.keyboard.press("ArrowDown");
        }
        await waitFrames(page);

        const extAfterExplore = await page.evaluate(() => {
          const auditor = (
            window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
          ).__axmLoadedAuditor;
          const root = document.querySelector("main") || document.body;
          const targetOverlay = (
            window as unknown as {
              __axmOverlayProbeState?: { targetOverlay: HTMLElement | null };
            }
          ).__axmOverlayProbeState?.targetOverlay;
          return [
            ...root.querySelectorAll(
              "[aria-selected='true'], [aria-current='true'], [aria-current='page']",
            ),
          ]
            .filter((el) => !(targetOverlay && targetOverlay.contains(el)))
            .map(
              (el) => `${el.tagName}:${el.id}:${auditor.getAccessibleName(el)}`,
            );
        });

        const commitChanged =
          JSON.stringify(overlayAfterOpen.extSelBeforeExplore) !==
          JSON.stringify(extAfterExplore);
        observed = {
          ...observed,
          ...(commitChanged
            ? { committedOnExplore: true }
            : { exploreWithoutCommitVerified: true }),
        };

        await page.keyboard.press("Escape");

        // Wait briefly (up to 180ms) for close animations on that SPECIFIC opened overlay
        const afterEscape = await page.evaluate(async () => {
          const auditor = (
            window as unknown as { __axmLoadedAuditor: BrowserAuditorApi }
          ).__axmLoadedAuditor;
          const root = document.querySelector("main") || document.body;
          const probeState = (
            window as unknown as {
              __axmOverlayProbeState?: {
                targetOverlay: HTMLElement | null;
                trigger: HTMLButtonElement | null;
                triggerRegion: Element | null;
              };
            }
          ).__axmOverlayProbeState;
          const targetOverlay = probeState?.targetOverlay ?? null;

          const isTargetStillOpen = () => {
            if (!targetOverlay || !targetOverlay.isConnected) return false;
            const tag = targetOverlay.tagName.toLowerCase();
            if (tag === "dialog") {
              return targetOverlay.hasAttribute("open");
            }
            if (targetOverlay.hasAttribute("popover")) {
              try {
                return targetOverlay.matches(":popover-open");
              } catch {
                return auditor.isElementVisible(targetOverlay);
              }
            }
            return auditor.isElementVisible(targetOverlay);
          };

          const deadline = performance.now() + 180;
          while (isTargetStillOpen() && performance.now() < deadline) {
            await new Promise<void>((resolve) => setTimeout(resolve, 20));
          }

          const stillOpen = isTargetStillOpen();
          const active = document.activeElement;
          const droppedToBody =
            active === document.body ||
            active === document.documentElement ||
            active === null;

          const trigger = probeState?.trigger ?? null;
          const triggerRegion = probeState?.triggerRegion ?? root;
          let returnedToOwner = false;
          if (!droppedToBody && active) {
            if (trigger && auditor.isElementVisible(trigger)) {
              returnedToOwner =
                active === trigger ||
                trigger.contains(active) ||
                triggerRegion.contains(active);
            } else {
              returnedToOwner =
                triggerRegion.contains(active) || root.contains(active);
            }
          }

          return { stillOpen, droppedToBody, returnedToOwner };
        });

        if (afterEscape.stillOpen) {
          observed = { ...observed, closeRequestFailed: true };
          overlayNote = "Opened overlay stayed open after Escape CloseRequest";
        } else {
          observed = {
            ...observed,
            closeRequestVerified: true,
            ...(afterEscape.droppedToBody || !afterEscape.returnedToOwner
              ? { focusDroppedToBody: true }
              : { focusReturnVerified: true }),
          };
          overlayNote = afterEscape.droppedToBody
            ? "Overlay dismissed via Escape, but focus dropped to document.body"
            : afterEscape.returnedToOwner
              ? "Overlay traversed, dismissed cleanly, and returned focus to trigger/owning region"
              : "Overlay dismissed via Escape, but focus landed outside the trigger and owning region";
        }
      }

      // Probe 3: Safe Q7 label-swap check ONLY on explicit type="button" controls outside <form>,
      // excluding destructive/commit verbs and verifying binary flip-back by clicking twice to restore state.
      const beforeProbeUrl = page.url();
      await page.goto(url, { waitUntil: "networkidle" });
      await waitFrames(page);

      const labelProbe = await page.evaluate(
        async ({
          code,
          allowSafeClicks,
        }: {
          readonly code: string;
          readonly allowSafeClicks: boolean;
        }) => {
          if (!allowSafeClicks) {
            return { checked: 0, swaps: [] as string[] };
          }
          const fn = new Function(
            `${code}\nreturn __axmAuditor;`,
          ) as () => BrowserAuditorApi;
          const auditor = fn();
          const root = document.querySelector("main") || document.body;
          const unsafeVerbRe =
            /\b(save|send|buy|publish|submit|delete|remove|reset|clear|apply|confirm|pay|checkout|order|close|dismiss|cancel|open|more)\b/i;

          const buttons = [
            ...root.querySelectorAll<HTMLButtonElement>(
              "button[type='button']:not([disabled])",
            ),
          ].filter((b) => {
            // Double-check explicit type="button" and strictly outside <form>
            if (b.getAttribute("type")?.toLowerCase() !== "button")
              return false;
            if (b.closest("form")) return false;
            if (!auditor.isElementVisible(b) || auditor.isElementDisabled(b)) {
              return false;
            }
            const haspopup = b.getAttribute("aria-haspopup")?.toLowerCase();
            if (
              b.hasAttribute("aria-pressed") ||
              b.hasAttribute("popovertarget") ||
              b.hasAttribute("commandfor") ||
              (haspopup && haspopup !== "false")
            ) {
              return false;
            }
            const role = b.getAttribute("role");
            if (
              role === "tab" ||
              role === "slider" ||
              b.hasAttribute("aria-selected")
            ) {
              return false;
            }
            const name = auditor.getAccessibleName(b);
            if (!name || unsafeVerbRe.test(name)) {
              return false;
            }
            return true;
          });

          const swaps: string[] = [];
          const limited = buttons.slice(0, 6);
          for (const btn of limited) {
            if (!btn.isConnected) continue;
            const before = auditor.getAccessibleName(btn);
            btn.click();
            await new Promise<void>((resolve) =>
              requestAnimationFrame(() =>
                requestAnimationFrame(() => resolve()),
              ),
            );
            if (!btn.isConnected) continue;
            const after = auditor.getAccessibleName(btn);
            if (
              before &&
              after &&
              before !== after &&
              !btn.hasAttribute("aria-pressed")
            ) {
              // Click a second time to verify binary flip-back and restore state
              btn.click();
              await new Promise<void>((resolve) =>
                requestAnimationFrame(() =>
                  requestAnimationFrame(() => resolve()),
                ),
              );
              const restored = btn.isConnected
                ? auditor.getAccessibleName(btn)
                : "";
              if (restored === before) {
                swaps.push(`${before} \u2194 ${after}`);
              }
            }
          }
          return { checked: limited.length, swaps };
        },
        {
          code: auditorBundle,
          allowSafeClicks: runClickProbes || !args.includes("--no-clicks"),
        },
      );

      if (page.url() === beforeProbeUrl && labelProbe.swaps.length > 0) {
        observed = { ...observed, labelSwapInvokes: labelProbe.swaps };
      }

      // Re-run auditSnapshot cleanly with collected observed evidence on a fresh load
      await page.goto(url, { waitUntil: "networkidle" });
      await waitFrames(page);
      const probedSnapshot = await page.evaluate(
        ({
          code,
          obs,
        }: {
          readonly code: string;
          readonly obs: ObservedRuntimeEvidence;
        }) => {
          const fn = new Function(
            `${code}\nreturn __axmAuditor;`,
          ) as () => BrowserAuditorApi;
          const auditor = fn();
          const root = document.querySelector("main") || document.body;
          const audit = auditor.auditSnapshot(root, obs);
          const agent = auditor.buildAgentYaml(root);
          return {
            title: document.title,
            url: location.href,
            stopCount: audit.kernel.stops.length,
            nonSemanticStops: audit.kernel.stops.filter((s) => s.nonSemantic)
              .length,
            overlayCount: audit.kernel.overlays.length,
            regionCount: audit.kernel.regions.length,
            switchStats: audit.switchStats,
            hashAudit: audit.hashAudit,
            hardFailures: audit.spacing.hardFailures.map((x) => ({
              type: x.type,
              label: x.label,
              detail: x.detail,
            })),
            coarseWarnings: audit.spacing.coarseWarnings.map((x) => ({
              type: x.type,
              label: x.label,
              detail: x.detail,
            })),
            results: audit.results,
            agentLineCount: agent.yaml.split("\n").filter(Boolean).length,
          };
        },
        { code: auditorBundle, obs: observed },
      );

      const probeSummary: ProbeSummary = {
        enabled: true,
        resizeChecked: true,
        overlayProbed,
        overlayNote,
        labelSwapButtonsChecked: labelProbe.checked,
        observed,
      };

      finalReport = {
        layer: "1a+1b-probed",
        domUnchanged: staticSnapshot.domUnchanged,
        ...probedSnapshot,
        probeSummary,
        consoleErrors,
        pageErrors,
      };
    }

    reports.push(finalReport);
    await page.close();
  }
} finally {
  await browser.close();
}

if (jsonOut) {
  console.log(JSON.stringify(reports, null, 2));
} else {
  for (const r of reports as Array<{
    readonly layer: string;
    readonly title: string;
    readonly url: string;
    readonly domUnchanged: boolean;
    readonly stopCount: number;
    readonly regionCount: number;
    readonly overlayCount: number;
    readonly switchStats: {
      readonly hasGroups: boolean;
      readonly groupStepsAvg: string;
      readonly flatStepsAvg: string;
    };
    readonly hashAudit: {
      readonly linksChecked: number;
      readonly malformedFragments: readonly string[];
      readonly missingTargets: readonly string[];
      readonly nonFocusableTargets: readonly string[];
      readonly missingFocusStyle: readonly string[];
    };
    readonly results: readonly AuditResultItem[];
    readonly probeSummary?: ProbeSummary;
  }>) {
    console.log(`\n=== [${r.layer}] ${r.title || r.url} (${r.url}) ===`);
    console.log(
      `Stops: ${r.stopCount} | Regions: ${r.regionCount} | Overlays: ${r.overlayCount} | Switch: ${
        r.switchStats.hasGroups
          ? `grouped avg ${r.switchStats.groupStepsAvg} vs flat ${r.switchStats.flatStepsAvg}`
          : `flat ${r.switchStats.flatStepsAvg}`
      } | I10 DOM intact: ${r.domUnchanged}`,
    );
    if (r.probeSummary) {
      console.log(
        `  Layer 1b probes: resize=${r.probeSummary.resizeChecked} | overlay=${r.probeSummary.overlayProbed} (${r.probeSummary.overlayNote}) | labelSwapChecked=${r.probeSummary.labelSwapButtonsChecked}`,
      );
    }
    for (const item of r.results) {
      console.log(
        `  [${item.status.toUpperCase()}] ${item.id} (${item.title}): ${item.detail}`,
      );
    }
    if (r.hashAudit.linksChecked) {
      console.log(
        `  Hash audit: ${r.hashAudit.linksChecked} local links, malformed=${JSON.stringify(r.hashAudit.malformedFragments)}, missing=${JSON.stringify(r.hashAudit.missingTargets)}, nonFocusable=${JSON.stringify(r.hashAudit.nonFocusableTargets)}, missingFocusStyle=${JSON.stringify(r.hashAudit.missingFocusStyle)}`,
      );
    }
  }
}
