import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const harnessUrl = `file://${path.resolve(__dirname, "fixtures/harness.html")}`;
const auditorIife = fs.readFileSync(
  path.resolve(rootDir, "packages/interaction/dist/auditor.iife.js"),
  "utf8",
);
const shimsModule = fs.readFileSync(
  path.resolve(rootDir, "packages/interaction/dist/shims.js"),
  "utf8",
);
const chunksDir = path.resolve(rootDir, "packages/interaction/dist/chunks");

async function loadAuditor(page: Page) {
  await page.goto(harnessUrl);
  await page.addScriptTag({ content: auditorIife });
}

async function runAudit(page: Page, observed: Record<string, unknown> = {}) {
  return page.evaluate((obs) => {
    const api = (
      window as unknown as {
        __axmAuditor: {
          auditSnapshot(
            el: Element,
            observed?: Record<string, unknown>,
          ): {
            results: Array<{ id: string; status: string; detail: string }>;
          };
        };
      }
    ).__axmAuditor;
    const root = document.getElementById("fixture-root")!;
    const before = root.innerHTML;
    const out = api.auditSnapshot(root, obs);
    const after = root.innerHTML;
    const byId: Record<string, { status: string; detail: string }> = {};
    for (const r of out.results) {
      byId[r.id] = { status: r.status, detail: r.detail };
    }
    return { domIntact: before === after, byId };
  }, observed);
}

test.describe("Layer 1a Static Auditor (I1–I10)", () => {
  test("conforming markup passes structural invariants, reports honest not-probed, and never mutates DOM", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <nav aria-label="Actions" class="row">
          <a href="#dest-good">Jump to section</a>
          <button type="button" aria-pressed="false">Follow</button>
          <button type="button" role="slider" aria-label="Width" aria-valuemin="200" aria-valuemax="600" aria-valuenow="400">Width</button>
        </nav>
        <section id="dest-good" tabindex="-1" aria-labelledby="sec-h">
          <h2 id="sec-h">Section</h2>
        </section>
      `;
    });

    const { domIntact, byId } = await runAudit(page);
    expect(domIntact).toBe(true);
    expect(byId.I1?.status).toBe("pass");
    expect(byId.I2?.status).toBe("pass");
    expect(byId.I3?.status).toBe("not-probed");
    expect(byId.I4?.status).toBe("not-probed");
    expect(byId.I5?.status).toBe("not-probed");
    expect(byId.I6?.status).toBe("not-probed");
    expect(byId.I7?.status).toBe("pass");
    expect(byId.I8?.status).toBe("pass");
    expect(byId.I9?.status).toBe("pass");
    expect(byId.I10?.status).toBe("pass");
  });

  test("catches structural I1/I2/I3/I6/I7/I9 failures without custom test flags", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <div onclick="void 0"><button type="button">Nested child</button></div>
        <button type="button" aria-pressed="true">Unfollow</button>
        <div role="dialog" aria-modal="true" aria-label="Custom modal">
          <button type="button">Close</button>
        </div>
        <div class="pointer-grip"></div>
        <div role="list">
          <div role="listitem" draggable="true">Drag-only item</div>
        </div>
        <div class="inset-tab-wrap">
          <button type="button" class="inset-tab" role="tab" aria-selected="true">src/index.ts</button>
          <a href="#open" class="inset-open" aria-label="Open src/index.ts">↗</a>
        </div>
      `;
    });

    const { domIntact, byId } = await runAudit(page);
    expect(domIntact).toBe(true);
    expect(byId.I1?.status).toBe("fail");
    expect(byId.I2?.status).toBe("fail");
    expect(byId.I3?.status).toBe("fail");
    expect(byId.I6?.status).toBe("fail");
    expect(byId.I7?.status).toBe("fail");
    expect(byId.I9?.status).toBe("fail");
    expect(byId.I9?.detail).toContain("inset border-box overlap");
  });

  test("emits medium-confidence WARN on leaf cursor:pointer and Q2 missing :focus rule", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <div class="row">
          <a href="#dest-bad">Jump bad</a>
          <div class="cursor-cta">Clickable div</div>
        </div>
        <section id="dest-bad" tabindex="-1">Target</section>
      `;
    });

    const { byId } = await runAudit(page);
    expect(byId.I2?.status).toBe("warn");
    expect(byId.I8?.status).toBe("warn");
  });

  test("enforces WCAG 2.5.8 true 24px circle spacing geometry and tight-attachment / spacing-exception rules", async ({
    page,
  }) => {
    await loadAuditor(page);

    // Counterexample 1: two 4x4 buttons at (0,0) and (20,0) -> centers 20px apart (< 24px) -> HARD FAIL
    const cex1 = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <div style="position: relative; width: 200px; height: 100px;">
          <button type="button" style="position:absolute; left:0; top:0; width:4px; height:4px; min-width:0; min-height:0; padding:0; border:0;">A</button>
          <button type="button" style="position:absolute; left:20px; top:0; width:4px; height:4px; min-width:0; min-height:0; padding:0; border:0;">B</button>
        </div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            computeTargetSeparation(el: Element): {
              hardFailures: Array<{ type: string; label: string }>;
              coarseWarnings: Array<{ type: string; label: string }>;
            };
          };
        }
      ).__axmAuditor;
      return api.computeTargetSeparation(root);
    });
    expect(cex1.hardFailures.some((f) => f.type === "wcag-258")).toBe(true);

    // Counterexample 2: 4x4 button at (0,0) + 24x24 button at (13,13) -> nearest corner sqrt(242) ≈ 15.56px >= 12px -> PASS WCAG 2.5.8 + small-target coarse warn!
    const cex2 = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <div style="position: relative; width: 200px; height: 100px;">
          <button type="button" style="position:absolute; left:0; top:0; width:4px; height:4px; min-width:0; min-height:0; padding:0; border:0;">Small</button>
          <button type="button" style="position:absolute; left:13px; top:13px; width:24px; height:24px; min-width:0; min-height:0; padding:0; border:0;">Full</button>
        </div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            computeTargetSeparation(el: Element): {
              hardFailures: Array<{ type: string; label: string }>;
              coarseWarnings: Array<{ type: string; label: string }>;
            };
          };
        }
      ).__axmAuditor;
      return api.computeTargetSeparation(root);
    });
    expect(cex2.hardFailures.filter((f) => f.type === "wcag-258")).toEqual([]);
    expect(
      cex2.coarseWarnings.some(
        (w) => w.type === "small-target" && w.label === "Small",
      ),
    ).toBe(true);

    // Isolated undersized button inside [data-axm-attachment="tight"] -> NOT a WCAG hard fail, emits small-target coarse warn
    const isolatedTight = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <div data-axm-attachment="tight">
          <button type="button" style="width:16px; height:16px; min-width:0; min-height:0; padding:0;">Solo</button>
        </div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            computeTargetSeparation(el: Element): {
              hardFailures: Array<{ type: string }>;
              coarseWarnings: Array<{ type: string; label: string }>;
            };
          };
        }
      ).__axmAuditor;
      return api.computeTargetSeparation(root);
    });
    expect(isolatedTight.hardFailures).toEqual([]);
    expect(
      isolatedTight.coarseWarnings.some((w) => w.type === "small-target"),
    ).toBe(true);
  });

  test("computes standards-aligned AccName 1.1 names without 64-char truncation", async ({
    page,
  }) => {
    await loadAuditor(page);
    const names = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      const longLabel =
        "This is a deliberately long accessible button name exceeding sixty-four characters for verification";
      root.innerHTML = `
        <span id="ref-actual">Actual Name</span>
        <button id="b-prec" aria-label="Fallback" aria-labelledby="ref-actual">Inner</button>
        <button id="b-img"><img alt="Save" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" /></button>
        <button id="b-svg"><svg width="16" height="16"><title>Close panel</title></svg></button>
        <button id="b-hidden">Save<span aria-hidden="true"> internal marker</span></button>
        <input id="i-btn" type="button" value="Apply Changes" />
        <label for="i-multi">First</label>
        <label for="i-multi">Second</label>
        <input id="i-multi" type="text" />
        <select id="s-unlabeled"><option>One</option><option>Two</option></select>
        <button id="b-long">${longLabel}</button>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: { getAccessibleName(el: Element): string };
        }
      ).__axmAuditor;
      return {
        prec: api.getAccessibleName(document.getElementById("b-prec")!),
        img: api.getAccessibleName(document.getElementById("b-img")!),
        svg: api.getAccessibleName(document.getElementById("b-svg")!),
        hidden: api.getAccessibleName(document.getElementById("b-hidden")!),
        inputBtn: api.getAccessibleName(document.getElementById("i-btn")!),
        multiLabel: api.getAccessibleName(document.getElementById("i-multi")!),
        unlabeledSelect: api.getAccessibleName(
          document.getElementById("s-unlabeled")!,
        ),
        long: api.getAccessibleName(document.getElementById("b-long")!),
        expectedLong: longLabel,
      };
    });

    expect(names.prec).toBe("Actual Name");
    expect(names.img).toBe("Save");
    expect(names.svg).toBe("Close panel");
    expect(names.hidden).toBe("Save");
    expect(names.inputBtn).toBe("Apply Changes");
    expect(names.multiLabel).toBe("First Second");
    expect(names.unlabeledSelect).toBe("");
    expect(names.long).toBe(names.expectedLong);
    expect(names.long.length).toBeGreaterThan(64);
  });

  test("guards malformed #hash fragments without throwing and surfaces I8 failures/warnings accurately", async ({
    page,
  }) => {
    await loadAuditor(page);
    const out = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      const extraStyle = document.createElement("style");
      extraStyle.textContent = `
        #dest-outline-none:focus { outline: none; }
        #dest-box-shadow:focus { outline: none; box-shadow: 0 0 0 3px blue; }
      `;
      document.head.appendChild(extraStyle);

      root.innerHTML = `
        <a href="#%">Malformed link</a>
        <a href="#does-not-exist">Missing link</a>
        <a href="#dest-outline-none">Invisible focus link</a>
        <a href="#dest-box-shadow">Visible shadow link</a>
        <section id="dest-outline-none" tabindex="-1">No visible ring</section>
        <section id="dest-box-shadow" tabindex="-1">Visible shadow ring</section>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              results: Array<{ id: string; status: string; detail: string }>;
              hashAudit: {
                malformedFragments: string[];
                missingTargets: string[];
                missingFocusStyle: string[];
              };
            };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(root);
      const i8 = snap.results.find((r) => r.id === "I8");
      return { hashAudit: snap.hashAudit, i8 };
    });

    expect(out.hashAudit.malformedFragments).toEqual(["%"]);
    expect(out.hashAudit.missingTargets).toEqual(["does-not-exist"]);
    expect(out.hashAudit.missingFocusStyle).toEqual(["dest-outline-none"]);
    expect(out.i8?.status).toBe("fail");
  });

  test("applies P1 auditor rules (summary, fieldset disabled, negative tabindex, landmarks, a[role=button], Hide toggle, popover, slider defaults, draggable parity)", async ({
    page,
  }) => {
    await loadAuditor(page);
    const check = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <details open>
          <summary>Toggle details</summary>
          <p>Content</p>
        </details>
        <div role="menu">
          <div role="menuitemcheckbox" tabindex="0" aria-checked="false">Check item</div>
          <div role="menuitemradio" tabindex="0" aria-checked="true">Radio item</div>
        </div>
        <div role="separator" tabindex="0" aria-label="Pane splitter" style="width:12px;height:40px;cursor:ew-resize;"></div>
        <fieldset disabled>
          <legend><button type="button" id="fs-legend-btn">Legend Action</button></legend>
          <button type="button" id="fs-body-btn">Disabled Body Action</button>
        </fieldset>
        <button type="button" id="neg-tab-btn" tabindex="-2">Programmatic only</button>
        <section role="region" tabindex="0" aria-label="Results">
          <button type="button">Open result</button>
        </section>
        <a role="button" tabindex="0">Custom link button</a>
        <button type="button" aria-pressed="true">Hide completed items</button>
        <button type="button" role="slider" aria-label="Volume" aria-valuenow="50">50%</button>
        <div id="bare-pop" popover>Bare popover</div>
        <div id="nonmodal-dlg" role="dialog" aria-modal="false" style="width:100px;height:40px;">Nonmodal</div>
        <div id="alert-dlg" role="alertdialog" aria-modal="true" hidden>Alert</div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              kernel: {
                stops: Array<{
                  id: string | null;
                  tag: string;
                  role: string;
                  disabled: boolean;
                  sequentiallyFocusable: boolean;
                }>;
                overlays: Array<{
                  id: string | null;
                  modal: boolean;
                  closeChannel: string;
                }>;
              };
              results: Array<{ id: string; status: string; detail: string }>;
            };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(root);
      const byId: Record<string, { status: string; detail: string }> = {};
      for (const r of snap.results)
        byId[r.id] = { status: r.status, detail: r.detail };
      return {
        stops: snap.kernel.stops.map((s) => ({
          id: s.id,
          tag: s.tag,
          role: s.role,
          disabled: s.disabled,
          seq: s.sequentiallyFocusable,
        })),
        overlays: snap.kernel.overlays.map((o) => ({
          id: o.id,
          modal: o.modal,
          closeChannel: o.closeChannel,
        })),
        byId,
      };
    });

    expect(check.stops.some((s) => s.tag === "summary")).toBe(true);
    expect(check.stops.some((s) => s.role === "menuitemcheckbox")).toBe(true);
    expect(check.stops.some((s) => s.role === "menuitemradio")).toBe(true);
    expect(check.stops.some((s) => s.role === "separator")).toBe(true);

    const legendBtn = check.stops.find((s) => s.id === "fs-legend-btn");
    const bodyBtn = check.stops.find((s) => s.id === "fs-body-btn");
    const negTabBtn = check.stops.find((s) => s.id === "neg-tab-btn");
    expect(legendBtn?.disabled).toBe(false);
    expect(bodyBtn?.disabled).toBe(true);
    expect(negTabBtn?.seq).toBe(false);

    expect(check.byId.I1?.status).toBe("pass");
    expect(check.byId.I2?.status).toBe("pass");
    expect(check.byId.I7?.status).toBe("pass");

    const barePop = check.overlays.find((o) => o.id === "bare-pop");
    const nonModal = check.overlays.find((o) => o.id === "nonmodal-dlg");
    const alertDlg = check.overlays.find((o) => o.id === "alert-dlg");
    expect(barePop?.closeChannel).toBe("native-popover-auto");
    expect(nonModal?.modal).toBe(false);
    expect(alertDlg?.modal).toBe(true);

    // Also verify [draggable="true"] rejects disabled move buttons and unrelated "Next page" button
    const dragCheck = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <div role="list">
          <div role="listitem" draggable="true">Task A</div>
          <button type="button">Next page</button>
          <button type="button" disabled>Move up</button>
        </div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              results: Array<{ id: string; status: string }>;
            };
          };
        }
      ).__axmAuditor;
      return api.auditSnapshot(root).results.find((r) => r.id === "I7")?.status;
    });
    expect(dragCheck).toBe("fail");
  });
});

test.describe("Baseline-Gap Shims (createReturnPolicy, watchCloseRequest, installAdjust, installReorder)", () => {
  async function loadShimsInline(page: Page) {
    await page.goto(harnessUrl);
    // Bundle shims cleanly into a single self-contained data URL / global for file:// browser testing
    let code = shimsModule;
    const chunkImportRe = /from\s+["']\.\/chunks\/([^"']+)["'];?/g;
    let match: RegExpExecArray | null;
    const chunks: string[] = [];
    while ((match = chunkImportRe.exec(shimsModule)) !== null) {
      const chunkFile = match[1]!;
      const chunkCode = fs.readFileSync(
        path.join(chunksDir, chunkFile),
        "utf8",
      );
      chunks.push(chunkCode.replace(/export\s*\{[^}]*\};?/g, ""));
    }
    code = `${chunks.join("\n")}\n${code.replace(/import\s*\{[^}]*\}\s*from\s*["']\.\/chunks\/[^"']+["'];?/g, "").replace(/export\s*\{([^}]*)\};?/, "window.__axmShims = {$1};")}`;
    await page.addScriptTag({ content: code });
  }

  test("createReturnPolicy falls back when trigger is hidden and watchCloseRequest handles dialog Escape", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(() => {
      const shims = (
        window as unknown as {
          __axmShims: {
            createReturnPolicy: (
              steps: Array<Record<string, unknown>>,
            ) => () => HTMLElement | null;
            watchCloseRequest: (
              el: HTMLElement,
              cb: (reason: string) => void,
              opts?: Record<string, unknown>,
            ) => { dispose(): void };
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <button type="button" id="more" hidden>More</button>
        <button type="button" id="fallback-tab">Active Tab</button>
        <dialog id="dlg"><button type="button" id="inside-btn">Inside</button></dialog>
      `;
      const dlg = document.getElementById("dlg") as HTMLDialogElement;
      const more = document.getElementById("more")!;
      const fallback = document.getElementById("fallback-tab")!;

      const returnFocus = shims.createReturnPolicy([
        { kind: "invokerIfConnected", element: more },
        { kind: "element", element: fallback },
      ]);

      let closeReason = "";
      const watcher = shims.watchCloseRequest(
        dlg,
        (reason) => {
          closeReason = reason;
          dlg.close();
          returnFocus();
        },
        { isOpen: () => dlg.open, listenEscapeFallback: true },
      );

      dlg.show();
      document.getElementById("inside-btn")!.focus();
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
      );
      watcher.dispose();

      return {
        dialogOpen: dlg.open,
        closeReason,
        activeId: document.activeElement?.id ?? "",
      };
    });

    expect(result.dialogOpen).toBe(false);
    expect(result.closeReason).toBe("escape");
    expect(result.activeId).toBe("fallback-tab");
  });

  test("installAdjust steps cleanly via keyboard and installReorder preserves boundary focus", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(() => {
      const shims = (
        window as unknown as {
          __axmShims: {
            installAdjust: (
              el: HTMLElement,
              cfg: Record<string, unknown>,
            ) => { dispose(): void };
            installReorder: (
              el: HTMLElement,
              cfg: Record<string, unknown>,
            ) => { dispose(): void };
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <button type="button" id="slider">Resize</button>
        <div role="list" id="queue">
          <div role="listitem" data-reorder-item data-reorder-id="a" data-reorder-label="Alpha">
            <button type="button" id="up-a" data-reorder-up>Move Up</button>
            <button type="button" id="down-a" data-reorder-down>Move Down</button>
          </div>
          <div role="listitem" data-reorder-item data-reorder-id="b" data-reorder-label="Beta">
            <button type="button" id="up-b" data-reorder-up>Move Up</button>
            <button type="button" id="down-b" data-reorder-down>Move Down</button>
          </div>
        </div>
        <p id="status" role="status" aria-live="polite"></p>
      `;

      let width = 300;
      const slider = document.getElementById("slider")!;
      const adj = shims.installAdjust(slider, {
        min: 200,
        max: 500,
        step: 10,
        coarseStep: 40,
        label: "Width",
        getValue: () => width,
        onChange: (next: number) => {
          width = next;
        },
      });

      slider.focus();
      slider.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          bubbles: true,
          cancelable: true,
        }),
      );
      const afterArrow = width;
      slider.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "ArrowRight",
          shiftKey: true,
          bubbles: true,
          cancelable: true,
        }),
      );
      const afterShift = width;
      slider.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "End",
          bubbles: true,
          cancelable: true,
        }),
      );
      const afterEnd = width;
      adj.dispose();

      let latestOrder: string[] = [];
      const queue = document.getElementById("queue")!;
      const status = document.getElementById("status")!;
      const reo = shims.installReorder(queue, {
        statusEl: status,
        onReorder: (ids: string[]) => {
          latestOrder = [...ids];
        },
      });

      const upB = document.getElementById("up-b") as HTMLButtonElement;
      upB.focus();
      upB.click();
      const focusAfterBoundary = document.activeElement?.id ?? "";
      const statusText = status.textContent ?? "";
      reo.dispose();

      return {
        afterArrow,
        afterShift,
        afterEnd,
        latestOrder,
        focusAfterBoundary,
        statusText,
      };
    });

    expect(result.afterArrow).toBe(310);
    expect(result.afterShift).toBe(350);
    expect(result.afterEnd).toBe(500);
    expect(result.latestOrder).toEqual(["b", "a"]);
    expect(result.focusAfterBoundary).toBe("down-b");
    expect(result.statusText).toContain('Moved "Beta" to position 1 of 2');
  });

  test("createReturnPolicy skips visible disabled button and non-focusable div to land on next valid fallback", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(() => {
      const shims = (
        window as unknown as {
          __axmShims: {
            createReturnPolicy: (
              steps: Array<Record<string, unknown>>,
            ) => () => HTMLElement | null;
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <button type="button" id="disabled-btn" disabled>Disabled Primary</button>
        <div id="plain-div">Not Focusable</div>
        <button type="button" id="valid-fallback">Valid Fallback</button>
      `;
      const returnFocus = shims.createReturnPolicy([
        { kind: "element", id: "disabled-btn" },
        { kind: "element", id: "plain-div" },
        { kind: "element", id: "valid-fallback" },
      ]);
      const landed = returnFocus();
      return {
        returnedId: landed?.id ?? "",
        activeId: document.activeElement?.id ?? "",
      };
    });

    expect(result.returnedId).toBe("valid-fallback");
    expect(result.activeId).toBe("valid-fallback");
  });

  test("installAdjust clamps End/flush-time max, preserves fractional step, and cancels rAF on pointercancel", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(async () => {
      const shims = (
        window as unknown as {
          __axmShims: {
            installAdjust: (
              el: HTMLElement,
              cfg: Record<string, unknown>,
            ) => { refresh(): void; dispose(): void };
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <button type="button" id="adj-end">EndClamp</button>
        <button type="button" id="adj-frac">Frac</button>
        <button type="button" id="adj-raf">RafCancel</button>
      `;

      // 1. End clamping (max=100, endValue=200 -> 100)
      let endVal = 50;
      const endBtn = document.getElementById("adj-end")!;
      const endHandle = shims.installAdjust(endBtn, {
        min: 0,
        max: 100,
        endValue: 200,
        step: 10,
        getValue: () => endVal,
        onChange: (next: number) => {
          endVal = next;
        },
      });
      endBtn.dispatchEvent(
        new KeyboardEvent("keydown", { key: "End", cancelable: true }),
      );
      const endAriaNow = endBtn.getAttribute("aria-valuenow");
      endHandle.dispose();

      // 2. Fractional step precision (0.25)
      let fracVal = 0;
      const fracBtn = document.getElementById("adj-frac")!;
      const fracHandle = shims.installAdjust(fracBtn, {
        min: 0,
        max: 1,
        step: 0.25,
        getValue: () => fracVal,
        onChange: (next: number) => {
          fracVal = next;
        },
      });
      fracBtn.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", cancelable: true }),
      );
      const fracAriaNow = fracBtn.getAttribute("aria-valuenow");
      fracHandle.dispose();

      // 3. rAF coalesce + flush-time dynamic max clamp + pointercancel cancels queued rAF
      let rafVal = 10;
      let dynamicMax = 100;
      let cancelFiredCount = 0;
      const rafBtn = document.getElementById("adj-raf")!;
      const rafHandle = shims.installAdjust(rafBtn, {
        min: 0,
        max: () => dynamicMax,
        step: 1,
        rafCoalesce: true,
        getValue: () => rafVal,
        onChange: (next: number) => {
          rafVal = next;
          cancelFiredCount++;
        },
      });

      // Queue move to 90, shrink max to 35 before rAF flushes
      rafBtn.dispatchEvent(
        new PointerEvent("pointerdown", {
          pointerId: 1,
          button: 0,
          clientX: 0,
        }),
      );
      rafBtn.dispatchEvent(
        new PointerEvent("pointermove", { pointerId: 1, clientX: 80 }),
      );
      dynamicMax = 35;
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const flushedClampedVal = rafVal;
      const flushedAriaNow = rafBtn.getAttribute("aria-valuenow");

      // Queue another move, then dispatch pointercancel BEFORE next rAF -> must NOT commit
      const countBeforeCancel = cancelFiredCount;
      rafBtn.dispatchEvent(
        new PointerEvent("pointermove", { pointerId: 1, clientX: 10 }),
      );
      rafBtn.dispatchEvent(new PointerEvent("pointercancel", { pointerId: 1 }));
      await new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
      const countAfterCancel = cancelFiredCount;
      rafHandle.dispose();

      return {
        endVal,
        endAriaNow,
        fracVal,
        fracAriaNow,
        flushedClampedVal,
        flushedAriaNow,
        countBeforeCancel,
        countAfterCancel,
      };
    });

    expect(result.endVal).toBe(100);
    expect(result.endAriaNow).toBe("100");
    expect(result.fracVal).toBe(0.25);
    expect(result.fracAriaNow).toBe("0.25");
    expect(result.flushedClampedVal).toBe(35);
    expect(result.flushedAriaNow).toBe("35");
    expect(result.countAfterCancel).toBe(result.countBeforeCancel);
  });

  test("installReorder pre-applies touch-action:none and handles fast downward drag a,b,c,d -> b,c,d,a", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(() => {
      const shims = (
        window as unknown as {
          __axmShims: {
            installReorder: (
              el: HTMLElement,
              cfg?: Record<string, unknown>,
            ) => { dispose(): void };
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <div role="list" id="fast-queue" style="display:flex; flex-direction:column; width:240px;">
          <div role="listitem" data-reorder-item data-reorder-id="a" style="height:40px; display:flex; align-items:center;">
            <span id="grip-a" data-reorder-handle>Grip A</span>
          </div>
          <div role="listitem" data-reorder-item data-reorder-id="b" style="height:40px; display:flex; align-items:center;">
            <span data-reorder-handle>Grip B</span>
          </div>
          <div role="listitem" data-reorder-item data-reorder-id="c" style="height:40px; display:flex; align-items:center;">
            <span data-reorder-handle>Grip C</span>
          </div>
          <div role="listitem" data-reorder-item data-reorder-id="d" style="height:40px; display:flex; align-items:center;">
            <span data-reorder-handle>Grip D</span>
          </div>
        </div>
      `;
      const queue = document.getElementById("fast-queue")!;
      const gripA = document.getElementById("grip-a")!;
      const reo = shims.installReorder(queue);
      const touchActionAtSetup = gripA.style.touchAction;

      const listRect = queue.getBoundingClientRect();
      const dRect = queue.children[3]!.getBoundingClientRect();

      // Drag far outside horizontal bounds first -> should NOT reorder
      gripA.dispatchEvent(
        new PointerEvent("pointerdown", {
          pointerId: 7,
          button: 0,
          bubbles: true,
          clientX: listRect.left + 10,
          clientY: listRect.top + 10,
        }),
      );
      queue.dispatchEvent(
        new PointerEvent("pointermove", {
          pointerId: 7,
          bubbles: true,
          clientX: listRect.right + 200,
          clientY: dRect.bottom - 2,
        }),
      );
      const orderAfterOutOfBounds = [...queue.children].map(
        (el) => (el as HTMLElement).dataset.reorderId,
      );

      // Now single fast downward drag inside horizontal bounds below item d + pointerup
      queue.dispatchEvent(
        new PointerEvent("pointermove", {
          pointerId: 7,
          bubbles: true,
          clientX: listRect.left + 20,
          clientY: dRect.bottom - 2,
        }),
      );
      queue.dispatchEvent(
        new PointerEvent("pointerup", {
          pointerId: 7,
          bubbles: true,
          clientX: listRect.left + 20,
          clientY: dRect.bottom - 2,
        }),
      );
      const finalOrder = [...queue.children].map(
        (el) => (el as HTMLElement).dataset.reorderId,
      );
      reo.dispose();

      return { touchActionAtSetup, orderAfterOutOfBounds, finalOrder };
    });

    expect(result.touchActionAtSetup).toBe("none");
    expect(result.orderAfterOutOfBounds).toEqual(["a", "b", "c", "d"]);
    expect(result.finalOrder).toEqual(["b", "c", "d", "a"]);
  });

  test("watchCloseRequest yields Escape when a nested [popover=auto] is open inside a dialog", async ({
    page,
  }) => {
    await loadShimsInline(page);
    const result = await page.evaluate(() => {
      const shims = (
        window as unknown as {
          __axmShims: {
            watchCloseRequest: (
              el: HTMLElement,
              cb: (reason: string) => void,
              opts?: Record<string, unknown>,
            ) => { dispose(): void };
          };
        }
      ).__axmShims;

      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <dialog id="outer-dlg">
          <button type="button" id="inner-pop-trigger" popovertarget="inner-pop">Open Pop</button>
          <div id="inner-pop" popover="auto">Nested Popover</div>
        </dialog>
      `;
      const dlg = document.getElementById("outer-dlg") as HTMLDialogElement;
      const pop = document.getElementById("inner-pop") as HTMLElement & {
        showPopover?: () => void;
        hidePopover?: () => void;
      };
      let dialogClosed = false;
      const watcher = shims.watchCloseRequest(
        dlg,
        () => {
          dialogClosed = true;
          dlg.close();
        },
        { listenEscapeFallback: true, isOpen: () => dlg.open },
      );

      dlg.showModal();
      pop.showPopover?.();
      // Dispatch Escape while nested popover is open -> dialog watcher must yield!
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
      );
      const closedWhilePopoverOpen = dialogClosed;

      // Close popover, then dispatch Escape -> dialog now handles it
      pop.hidePopover?.();
      window.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", cancelable: true }),
      );
      const closedAfterPopoverClosed = dialogClosed;
      watcher.dispose();

      return { closedWhilePopoverOpen, closedAfterPopoverClosed };
    });

    expect(result.closedWhilePopoverOpen).toBe(false);
    expect(result.closedAfterPopoverClosed).toBe(true);
  });
});
