import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const rigHtmlPath = path.resolve(rootDir, "layer2/dist/index.html");
const rigUrl = `file://${rigHtmlPath}`;
const auditorIife = fs.readFileSync(
  path.resolve(rootDir, "packages/interaction/dist/auditor.iife.js"),
  "utf8",
);

const EXPECTED_STATIONS = [
  "T-HERO-SMOKE",
  "T-AT-STATUS",
  "T-CLOSE-REQ",
  "T-SPATIAL-NAV",
  "T-IME-COMPOSE",
  "T-SWITCH-SCAN",
  "T-HASH-FOCUS",
] as const;

test.describe("Layer 2 Physical-Device Qualification Rig", () => {
  test("loads cleanly with zero errors, passes static audit, exercises all 7 stations, reports CloseWatcher honestly, and exports structured provenance + N/A verdicts", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });

    await page.goto(rigUrl);

    // Verify all 7 stations render visibly
    for (const id of EXPECTED_STATIONS) {
      await expect(page.locator(`#station-${id}`)).toBeVisible();
    }

    // Independently inject Layer 1a auditor and verify descriptive rule IDs
    await page.addScriptTag({ content: auditorIife });
    const audit = await page.evaluate(() => {
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              results: Array<{ id: string; status: string; detail: string }>;
              spacing: {
                hardFailures: Array<{ label: string; detail: string }>;
              };
            };
          };
        }
      ).__axmAuditor;
      const root = document.getElementById("stations-root")!;
      const before = root.innerHTML;
      const snap = api.auditSnapshot(root);
      const after = root.innerHTML;
      const byId: Record<string, { status: string; detail: string }> = {};
      for (const r of snap.results) {
        byId[r.id] = { status: r.status, detail: r.detail };
      }
      return {
        domIntact: before === after,
        byId,
        hardFailures: snap.spacing.hardFailures,
      };
    });

    expect(audit.domIntact).toBe(true);
    expect(audit.byId["no-nested-interactive"]?.status).toBe("pass");
    expect(audit.byId["semantic-controls-and-toggles"]?.status).toBe("pass");
    expect(audit.byId["pointer-drag-parity"]?.status).toBe("pass");
    expect(audit.byId["read-only-audit"]?.status).toBe("pass");
    expect(audit.hardFailures).toEqual([]);
    expect(audit.byId["target-size-minimum"]?.status).not.toBe("fail");

    // Station 0: T-HERO-SMOKE (Follow toggle, native <input type="range"> + step buttons, Notes dialog)
    await page.locator("#hero-follow-btn").click();
    await expect(page.locator("#hero-follow-btn")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#hero-width-inc").click();
    await expect(page.locator("#hero-width-value")).toHaveText("540 px");
    await expect(page.locator("#hero-width-slider")).toHaveValue("540");
    await page.locator("#hero-open-notes").click();
    await expect(page.locator("#hero-notes-dialog")).toBeVisible();
    const notesActiveId = await page.evaluate(
      () => document.activeElement?.id ?? "",
    );
    expect(notesActiveId).toBe("hero-notes-textarea");
    await page.keyboard.press("Escape");
    await expect(page.locator("#hero-notes-dialog")).toBeHidden();
    await expect(page.locator("#hero-open-notes")).toBeFocused();

    // Station 1: T-AT-STATUS roving tabs + native <input type="range"> + step button
    await page.locator("#vo-tab-overview").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#vo-tab-queue")).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.locator("#vo-status-channel")).toContainText(
      'Selected "Queue" view. Focus confirmed on "Queue" tab.',
    );

    await page.locator("#vo-adjust-slider").focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator("#vo-adjust-value")).toHaveText("275 ms");
    await page.locator("#vo-adjust-dec").click();
    await expect(page.locator("#vo-adjust-value")).toHaveText("250 ms");

    // Station 2: T-CLOSE-REQ fallback recovery + honest CloseWatcher behavior (NO Escape masking)
    const hasNativeCloseWatcher = await page.evaluate(
      () =>
        typeof (window as unknown as Record<string, unknown>).CloseWatcher ===
        "function",
    );

    await page.locator("#close-hide-trigger").check();
    await page.locator("#open-native-dialog").click();
    await expect(page.locator("#l2-native-dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#l2-native-dialog")).toBeHidden();
    await expect(page.locator("#close-fallback-target")).toBeFocused();
    await expect(page.locator("#close-req-readout")).toContainText(
      "<button#close-fallback-target>",
    );
    await page.locator("#close-hide-trigger").uncheck();

    // Honest CloseWatcher Sheet check: closes via Escape ONLY when native CloseWatcher exists!
    await page.locator("#open-watcher-sheet").click();
    await expect(page.locator("#l2-watcher-sheet")).toBeVisible();
    await page.keyboard.press("Escape");
    if (hasNativeCloseWatcher) {
      await expect(page.locator("#l2-watcher-sheet")).toBeHidden();
    } else {
      await expect(page.locator("#l2-watcher-sheet")).toBeVisible();
      await expect(page.locator("#l2-watcher-support-note")).toContainText(
        "unsupported",
      );
      await page.locator("#l2-watcher-close-btn").click();
      await expect(page.locator("#l2-watcher-sheet")).toBeHidden();
    }

    // Broken <div> modal negative control
    await page.locator("#open-broken-modal").click();
    await expect(page.locator("#l2-broken-modal")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator("#l2-broken-modal")).toBeHidden();

    // Dialog with <textarea> autofocus + Escape return
    await page.locator("#open-textarea-dialog").click();
    await expect(page.locator("#l2-textarea-dialog")).toBeVisible();
    expect(await page.evaluate(() => document.activeElement?.id ?? "")).toBe(
      "l2-dialog-textarea",
    );
    await page.keyboard.press("Escape");
    await expect(page.locator("#l2-textarea-dialog")).toBeHidden();
    await expect(page.locator("#open-textarea-dialog")).toBeFocused();

    // Station 3: T-SPATIAL-NAV overflow pick clears aria-selected on inline tabs
    await page.locator("#sp-more-btn").click();
    await expect(page.locator("#sp-more-popover")).toBeVisible();
    await page
      .locator('#sp-more-popover button[data-sp-pick="docs/INTERACTION-IR.md"]')
      .click();
    await expect(page.locator("#sp-tab-index")).toHaveAttribute(
      "aria-selected",
      "false",
    );
    await expect(page.locator("#spatial-readout")).toContainText(
      "docs/INTERACTION-IR.md",
    );

    // Station 4: T-IME-COMPOSE guard vs idle Escape and / shortcut
    await page.locator("#ime-toggle-banner").click();
    await expect(page.locator("#ime-dismissible-banner")).toBeVisible();
    await page.evaluate(() => {
      const input = document.getElementById("ime-input")!;
      input.dispatchEvent(
        new CompositionEvent("compositionstart", { data: "ni" }),
      );
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Escape",
          keyCode: 229,
          bubbles: true,
          cancelable: true,
        }),
      );
      input.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "/",
          isComposing: true,
          keyCode: 229,
          bubbles: true,
          cancelable: true,
        }),
      );
    });
    await expect(page.locator("#ime-dismissible-banner")).toBeVisible();
    await expect(page.locator("#ime-shortcut-feedback")).toContainText(
      'Blocked "/" during IME composition',
    );
    await page.evaluate(() => {
      const input = document.getElementById("ime-input")!;
      input.dispatchEvent(
        new CompositionEvent("compositionend", { data: "日" }),
      );
    });
    await page.locator("#ime-input").focus();
    await page.keyboard.press("/");
    await expect(page.locator("#ime-shortcut-feedback")).toContainText(
      'Shortcut fired: "/" (outside composition)',
    );
    await page.keyboard.press("Escape");
    await expect(page.locator("#ime-dismissible-banner")).toBeHidden();

    // Station 5: T-SWITCH-SCAN matched controls + move-the-neighbour & aria-disabled boundary retention
    const semText = await page.locator("#switch-stats-pill").textContent();
    expect(semText).toContain("groups=3");
    expect(semText).toContain("stops=10"); // all 4 reorder buttons stay focusable via aria-disabled!
    await page.locator("#switch-mode-flat").click();
    const flatText = await page.locator("#switch-stats-pill").textContent();
    expect(flatText).toContain("groups=0");
    expect(flatText).toContain("stops=10");
    await page.locator("#switch-mode-semantic").click();
    const moveStep2Up = page.locator(
      '#sw-reorder-list button[aria-label="Move Step 2 up"]',
    );
    await moveStep2Up.focus();
    await page.keyboard.press("Enter");
    // Focus stays right on "Move Step 2 up" (now aria-disabled="true") and re-activating announces boundary no-op
    await expect(moveStep2Up).toHaveAttribute("aria-disabled", "true");
    const boundaryActiveLabel = await page.evaluate(
      () => document.activeElement?.getAttribute("aria-label") ?? "",
    );
    expect(boundaryActiveLabel).toBe("Move Step 2 up");
    await page.keyboard.press("Enter");
    await expect(page.locator("#switch-status-channel")).toContainText(
      "Step 2 is already first.",
    );

    // Provenance isolation, structured provenance fields, N/A verdict, and Apple Vision Pro profile
    await page.locator("#profile-select").selectOption("macOS VoiceOver");
    await page.locator("#device-meta").fill("MacBook Pro");
    await page.locator("#prov-os-version").fill("macOS 15.4");
    await page.locator("#prov-browser-name").fill("Safari");
    await page.locator("#prov-browser-version").fill("18.4");
    await page.locator("#prov-at-name").fill("VoiceOver");
    await page.locator("#prov-at-version").fill("built-in");
    await page.locator("#prov-build-sha").fill("abc1234");
    await page
      .locator('button[aria-label="Set T-AT-STATUS verdict to Pass"]')
      .click();
    await page
      .locator('button[aria-label="Set T-SPATIAL-NAV verdict to N/A"]')
      .click();
    await expect(
      page.locator('[data-verdict-badge="T-SPATIAL-NAV"]'),
    ).toHaveText("N/A");

    await page.locator("#profile-select").selectOption("Apple Vision Pro");
    await expect(page.locator('[data-verdict-badge="T-AT-STATUS"]')).toHaveText(
      "Unrun",
    );
    await expect(page.locator("#prov-os-version")).toHaveValue("");

    await page.locator("#profile-select").selectOption("Xbox Edge");
    await page.locator("#device-meta").fill("Xbox Series X");
    await page.locator("#prov-browser-name").fill("Edge");
    await page.locator("#prov-browser-version").fill("134");
    await page
      .locator('button[aria-label="Set T-SPATIAL-NAV verdict to Pass"]')
      .click();
    await page
      .locator('button[aria-label="Set T-AT-STATUS verdict to N/A"]')
      .click();

    const xboxMarkdown = await page.locator("#evidence-markdown").inputValue();
    expect(xboxMarkdown).toContain("### Xbox Edge — ");
    expect(xboxMarkdown).toContain("Browser=`Edge 134`");
    expect(xboxMarkdown).toContain("| `T-AT-STATUS` | **N/A** |");
    expect(xboxMarkdown).toContain("| `T-SPATIAL-NAV` | **Pass** |");

    // Switching back to macOS VoiceOver preserves structured provenance & verdicts independently
    await page.locator("#profile-select").selectOption("macOS VoiceOver");
    await expect(page.locator("#prov-os-version")).toHaveValue("macOS 15.4");
    await expect(page.locator("#prov-build-sha")).toHaveValue("abc1234");
    await expect(page.locator('[data-verdict-badge="T-AT-STATUS"]')).toHaveText(
      "Pass",
    );
    await expect(
      page.locator('[data-verdict-badge="T-SPATIAL-NAV"]'),
    ).toHaveText("N/A");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
