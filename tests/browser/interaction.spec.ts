import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { audit, collectProbes } from "../../packages/interaction/playwright.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const harnessUrl = `file://${path.resolve(__dirname, "fixtures/harness.html")}`;
const auditorIife = fs.readFileSync(
  path.resolve(rootDir, "packages/interaction/dist/auditor.iife.js"),
  "utf8",
);

async function loadAuditor(page: Page) {
  await page.goto(harnessUrl);
  await page.addScriptTag({ content: auditorIife });
}

interface RawAuditItem {
  id: string;
  category: string;
  scope: string;
  status: string;
  detail: string;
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
            results: RawAuditItem[];
          };
          serializeAuditSnapshot(snap: unknown): Record<string, unknown>;
        };
      }
    ).__axmAuditor;
    const root = document.getElementById("fixture-root")!;
    const before = root.innerHTML;
    const out = api.auditSnapshot(root, obs);
    const after = root.innerHTML;
    const serialized = api.serializeAuditSnapshot(out);
    const byId: Record<string, RawAuditItem> = {};
    for (const r of out.results) {
      byId[r.id] = r;
    }
    return { domIntact: before === after, byId, serialized };
  }, observed);
}

test.describe("Layer 1a Static Auditor", () => {
  test("conforming markup passes static rules, reports honest not-probed on all behavioral rules, and never mutates DOM", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <nav aria-label="Actions" class="row">
          <a href="#dest-good">Jump to section</a>
          <button type="button" aria-pressed="false">Follow</button>
          <label for="w-range">Width</label>
          <input id="w-range" type="range" min="200" max="600" value="400" />
        </nav>
        <section id="dest-good" tabindex="-1" aria-labelledby="sec-h">
          <h2 id="sec-h">Section</h2>
        </section>
      `;
    });

    const { domIntact, byId } = await runAudit(page);
    expect(domIntact).toBe(true);
    expect(byId["no-nested-interactive"]?.status).toBe("pass");
    expect(byId["no-nested-interactive"]?.category).toBe("normative-spec");
    expect(byId["semantic-controls-and-toggles"]?.status).toBe("pass");
    expect(byId["native-close-request"]?.status).toBe("not-probed");
    expect(byId["native-close-request"]?.scope).toBe("behavioral");
    expect(byId["explore-without-commit"]?.status).toBe("not-probed");
    expect(byId["state-survives-resize"]?.status).toBe("not-probed");
    expect(byId["focus-survives-close"]?.status).toBe("not-probed");
    expect(byId["pointer-drag-parity"]?.status).toBe("pass");
    expect(byId["hash-target-visible"]?.status).toBe("pass");
    expect(byId["target-size-minimum"]?.status).toBe("pass");
    expect(byId["read-only-audit"]?.status).toBe("pass");
    expect(byId["read-only-audit"]?.detail).toContain("MutationObserver");
  });

  test("never emits evidence-free PASS on behavioral rules even when a native <dialog open> is present", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <dialog id="native-modal" aria-label="Notes">
          <button type="button">Close</button>
        </dialog>
      `;
      (
        document.getElementById("native-modal") as HTMLDialogElement
      ).showModal();
    });

    const { byId } = await runAudit(page);
    expect(byId["native-close-request"]?.status).toBe("not-probed");
    expect(byId["focus-survives-close"]?.status).toBe("not-probed");
  });

  test("catches structural nesting, toggle, custom modal, drag/pointer-capture, and target-overlap failures", async ({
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
    expect(byId["no-nested-interactive"]?.status).toBe("fail");
    expect(byId["semantic-controls-and-toggles"]?.status).toBe("fail");
    expect(byId["native-close-request"]?.status).toBe("fail");
    expect(byId["focus-survives-close"]?.status).toBe("fail");
    expect(byId["pointer-drag-parity"]?.status).toBe("fail");
    expect(byId["target-size-minimum"]?.status).toBe("fail");
    expect(byId["target-size-minimum"]?.detail).toContain(
      "inset border-box overlap",
    );
  });

  test("flags pointer-capture drag surfaces (touch-action: none / data-drag-handle) lacking discrete button/slider parity", async ({
    page,
  }) => {
    await loadAuditor(page);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <article>
          <div data-drag-handle style="width: 32px; height: 32px; touch-action: none;">::</div>
          <span>Drag-only card</span>
        </article>
      `;
    });
    const { byId } = await runAudit(page);
    expect(byId["pointer-drag-parity"]?.status).toBe("fail");
    expect(byId["pointer-drag-parity"]?.detail).toContain("Pointer-capture");
  });

  test("deduplicates inherited resize cursors and accepts composite scrub rails containing a native <input type='range'>", async ({
    page,
  }) => {
    await loadAuditor(page);

    // 1. A timeline rail with `cursor: ew-resize`, nested decorative ticks, and
    //    a visible native `<input type="range">` parity control must PASS.
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <div id="rail" role="group" aria-label="Timeline" style="cursor: ew-resize; touch-action: none; width: 320px; height: 80px; position: relative;">
          <input id="scrub" type="range" aria-label="Playhead" min="0" max="100" value="25" style="width: 320px; height: 24px;" />
          <div id="scale"><span>0s</span><span>1s</span><span>2s</span></div>
          <div id="lanes"><div></div><div></div></div>
        </div>
      `;
    });
    const passOut = await runAudit(page);
    expect(passOut.byId["pointer-drag-parity"]?.status).toBe("pass");

    // 2. A pointer-only resize container with NO range/slider parity must FAIL
    //    once (at the cursor origin), NOT once per decorative child span.
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <div id="bad-rail" style="cursor: ew-resize; width: 200px; height: 40px;">
          <span>0s</span><span>1s</span><span>2s</span>
        </div>
      `;
    });
    const failOut = await runAudit(page);
    expect(failOut.byId["pointer-drag-parity"]?.status).toBe("fail");
    expect(
      failOut.byId["pointer-drag-parity"]?.detail.split(" | ").length,
    ).toBe(1);

    // 3. A horizontal draggable strip with wrapper divs per item and discrete
    //    Move Left / Move Right buttons passes without repeating per wrapper.
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <nav aria-label="Sequence" style="display: flex; gap: 16px;">
          <div>
            <button type="button" draggable="true">Clip 1</button>
            <button type="button" aria-label="Move Clip 1 right">→</button>
          </div>
          <div>
            <button type="button" draggable="true">Clip 2</button>
            <button type="button" aria-label="Move Clip 2 left">←</button>
          </div>
        </nav>
      `;
    });
    const reorderOut = await runAudit(page);
    expect(reorderOut.byId["pointer-drag-parity"]?.status).toBe("pass");

    // 4. Non-keyboard-reachable range input (`tabindex="-1"`) must NOT satisfy
    //    resize parity, and a `<section style="cursor: ew-resize">` origin must
    //    still be flagged (not suppressed by unscanned-ancestor deduplication).
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <section style="cursor: ew-resize; width: 200px; height: 40px;">
          <input type="range" aria-label="Unreachable scrub" tabindex="-1" min="0" max="100" value="50" />
          <div>Drag to resize</div>
        </section>
      `;
    });
    const unreachableRangeOut = await runAudit(page);
    expect(unreachableRangeOut.byId["pointer-drag-parity"]?.status).toBe(
      "fail",
    );

    // 5. Draggable items inside a scoped audit subtree must NOT borrow an
    //    unrelated "Move" button from an ancestor `<nav>` outside `stageEl`.
    const scopedOut = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <nav aria-label="Outer nav">
          <button type="button">Move elsewhere</button>
          <div id="scoped-stage">
            <button type="button" draggable="true">Isolated clip</button>
          </div>
        </nav>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): { results: RawAuditItem[] };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(document.getElementById("scoped-stage")!);
      return snap.results.find((r) => r.id === "pointer-drag-parity");
    });
    expect(scopedOut?.status).toBe("fail");
  });

  test("treats :focus-visible-only on tabindex=-1 as engine-gap note rather than warn, scans adoptedStyleSheets, and flags missing scroll-margin under sticky headers", async ({
    page,
  }) => {
    await loadAuditor(page);
    const out = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      // Add an adopted stylesheet with a :target rule
      const adopted = new CSSStyleSheet();
      adopted.replaceSync(`#dest-adopted:target { outline: 3px solid green; }`);
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, adopted];

      root.innerHTML = `
        <header style="position: fixed; top: 0; left: 0; right: 0; height: 48px; background: white;">Sticky</header>
        <div class="row" style="margin-top: 64px;">
          <a href="#dest-bad">Focus-visible only</a>
          <a href="#dest-adopted">Adopted target</a>
          <div class="cursor-cta">Clickable div</div>
        </div>
        <section id="dest-bad" tabindex="-1" style="scroll-margin-block-start: 64px;">Visible-only</section>
        <section id="dest-adopted" tabindex="-1">No scroll margin</section>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              results: RawAuditItem[];
              hashAudit: {
                missingArrivalStyle: string[];
                focusVisibleOnlyAdvisories: string[];
                missingScrollMargin: string[];
              };
            };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(root);
      const byId: Record<string, RawAuditItem> = {};
      for (const r of snap.results) byId[r.id] = r;
      return { byId, hashAudit: snap.hashAudit };
    });

    expect(out.byId["semantic-controls-and-toggles"]?.status).toBe("warn");
    expect(out.hashAudit.missingArrivalStyle).toEqual([]);
    expect(out.hashAudit.focusVisibleOnlyAdvisories).toEqual(["dest-bad"]);
    expect(out.hashAudit.missingScrollMargin).toEqual(["dest-adopted"]);
    expect(out.byId["hash-target-visible"]?.status).toBe("warn");
    expect(out.byId["hash-target-visible"]?.detail).toContain("WCAG 2.4.11");
  });

  test("enforces WCAG 2.5.8 true 24px circle geometry and never exempts <li>/<td> links as prose", async ({
    page,
  }) => {
    await loadAuditor(page);

    // 1. Two 4x4 buttons at (0,0) and (20,0) -> HARD FAIL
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

    // 2. <li> and <td> compact links MUST be checked (NOT exempted as prose), whereas inline <p> prose link IS exempt
    const proseCheck = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <ul style="list-style:none; padding:0; margin:0; display:flex; gap:2px;">
          <li><a href="#a" style="display:inline-block; width:12px; height:12px; min-width:0; min-height:0; padding:0;">A</a></li>
          <li><a href="#b" style="display:inline-block; width:12px; height:12px; min-width:0; min-height:0; padding:0;">B</a></li>
        </ul>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            computeTargetSeparation(el: Element): {
              hardFailures: Array<{ type: string }>;
            };
          };
        }
      ).__axmAuditor;
      const listFails = api.computeTargetSeparation(root).hardFailures.length;

      root.innerHTML = `
        <p style="font-size:14px; line-height:1.4;">
          This paragraph has surrounding prose text around
          <a href="#x" style="min-width:0; min-height:0; padding:0;">one</a> and
          <a href="#y" style="min-width:0; min-height:0; padding:0;">two</a> inline links.
        </p>
      `;
      const paraFails = api.computeTargetSeparation(root).hardFailures.length;
      return { listFails, paraFails };
    });
    expect(proseCheck.listFails).toBeGreaterThan(0);
    expect(proseCheck.paraFails).toBe(0);
  });

  test("clips target-separation checks against non-shared scroll/overflow ancestors while still catching overlaps inside the same scrollport", async ({
    page,
  }) => {
    await loadAuditor(page);

    const out = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      // 1. Horizontal scrollport next to an adjacent sidebar pane:
      //    Off-screen and partially clipped items inside the scrollport must NOT
      //    falsely collide with the sidebar input, while an overlapping pair
      //    inside the same scrollport (even off-screen!) MUST still be caught.
      root.innerHTML = `
        <div style="display: grid; grid-template-columns: 220px 200px; gap: 16px; width: 436px;">
          <nav aria-label="Filmstrip" style="display: flex; gap: 12px; overflow: auto; width: 220px; height: 60px;">
            <button type="button" style="flex: 0 0 110px; height: 48px;">Clip 1</button>
            <button type="button" style="flex: 0 0 130px; height: 48px;">Clip 2</button>
            <button type="button" style="flex: 0 0 130px; height: 48px;">Clip 3</button>
            <button type="button" style="flex: 0 0 130px; height: 48px;">Clip 4</button>
          </nav>
          <aside style="overflow: auto; width: 200px; height: 60px;">
            <input type="text" aria-label="Subtitle" style="width: 180px; height: 36px;" />
          </aside>
        </div>
      `;
      const api = (
        window as unknown as {
          __axmAuditor: {
            computeTargetSeparation(el: Element): {
              hardFailures: Array<{
                type: string;
                label: string;
                detail: string;
              }>;
              coarseWarnings: Array<{ type: string; label: string }>;
            };
          };
        }
      ).__axmAuditor;
      const cleanSplit = api.computeTargetSeparation(root);

      // 2. Same split layout, but Clip 4 (off-screen inside the scrollport) has
      //    an inset 20x20 remove button overlapping it -> MUST still report
      //    both overlap and WCAG 2.5.8 failure for that same-scrollport pair,
      //    and MUST NOT report any overlap with Subtitle in the sidebar.
      root.innerHTML = `
        <div style="display: grid; grid-template-columns: 220px 200px; gap: 16px; width: 436px;">
          <nav aria-label="Filmstrip" style="display: flex; gap: 12px; overflow: auto; width: 220px; height: 60px;">
            <button type="button" style="flex: 0 0 110px; height: 48px;">Clip 1</button>
            <button type="button" style="flex: 0 0 130px; height: 48px;">Clip 2</button>
            <div style="position: relative; flex: 0 0 130px; height: 48px;">
              <button type="button" style="width: 130px; height: 48px;">Clip 3</button>
              <button type="button" aria-label="Remove Clip 3" style="position: absolute; top: 4px; right: 4px; width: 20px; height: 20px; min-width: 0; min-height: 0; padding: 0;">×</button>
            </div>
          </nav>
          <aside style="overflow: auto; width: 200px; height: 60px;">
            <input type="text" aria-label="Subtitle" style="width: 180px; height: 36px;" />
          </aside>
        </div>
      `;
      const offscreenInset = api.computeTargetSeparation(root);

      // 3. A position: fixed overlay placed over a regular button escapes an
      //    overflow: hidden ancestor and MUST still report a genuine overlap.
      root.innerHTML = `
        <div style="position: relative; width: 200px; height: 100px;">
          <button type="button" style="position: fixed; left: 20px; top: 20px; width: 100px; height: 40px;">Underlying</button>
          <div style="overflow: hidden; width: 10px; height: 10px;">
            <button type="button" style="position: fixed; left: 30px; top: 25px; width: 100px; height: 40px;">Fixed Overlay</button>
          </div>
        </div>
      `;
      const fixedOverlap = api.computeTargetSeparation(root);

      // 4. Non-clipping wrappers (`display: contents` / `display: inline` with
      //    `overflow: hidden`) generate no clipping box and must NOT suppress
      //    genuine overlaps with outside controls.
      root.innerHTML = `
        <div style="position: relative; width: 200px; height: 100px;">
          <div style="display: contents; overflow: hidden;">
            <button type="button" style="position: absolute; left: 0; top: 0; width: 80px; height: 40px;">Contents Child</button>
          </div>
          <span style="display: inline; overflow: hidden;">
            <button type="button" style="position: absolute; left: 10px; top: 5px; width: 80px; height: 40px;">Inline Child</button>
          </span>
        </div>
      `;
      const nonClippingWrappers = api.computeTargetSeparation(root);

      // 5. Scaled overflow container (`transform: scale(2)`): right-half button
      //    remains visibly inside the 200px transformed box and MUST still
      //    detect a genuine overlap with an external overlay button.
      root.innerHTML = `
        <div style="position: relative; width: 300px; height: 120px;">
          <div style="position: absolute; left: 0; top: 0; width: 100px; height: 40px; overflow: hidden; transform: scale(2); transform-origin: top left;">
            <button type="button" style="position: absolute; left: 60px; top: 5px; width: 35px; height: 30px; min-width: 0; min-height: 0; padding: 0;">Scaled Right</button>
          </div>
          <button type="button" style="position: absolute; left: 130px; top: 15px; width: 60px; height: 40px;">External Overlap</button>
        </div>
      `;
      const scaledOverlap = api.computeTargetSeparation(root);

      // 6. Rotated overflow container (`transform: rotate(90deg)`): its
      //    transformed bounding box (48x108) must not have layout clientWidth/
      //    Height scaled along swapped axes, so a visible button in the
      //    rotated container still catches an overlap with an external control.
      root.innerHTML = `
        <div style="position: relative; width: 300px; height: 240px;">
          <div style="position: absolute; left: 100px; top: 20px; width: 100px; height: 40px; border: 4px solid black; overflow: hidden; transform: rotate(90deg); transform-origin: top left;">
            <button type="button" style="position: absolute; left: 60px; top: 5px; width: 30px; height: 30px; min-width: 0; min-height: 0; padding: 0;">Rotated Child</button>
          </div>
          <button type="button" style="position: absolute; left: 60px; top: 84px; width: 40px; height: 40px;">Rotated External</button>
        </div>
      `;
      const rotatedOverlap = api.computeTargetSeparation(root);

      // 7. Individual CSS transform (`translate: 20px 0`) establishes a
      //    containing block for `position: fixed`, so a fixed button scrolled
      //    outside that `overflow: hidden` host is genuinely clipped and must
      //    NOT falsely collide with an external sibling. Conversely,
      //    `container-type: inline-size` is NOT a containing block for
      //    `position: absolute`, so an absolutely positioned child escapes its
      //    `overflow: hidden` container and MUST report a real overlap.
      root.innerHTML = `
        <div style="position: relative; width: 320px; height: 120px;">
          <div style="position: absolute; left: 0; top: 0; width: 80px; height: 40px; overflow: hidden; translate: 10px 0;">
            <button type="button" style="position: fixed; left: 140px; top: 0; width: 60px; height: 36px;">Clipped Fixed</button>
          </div>
          <button type="button" style="position: absolute; left: 150px; top: 0; width: 60px; height: 36px;">Outside Fixed</button>
        </div>
      `;
      const translateFixedClip = api.computeTargetSeparation(root);

      root.innerHTML = `
        <div style="position: relative; width: 320px; height: 120px;">
          <div style="container-type: inline-size; width: 60px; height: 40px; overflow: hidden;">
            <button type="button" style="position: absolute; left: 120px; top: 10px; width: 60px; height: 36px;">Escaped Abs</button>
          </div>
          <button type="button" style="position: absolute; left: 130px; top: 10px; width: 60px; height: 36px;">Sibling Abs</button>
        </div>
      `;
      const containerTypeAbsEscape = api.computeTargetSeparation(root);

      // 8. A `display: contents` wrapper with `translate: 10px` generates no
      //    transformable box and therefore does NOT establish a containing
      //    block for `position: fixed`; the fixed child escapes an enclosing
      //    unpositioned `overflow: hidden` host and MUST still report overlap.
      root.innerHTML = `
        <div style="position: relative; width: 320px; height: 120px;">
          <div style="overflow: hidden; width: 20px; height: 20px;">
            <div style="display: contents; translate: 10px 0;">
              <button type="button" style="position: fixed; left: 120px; top: 20px; width: 80px; height: 36px;">Fixed Via Contents</button>
            </div>
          </div>
          <button type="button" style="position: fixed; left: 130px; top: 25px; width: 80px; height: 36px;">External Fixed</button>
        </div>
      `;
      const contentsTranslateFixedEscape = api.computeTargetSeparation(root);

      // 9. `overflow-clip-margin: content-box 10px` expands the content box
      //    (not padding box): with 100px width + 20px padding, horizontal clip
      //    ends at 130px (20 + 100 + 10), so a child starting at 136px is
      //    clipped and must NOT falsely collide with an external control.
      root.innerHTML = `
        <div style="position: relative; width: 320px; height: 120px;">
          <div id="ocm-host" style="position: absolute; left: 0; top: 0; box-sizing: content-box; width: 100px; height: 40px; padding: 20px; overflow: clip; overflow-clip-margin: content-box 10px;">
            <button type="button" style="position: absolute; left: 136px; top: 20px; width: 40px; height: 36px;">Clipped ContentBox</button>
          </div>
          <button type="button" style="position: absolute; left: 136px; top: 20px; width: 40px; height: 36px;">External ContentBox</button>
        </div>
      `;
      const ocmSupported = getComputedStyle(
        document.getElementById("ocm-host")!,
      )
        .getPropertyValue("overflow-clip-margin")
        .includes("content-box");
      const contentBoxClipMargin = api.computeTargetSeparation(root);

      return {
        cleanSplit,
        offscreenInset,
        fixedOverlap,
        nonClippingWrappers,
        scaledOverlap,
        rotatedOverlap,
        translateFixedClip,
        containerTypeAbsEscape,
        contentsTranslateFixedEscape,
        ocmSupported,
        contentBoxClipMargin,
      };
    });

    expect(out.cleanSplit.hardFailures).toEqual([]);
    expect(
      out.offscreenInset.hardFailures.some(
        (f) => f.type === "overlap" && f.label.includes("Remove Clip 3"),
      ),
    ).toBe(true);
    expect(
      out.offscreenInset.hardFailures.some((f) => f.label.includes("Subtitle")),
    ).toBe(false);
    expect(
      out.fixedOverlap.hardFailures.some(
        (f) => f.type === "overlap" && f.label.includes("Fixed Overlay"),
      ),
    ).toBe(true);
    expect(
      out.nonClippingWrappers.hardFailures.some(
        (f) =>
          f.type === "overlap" &&
          f.label.includes("Contents Child") &&
          f.label.includes("Inline Child"),
      ),
    ).toBe(true);
    expect(
      out.scaledOverlap.hardFailures.some(
        (f) =>
          f.type === "overlap" &&
          f.label.includes("Scaled Right") &&
          f.label.includes("External Overlap"),
      ),
    ).toBe(true);
    expect(
      out.rotatedOverlap.hardFailures.some(
        (f) =>
          f.type === "overlap" &&
          f.label.includes("Rotated Child") &&
          f.label.includes("Rotated External"),
      ),
    ).toBe(true);
    expect(out.translateFixedClip.hardFailures).toEqual([]);
    expect(
      out.containerTypeAbsEscape.hardFailures.some(
        (f) =>
          f.type === "overlap" &&
          f.label.includes("Escaped Abs") &&
          f.label.includes("Sibling Abs"),
      ),
    ).toBe(true);
    expect(
      out.contentsTranslateFixedEscape.hardFailures.some(
        (f) =>
          f.type === "overlap" &&
          f.label.includes("Fixed Via Contents") &&
          f.label.includes("External Fixed"),
      ),
    ).toBe(true);
    if (out.ocmSupported) {
      expect(out.contentBoxClipMargin.hardFailures).toEqual([]);
    }
  });

  test("computes standards-aligned AccName via dom-accessibility-api without 64-char truncation", async ({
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

  test("distinguishes aria-disabled (still sequentially focusable) from native disabled and detects <dialog popover='auto'>", async ({
    page,
  }) => {
    await loadAuditor(page);
    const check = await page.evaluate(() => {
      const root = document.getElementById("fixture-root")!;
      root.innerHTML = `
        <button type="button" id="aria-dis" aria-disabled="true">Already first</button>
        <button type="button" id="nat-dis" disabled>Natively disabled</button>
        <fieldset disabled>
          <legend><button type="button" id="fs-legend-btn">Legend Action</button></legend>
          <button type="button" id="fs-body-btn">Disabled Body Action</button>
        </fieldset>
        <dialog id="dlg-pop" popover="auto" aria-label="Theme">
          <button type="button">Option</button>
        </dialog>
      `;
      const dlgPop = document.getElementById("dlg-pop") as HTMLElement & {
        showPopover?: () => void;
      };
      dlgPop.showPopover?.();

      const api = (
        window as unknown as {
          __axmAuditor: {
            auditSnapshot(el: Element): {
              surface: {
                stops: Array<{
                  id: string | null;
                  disabled: boolean;
                  nativelyDisabled: boolean;
                  ariaDisabled: boolean;
                  sequentiallyFocusable: boolean;
                }>;
                overlays: Array<{
                  id: string | null;
                  open: boolean;
                  closeChannel: string;
                }>;
              };
            };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(root);
      return {
        stops: snap.surface.stops.map((s) => ({
          id: s.id,
          disabled: s.disabled,
          nativelyDisabled: s.nativelyDisabled,
          ariaDisabled: s.ariaDisabled,
          seq: s.sequentiallyFocusable,
        })),
        overlays: snap.surface.overlays.map((o) => ({
          id: o.id,
          open: o.open,
          closeChannel: o.closeChannel,
        })),
      };
    });

    const ariaDis = check.stops.find((s) => s.id === "aria-dis");
    const natDis = check.stops.find((s) => s.id === "nat-dis");
    const legendBtn = check.stops.find((s) => s.id === "fs-legend-btn");
    const bodyBtn = check.stops.find((s) => s.id === "fs-body-btn");
    expect(ariaDis?.ariaDisabled).toBe(true);
    expect(ariaDis?.nativelyDisabled).toBe(false);
    expect(ariaDis?.seq).toBe(true);
    expect(natDis?.nativelyDisabled).toBe(true);
    expect(natDis?.seq).toBe(false);
    expect(legendBtn?.nativelyDisabled).toBe(false);
    expect(bodyBtn?.nativelyDisabled).toBe(true);

    const dlgPop = check.overlays.find((o) => o.id === "dlg-pop");
    expect(dlgPop?.open).toBe(true);
    expect(dlgPop?.closeChannel).toBe("native-popover-auto");
  });

  test("guards malformed #hash fragments without throwing and surfaces hash-target-visible failures", async ({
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
              results: RawAuditItem[];
              hashAudit: {
                malformedFragments: string[];
                missingTargets: string[];
                missingArrivalStyle: string[];
              };
            };
          };
        }
      ).__axmAuditor;
      const snap = api.auditSnapshot(root);
      const hashRule = snap.results.find((r) => r.id === "hash-target-visible");
      return { hashAudit: snap.hashAudit, hashRule };
    });

    expect(out.hashAudit.malformedFragments).toEqual(["%"]);
    expect(out.hashAudit.missingTargets).toEqual(["does-not-exist"]);
    expect(out.hashAudit.missingArrivalStyle).toEqual(["dest-outline-none"]);
    expect(out.hashRule?.status).toBe("fail");
  });
});

test.describe("Playwright Harness audit(page, opts)", () => {
  test("runs static Layer 1a and probed Layer 1b end-to-end and returns pure JSON with zero DOM handles", async ({
    page,
  }) => {
    await page.goto(harnessUrl);
    await page.evaluate(() => {
      document.getElementById("fixture-root")!.innerHTML = `
        <nav aria-label="Toolbar" class="row">
          <button type="button" id="open-pop" popovertarget="demo-pop">More</button>
          <button type="button" id="follow-btn" aria-pressed="false">Follow</button>
        </nav>
        <dialog id="demo-pop" popover="auto" aria-labelledby="pop-h">
          <h2 id="pop-h">Overflow</h2>
          <button type="button" id="pop-act" autofocus>Export</button>
        </dialog>
      `;
    });

    const staticReport = await audit(page);
    expect(staticReport.layer).toBe("1a-static");
    expect(staticReport.rootSelector).toBe("body");
    expect(staticReport.passed).toBe(true);
    expect(staticReport.domUnchanged).toBe(true);
    // Pure JSON check
    expect(() => JSON.stringify(staticReport)).not.toThrow();
    expect(
      staticReport.results.find((r) => r.id === "native-close-request")?.status,
    ).toBe("not-probed");

    const probedReport = await audit(page, { probe: true });
    expect(probedReport.layer).toBe("1b-probed");
    expect(probedReport.passed).toBe(true);
    expect(probedReport.probes?.resizeChecked).toBe(true);
    expect(probedReport.probes?.overlayProbed).toBe(true);
    expect(
      probedReport.results.find((r) => r.id === "native-close-request")?.status,
    ).toBe("pass");
    expect(
      probedReport.results.find((r) => r.id === "explore-without-commit")
        ?.status,
    ).toBe("pass");
    expect(
      probedReport.results.find((r) => r.id === "state-survives-resize")
        ?.status,
    ).toBe("pass");
    expect(
      probedReport.results.find((r) => r.id === "focus-survives-close")?.status,
    ).toBe("pass");
  });

  test("audit(page, { probe: true, probeClicks: true }) handles ID-less triggers, stacked dialogs, ID-less toggles, and built dist imports", async ({
    page,
  }) => {
    // Exercise the emitted dist/index.js (with esbuild dist/chunks/ splitting).
    // Resolve via runtime URL so `pnpm check` succeeds on a clean checkout before `pnpm build`.
    const distEntryUrl = new URL(
      "../../packages/interaction/dist/index.js",
      import.meta.url,
    ).href;
    const { audit: distAudit } = (await import(
      distEntryUrl
    )) as typeof import("../../packages/interaction/index.js");

    // 1. Form submit button with aria-haspopup="dialog" precedes an ID-less safe popover trigger,
    //    plus an ID-less button that swaps its label on click without aria-pressed.
    await page.setContent(`
      <!doctype html>
      <html>
        <head><style>button { min-width: 44px; min-height: 44px; }</style></head>
        <body>
          <form onsubmit="window.__formSubmitted = true; return false;">
            <button aria-haspopup="dialog">Submit form</button>
          </form>
          <button type="button" popovertarget="idless-pop">Open info</button>
          <div id="idless-pop" popover="auto" role="dialog" aria-label="Info">
            <button type="button">Inside info</button>
          </div>
          <button type="button" onclick="this.textContent = this.textContent === 'Follow' ? 'Unfollow' : 'Follow'">Follow</button>
        </body>
      </html>
    `);

    const report = await distAudit(page, { probe: true, probeClicks: true });
    expect(
      await page.evaluate(() =>
        Boolean(
          (window as unknown as { __formSubmitted?: boolean }).__formSubmitted,
        ),
      ),
    ).toBe(false);
    expect(report.probes?.overlayProbed).toBe(true);
    expect(
      report.results.find(
        (r: { id: string }) => r.id === "native-close-request",
      )?.status,
    ).toBe("pass");
    expect(
      report.results.find(
        (r: { id: string }) => r.id === "semantic-controls-and-toggles",
      )?.status,
    ).toBe("warn");

    // 2. Stacked native <dialog>s: Escape dismisses only the topmost dialog, leaving parent open.
    await page.setContent(`
      <!doctype html>
      <html>
        <head><style>button { min-width: 44px; min-height: 44px; }</style></head>
        <body>
          <dialog id="parent-dlg"><button type="button">Parent action</button></dialog>
          <dialog id="child-dlg"><button type="button" autofocus>Child action</button></dialog>
        </body>
      </html>
    `);
    await page.evaluate(() => {
      (document.getElementById("parent-dlg") as HTMLDialogElement).showModal();
      (document.getElementById("child-dlg") as HTMLDialogElement).showModal();
    });

    const stackedReport = await distAudit(page, { probe: true });
    expect(
      stackedReport.results.find(
        (r: { id: string }) => r.id === "native-close-request",
      )?.status,
    ).toBe("pass");
    expect(
      await page.evaluate(
        () => (document.getElementById("parent-dlg") as HTMLDialogElement).open,
      ),
    ).toBe(true);
    expect(
      await page.evaluate(
        () => (document.getElementById("child-dlg") as HTMLDialogElement).open,
      ),
    ).toBe(false);
  });

  test("audit(page) runs cleanly under strict default-src 'self' CSP without unsafe-eval", async ({
    page,
  }) => {
    await page.route("https://csp-strict.example/", async (route) => {
      await route.fulfill({
        status: 200,
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy":
            "default-src 'self'; style-src 'unsafe-inline'; object-src 'none'",
        },
        body: `
          <!doctype html>
          <html>
            <head><style>button { min-width: 44px; min-height: 44px; }</style></head>
            <body>
              <main>
                <button type="button" aria-pressed="false">Follow</button>
              </main>
            </body>
          </html>
        `,
      });
    });

    await page.goto("https://csp-strict.example/");
    const report = await audit(page);
    expect(report.passed).toBe(true);
    expect(report.domUnchanged).toBe(true);
    expect(report.counts.stops).toBe(1);
    expect(report.findings).toEqual([]);
  });

  test("auditSnapshot emits per-element findings with exact selectors and non-enumerable element handles, while excluding <axm-devtools> and [data-axm-mechanical]", async ({
    page,
  }) => {
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            .tiny-btn { width: 14px; height: 14px; padding: 0; border: 0; }
            .drag-only { width: 40px; height: 40px; cursor: ew-resize; }
          </style>
        </head>
        <body>
          <main>
            <button id="outer-btn" type="button" style="min-width:44px;min-height:44px">
              Outer <a id="nested-link" href="#missing-dest">Nested</a>
            </button>
            <div id="fake-btn" onclick="void 0" style="width:44px;height:44px">Fake click</div>
            <div id="drag-rail" class="drag-only">Resize</div>
            <div style="display:flex;gap:0;margin-top:40px">
              <button id="tiny-a" class="tiny-btn" type="button">A</button>
              <button id="tiny-b" class="tiny-btn" type="button">B</button>
            </div>
          </main>
          <axm-devtools><button type="button" style="width:10px;height:10px">Overlay</button></axm-devtools>
          <div data-axm-mechanical="true"><button type="button" style="width:10px;height:10px">Mech</button></div>
        </body>
      </html>
    `);

    const report = await audit(page);
    expect(report.passed).toBe(false);

    // Per-element attribution across every violated static rule
    expect(
      report.findings.some(
        (f) =>
          f.rule === "no-nested-interactive" && f.selector === "a#nested-link",
      ),
    ).toBe(true);
    expect(
      report.findings.some(
        (f) =>
          f.rule === "semantic-controls-and-toggles" &&
          f.selector === "div#fake-btn",
      ),
    ).toBe(true);
    expect(
      report.findings.some(
        (f) =>
          f.rule === "pointer-drag-parity" && f.selector === "div#drag-rail",
      ),
    ).toBe(true);
    expect(
      report.findings.some(
        (f) =>
          f.rule === "hash-target-visible" &&
          f.subrule === "missing-target" &&
          f.selector === "a#nested-link",
      ),
    ).toBe(true);
    expect(
      report.findings.some(
        (f) =>
          f.rule === "target-size-minimum" &&
          f.subrule === "wcag-258" &&
          f.selector === "button#tiny-a",
      ),
    ).toBe(true);
    expect(
      report.findings.some(
        (f) =>
          f.rule === "target-size-minimum" &&
          f.subrule === "wcag-258" &&
          f.selector === "button#tiny-b",
      ),
    ).toBe(true);

    // Neither <axm-devtools> nor [data-axm-mechanical] controls should pollute stops or findings.
    expect(
      report.stops.some((s) => s.accName === "Overlay" || s.accName === "Mech"),
    ).toBe(false);
    expect(
      report.findings.some(
        (f) => f.label.includes("Overlay") || f.label.includes("Mech"),
      ),
    ).toBe(false);

    // Live in-page snapshot attaches non-enumerable `el` handles pointing at the exact DOM node
    const liveHandles = await page.evaluate(() => {
      const api = (
        window as unknown as {
          __axmLoadedAuditor: {
            auditSnapshot: (root: Element) => {
              findings: Array<{
                rule: string;
                selector: string;
                el?: Element;
              }>;
            };
          };
        }
      ).__axmLoadedAuditor;
      const snap = api.auditSnapshot(document.body);
      const nested = snap.findings.find(
        (f) => f.rule === "no-nested-interactive",
      );
      const drag = snap.findings.find((f) => f.rule === "pointer-drag-parity");
      return {
        nestedElMatches: nested?.el === document.getElementById("nested-link"),
        nestedElEnumerable: nested
          ? Object.prototype.propertyIsEnumerable.call(nested, "el")
          : null,
        dragElMatches: drag?.el === document.getElementById("drag-rail"),
      };
    });
    expect(liveHandles).toEqual({
      nestedElMatches: true,
      nestedElEnumerable: false,
      dragElMatches: true,
    });
  });

  test("describeElement escapes special ID/class tokens, ignores :hover visual tints on visible controls, and emits hover-only-reveal for hidden controls", async ({
    page,
  }) => {
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            .row-actions { display: none; }
            .row:hover .row-actions { display: block; }
            .cta { display: inline-flex; min-width: 44px; min-height: 44px; opacity: 1; }
            .cta:hover { opacity: 0.88; }
          </style>
        </head>
        <body>
          <main>
            <div id=":r0:" onclick="void 0" style="width:44px;height:44px">React ID</div>
            <a id="primary-cta" class="cta" href="#top">Get Started</a>
            <div class="row">
              <span>Row 1</span>
              <div id="row-1" class="row-actions"><button type="button" style="min-width:44px;min-height:44px">Edit 1</button></div>
            </div>
            <div class="row">
              <span>Row 2</span>
              <div id="row-2" class="row-actions"><button type="button" style="min-width:44px;min-height:44px">Edit 2</button></div>
            </div>
          </main>
        </body>
      </html>
    `);

    const report = await audit(page);
    const reactFinding = report.findings.find(
      (f) => f.rule === "semantic-controls-and-toggles",
    );
    expect(reactFinding?.selector).toBe("div#\\:r0\\:");
    expect(
      await page.evaluate(
        (sel) => document.querySelector(sel)?.id ?? null,
        reactFinding!.selector,
      ),
    ).toBe(":r0:");

    const hoverFindings = report.findings.filter(
      (f) =>
        f.rule === "pointer-drag-parity" && f.subrule === "hover-only-reveal",
    );
    expect(hoverFindings.map((f) => f.selector)).toEqual([
      "div#row-1",
      "div#row-2",
    ]);

    // Hovering over the first row before auditing must still detect hover-only-reveal.
    await page.locator(".row").first().hover();
    const hoveredReport = await audit(page);
    const hoveredFindings = hoveredReport.findings.filter(
      (f) =>
        f.rule === "pointer-drag-parity" && f.subrule === "hover-only-reveal",
    );
    expect(hoveredFindings.map((f) => f.selector)).toEqual([
      "div#row-1",
      "div#row-2",
    ]);
  });

  test("honors scroll-padding-block-start on the matching scrollport only", async ({
    page,
  }) => {
    await page.setContent(`
      <!doctype html>
      <html style="scroll-padding-block-start: 64px;">
        <head>
          <style>
            body { margin: 0; }
            header { position: sticky; top: 0; height: 56px; }
            #sec:target, #inner-sec:target { outline: 2px solid currentColor; }
            .pane { height: 240px; overflow-y: auto; }
            .pane-head { position: sticky; top: 0; height: 48px; }
          </style>
        </head>
        <body>
          <header><a href="#sec">Jump to section</a> <a href="#inner-sec">Jump inside pane</a></header>
          <main style="height: 2000px">
            <h2 id="sec" tabindex="-1">Section</h2>
            <div class="pane">
              <header class="pane-head">Pane bar</header>
              <div style="height: 600px">
                <h3 id="inner-sec" tabindex="-1">Inner section</h3>
              </div>
            </div>
          </main>
        </body>
      </html>
    `);
    const report = await audit(page);
    expect(report.hashAudit.missingScrollMargin).toEqual(["inner-sec"]);
    expect(
      report.findings
        .filter(
          (f) =>
            f.rule === "hash-target-visible" &&
            f.subrule === "missing-scroll-margin",
        )
        .map((f) => f.selector),
    ).toEqual(["h3#inner-sec"]);
  });

  test("keeps coarse-input advisories silent by default and enforces 44px on coarse pointer when includeAdvisories is opted in", async ({
    browser,
    page,
  }) => {
    const denseMarkup = (expandOnCoarse: boolean) => `
      <!doctype html>
      <html>
        <head>
          <style>
            .tree { display: flex; flex-direction: column; width: 220px; gap: 0; }
            .row { display: block; width: 220px; height: 24px; min-height: 24px; padding: 0 8px; border: 0; text-align: left; }
            .icon { margin-top: 24px; width: 24px; height: 24px; padding: 0; border: 0; }
            ${expandOnCoarse ? "@media (pointer: coarse) { .row { height: 44px; min-height: 44px; } }" : ""}
          </style>
        </head>
        <body>
          <nav class="tree" aria-label="Services">
            <button type="button" class="row">api-gateway</button>
            <button type="button" class="row">worker-queue</button>
            <button type="button" class="row">postgres</button>
          </nav>
        </body>
      </html>
    `;

    // 1. Default audit stays silent on WCAG-2.5.8-compliant 24px rows and 24x24 icon buttons.
    await page.setContent(denseMarkup(false));
    const fineReport = await audit(page);
    expect(fineReport.hardFailures).toEqual([]);
    expect(fineReport.coarseWarnings).toEqual([]);

    await page.setContent(`
      <!doctype html>
      <html>
        <body>
          <button type="button" style="width:24px;height:24px;padding:0;border:0;">+</button>
        </body>
      </html>
    `);
    const defaultIconReport = await audit(page);
    expect(defaultIconReport.hardFailures).toEqual([]);
    expect(defaultIconReport.coarseWarnings).toEqual([]);

    // Opting in with includeAdvisories: true still surfaces the compact-comfort advisory on a 24x24 icon button.
    const advisoryIconReport = await audit(page, { includeAdvisories: true });
    expect(
      advisoryIconReport.coarseWarnings.some((w) => w.type === "small-target"),
    ).toBe(true);

    // 2. Coarse-pointer touch with includeAdvisories: true warns on unexpanded 24px rows and passes at 44px.
    const coarseContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    try {
      const coarsePage = await coarseContext.newPage();
      await coarsePage.setContent(denseMarkup(false));
      const coarseMatches = await coarsePage.evaluate(
        () => window.matchMedia("(pointer: coarse)").matches,
      );
      if (!coarseMatches) {
        // Engines that do not flip (pointer: coarse) on hasTouch alone: stub matchMedia to verify the coarse branch directly.
        await coarsePage.evaluate(() => {
          const orig = window.matchMedia.bind(window);
          window.matchMedia = ((q: string) =>
            q.includes("pointer: coarse")
              ? ({ matches: true, media: q } as MediaQueryList)
              : orig(q)) as typeof window.matchMedia;
        });
      }
      const unexpanded = await audit(coarsePage, { includeAdvisories: true });
      expect(
        unexpanded.coarseWarnings.some((w) => w.type === "crowded-pair"),
      ).toBe(true);
      expect(
        unexpanded.coarseWarnings.some((w) => w.type === "small-target"),
      ).toBe(true);

      if (coarseMatches) {
        await coarsePage.setContent(denseMarkup(true));
        const expanded = await audit(coarsePage, { includeAdvisories: true });
        expect(expanded.hardFailures).toEqual([]);
        expect(expanded.coarseWarnings).toEqual([]);
      }
    } finally {
      await coarseContext.close();
    }
  });

  test("WCAG 2.5.8 Inline Exception covers inline code tokens inside <pre>/<code> without exempting toolbar buttons", async ({
    page,
  }) => {
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            pre { font: 13px/1.35 ui-monospace, monospace; margin: 16px; }
            .inspectable { cursor: help; }
            .tiny-btn { display: inline-flex; align-items: center; height: 18px; padding: 0 4px; font-size: 11px; }
          </style>
        </head>
        <body>
          <pre><code>export interface <span class="inspectable" tabindex="0" role="button">Message</span> {
  readonly <span class="inspectable" tabindex="0" role="button">text</span>: string;
  readonly <span class="inspectable" tabindex="0" role="button">author</span>: <span class="inspectable" tabindex="0" role="button">Author</span>;
}</code></pre>
        </body>
      </html>
    `);
    const codeReport = await audit(page);
    expect(codeReport.hardFailures).toEqual([]);
    expect(codeReport.coarseWarnings).toEqual([]);

    // Non-inline buttons placed inside a <pre> must still fail WCAG 2.5.8 when undersized and adjacent.
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            pre { font: 13px/1.35 ui-monospace, monospace; margin: 16px; }
            .tiny-btn { display: inline-flex; align-items: center; height: 18px; width: 18px; padding: 0; border: 0; }
          </style>
        </head>
        <body>
          <pre><code>const x = 1; <button class="tiny-btn" type="button">A</button><button class="tiny-btn" type="button">B</button></code></pre>
        </body>
      </html>
    `);
    const buttonReport = await audit(page);
    expect(buttonReport.hardFailures.some((f) => f.type === "wcag-258")).toBe(
      true,
    );
  });

  test("wrapped multi-line inline links do not trigger false-positive overlap or WCAG 2.5.8 collisions against siblings in the line-wrap void", async ({
    page,
  }) => {
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            body { margin: 24px; font: 16px/1.6 system-ui, sans-serif; }
            p { width: 340px; margin: 0; position: relative; }
            .void-btn {
              position: absolute;
              left: 0;
              top: 0;
              width: 20px;
              height: 20px;
              padding: 0;
              border: 0;
            }
          </style>
        </head>
        <body>
          <p>
            <button type="button" class="void-btn" aria-label="Pin">+</button>
            <span style="display:inline-block;width:230px"></span><a id="wrapped" href="#one">WebKit Bug #190870</a>,
            <a id="sibling" href="#two">#277290</a> for keyboard scroll reachability context.
          </p>
          <div id="one" tabindex="-1"></div>
          <div id="two" tabindex="-1"></div>
        </body>
      </html>
    `);

    // Confirm the fixture actually triggers the multi-line union bounding box overlap.
    const geometry = await page.evaluate(() => {
      const wrapped = document.getElementById("wrapped")!;
      const sibling = document.getElementById("sibling")!;
      const wr = wrapped.getBoundingClientRect();
      const sr = sibling.getBoundingClientRect();
      const xOverlap =
        Math.min(wr.right, sr.right) - Math.max(wr.left, sr.left);
      const yOverlap =
        Math.min(wr.bottom, sr.bottom) - Math.max(wr.top, sr.top);
      return {
        wrappedFragments: wrapped.getClientRects().length,
        unionOverlaps: xOverlap > 1.5 && yOverlap > 1.5,
      };
    });
    expect(geometry.wrappedFragments).toBeGreaterThanOrEqual(2);
    expect(geometry.unionOverlaps).toBe(true);

    const cleanReport = await audit(page);
    expect(cleanReport.hardFailures).toEqual([]);

    // Genuine overlap on an actual line fragment must still fail.
    await page.addStyleTag({
      content: "#sibling { position: relative; margin-left: -30px; }",
    });
    const overlapReport = await audit(page);
    expect(overlapReport.hardFailures.some((f) => f.type === "overlap")).toBe(
      true,
    );
  });

  test("collectProbes supports selective multi-viewport scheduling, seenOverlayTriggers deduplication, and reusing an already-loaded auditor", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.setContent(`
      <!doctype html>
      <html>
        <head>
          <style>
            button { min-width: 44px; min-height: 44px; }
            .menu-btn:nth-of-type(2), #mobile-drawer-btn { display: none; }
            @media (max-width: 500px) { .menu-btn:nth-of-type(2), #mobile-drawer-btn { display: inline-block; } }
            #scroller { width: 180px; overflow-x: auto; white-space: nowrap; }
          </style>
        </head>
        <body>
          <button type="button" class="menu-btn" popovertarget="desktop-pop">Desktop Menu</button>
          <button type="button" class="menu-btn" popovertarget="mobile-pop">Mobile Menu</button>
          <button type="button" id="mobile-drawer-btn" aria-controls="mobile-drawer" aria-expanded="false"
            onclick="document.getElementById('mobile-drawer').showModal()">Drawer</button>
          <div id="desktop-pop" popover="auto" role="dialog" aria-label="Desktop">
            <button type="button">Desktop item</button>
          </div>
          <div id="mobile-pop" popover="auto" role="dialog" aria-label="Mobile">
            <button type="button">Mobile item</button>
          </div>
          <dialog id="mobile-drawer" aria-label="Navigation drawer">
            <button type="button" autofocus>Drawer link</button>
          </dialog>
          <div id="scroller">
            <span style="display:inline-block;width:480px">Wide overflowing content</span>
          </div>
        </body>
      </html>
    `);

    // Pre-install __axmLoadedAuditor (mirroring @design-axioms/devtools reusing its bundled auditor)
    // and attach a sentinel property to verify collectProbes does not re-inject auditor.iife.js.
    await page.addScriptTag({ content: auditorIife });
    await page.evaluate(() => {
      const win = window as unknown as {
        __axmAuditor: Record<string, unknown>;
        __axmLoadedAuditor?: Record<string, unknown>;
      };
      win.__axmLoadedAuditor = { ...win.__axmAuditor, __sentinel: "reused" };
    });

    const seen = new Set<string>();
    const desktop = await collectProbes(page, {
      resize: true,
      overlay: true,
      scroll: true,
      seenOverlayTriggers: seen,
    });
    expect(desktop.resizeChecked).toBe(true);
    expect(desktop.overlayProbed).toBe(true);
    expect(desktop.overlayTriggerKey).toBe("button.menu-btn@0");
    expect(desktop.scrollRegionsProbed).toBe(1);
    expect(desktop.observed.stateSurvivalVerified).toBe(true);
    expect(desktop.observed.closeRequestVerified).toBe(true);
    expect(desktop.observed.focusReturnVerified).toBe(true);
    expect(
      await page.evaluate(
        () =>
          (
            window as unknown as {
              __axmLoadedAuditor?: { __sentinel?: string };
            }
          ).__axmLoadedAuditor?.__sentinel,
      ),
    ).toBe("reused");

    seen.add(desktop.overlayTriggerKey!);

    // At 390px, an ID-less .menu-btn sharing the same class becomes visible:
    // DOM-path identity distinguishes it from the seen desktop trigger and probes it.
    await page.setViewportSize({ width: 390, height: 800 });
    const mobileExplicit = await collectProbes(page, {
      resize: false,
      overlay: true,
      scroll: true,
      seenOverlayTriggers: seen,
    });
    expect(mobileExplicit.resizeChecked).toBe(false);
    expect(mobileExplicit.observed.stateSurvivalVerified).toBeUndefined();
    expect(mobileExplicit.overlayProbed).toBe(true);
    expect(mobileExplicit.overlayTriggerKey).toBe("button.menu-btn@1");
    expect(mobileExplicit.observed.closeRequestVerified).toBe(true);

    seen.add(mobileExplicit.overlayTriggerKey!);

    // Once all explicit triggers have been seen, collectProbes falls through to
    // the unseen aria-controls drawer trigger instead of skipping it.
    const mobileDrawer = await collectProbes(page, {
      resize: false,
      overlay: true,
      scroll: false,
      seenOverlayTriggers: seen,
    });
    expect(mobileDrawer.overlayProbed).toBe(true);
    expect(mobileDrawer.overlayTriggerKey).toBe("#mobile-drawer-btn");
    expect(mobileDrawer.observed.closeRequestVerified).toBe(true);

    seen.add(mobileDrawer.overlayTriggerKey!);

    // Once every visible trigger is seen, overlay probing skips cleanly.
    const repeat = await collectProbes(page, {
      resize: false,
      overlay: true,
      scroll: false,
      seenOverlayTriggers: seen,
    });
    expect(repeat.overlayProbed).toBe(false);
    expect(repeat.overlayTriggerKey).toBeUndefined();
    expect(repeat.scrollRegionsProbed).toBe(0);
    expect(repeat.overlayNote).toContain("already probed");
  });
});
