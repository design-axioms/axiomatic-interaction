# Real-Page Pillar 3 Audit Report (`bin/audit-url.ts`)

**Audited:** December 7, 2026  
**Engine:** Chromium Playwright (`1280×900`) running read-only [`@design-axioms/interaction`](../packages/interaction/auditor.ts) via [`audit-url.ts`](../bin/audit-url.ts) (`packages/interaction/dist/auditor.iife.js`).  
**Epistemic Boundary:**
- **Layer 1a (default `node bin/audit-url.ts <url>`):** Strictly read-only static DOM, computed CSS, stylesheet, and bounding-rect inspection (`I10` DOM immutability guaranteed). Behavioral invariants (`I3` close-request runtime, `I4` explore-without-commit, `I5` resize survival, `I6` focus return/boundary handoff) report **`NOT-PROBED`** rather than overclaiming `PASS`.
- **Layer 1b (opt-in `--probe`):** Automated Playwright behavioral probes (360px↔1280px viewport resize survival, overlay open/Tab/Escape dismissal & focus recovery, and non-destructive `Q7` button click AccName stability).
- **Layer 2 (`[Unverified / Gap]`):** Physical-device & live-AT verification (VoiceOver/NVDA speech, physical Xbox Edge `B` firmware, iOS/Android CJK IME, visionOS eye gaze).

---

## 1. Layer 1a (Static Read-Only) vs. Layer 1b (`--probe`) Matrix

| Target URL | Stops / Regions / Overlays | Switch Scan (`Grouped` vs `Flat` Avg) | Layer 1a Static (`I1`–`I10`) | Layer 1b `--probe` Upgrades / Findings | Key Observation |
| :--- | :---: | :---: | :--- | :--- | :--- |
| `https://source-tabs.axiomatic-previews.localhost/` | `17` / `7` / `1` | `6.5` vs `5.5` | `I1,I2,I8,I10` `PASS`; `I3–I6` `NOT-PROBED`; **`I7 FAIL`**; **`I9 FAIL`** (3 overlaps) | `I3,I4,I5,I6` → **`PASS`** (overlay traversed, dismissed via Escape, focus returned; resize survived) | Caught **both** a real pointer-only resize handle (`<div class="width-grip">` with `cursor: ew-resize` + `tabindex="-1" aria-hidden="true"`, **`I7 FAIL`**) and deliberate inset-padding `AttachAction` overlap (`src/index.ts ↔ Open`, `28×28px`, **`I9 FAIL`**). |
| `https://source-tabs.axiomatic-previews.localhost/picker.html` | `16` / `7` / `3` | `7.0` vs `7.0` | `I1,I2,I8,I10` `PASS`; `I3–I6` `NOT-PROBED`; **`I7 FAIL`**; **`I9 FAIL`** (1 overlap) | `I3,I4,I5,I6` → **`PASS`** (overlay traversed, dismissed cleanly, focus returned; resize survived) | Same pointer-only `.width-grip` (**`I7 FAIL`**) and `.code-source-open` inset-padding overlap (`24×28px`, **`I9 FAIL`**). Cleanly recovers `3` overlays. |
| `https://phase6.axiomatic-previews.localhost/` | `69` / `7` / `2` | **`28.5` vs `35.0`** | `I1,I2,I7,I8,I10` `PASS`; `I3–I6` `NOT-PROBED`; **`I9 WARN`** (10 coarse advisories) | **`I2` → `WARN`** (`Q7` label swap caught live!); `I5` → **`PASS`**; `I3,I4,I6` remain `NOT-PROBED` (no open/triggerable overlay at 1280px) | Probing clicked `Collapse navigation rail`, which swapped AccName to `Expand or open navigation` without `aria-pressed` (**`I2 WARN` `Q7`**). Zero hard overlaps across 69 controls; all `22` `#hash` targets declare explicit `:focus`; hierarchical Switch grouping cuts scan steps (`28.5` vs `35.0`). |
| `https://growth.axiomatic-previews.localhost/comparison.html` | `10` / `1` / `0` | `5.5` vs `5.5` | `I1,I2,I7,I8,I10` `PASS`; `I3–I6` `NOT-PROBED`; **`I9 FAIL`** (2 overlaps) | `I5` → **`PASS`**; `I3,I4,I6` remain `NOT-PROBED` (0 overlays) | `<button id="edge" role="slider">` passes **`I7`** as a natively keyboard-focusable slider, while accidentally overlapping the rightmost `Follow` button by `12×23px` at `1280×900` (**`I9 FAIL`**). |
| `axioms.design` built preview (`http://127.0.0.1:8178/` & `/#session`) | `10–11` / `6–7` / `1` | **`5.0` vs `5.5`** (`5.5` vs `6.0` on `#session`) | `I1,I2,I7,I8,I9,I10` **all `PASS`**; `I3–I6` `NOT-PROBED` | **`I2` → `WARN`** (`Follow investigation ↔ Unfollow investigation`, `Q7`); `I5` → **`PASS`**; `I3,I4,I6` remain `NOT-PROBED` (modal opens on `#open-notes` click without `popovertarget`/`aria-haspopup`) | **Zero hard failures (`0 FAIL`) and zero coarse `I9` warnings** on the real styled build! All `3` `#hash` targets pass `I8`, Switch grouping reduces scan steps, and `--probe` caught the live `Q7` label-swapping `Invoke` on `#follow`. |

---

## 2. Four High-Signal Findings from Distilled Real-Page Auditing

1. **Inset-padding `AttachAction` overlap vs. accidental collision (`I9 FAIL`):**
   - On `source-tabs`, inspecting [`comparison.css`](../source-tabs-more-20261203/site/comparison.css) confirmed `.code-source-open` is intentionally placed inside the selected tab's reserved `padding-inline: 8px 24px` (`position: absolute; inline-size: 24px; inset-inline-end: 0`). Although this avoids `I1` DOM nesting and desktop text collision, the two interactive border boxes still overlap (`24×28px`–`28×28px`) with `0px` separation — ambiguous for visionOS eye gaze, Xbox D-pad cone search, and coarse touch. Pillar 3 treats *all* interactive border-box overlap as a hard `I9 FAIL`, requiring `AttachAction` to render as an adjacent non-overlapping sibling (as in Specimen 1's flex `Open ↗`).
   - By contrast, `growth/comparison.html`'s `Follow ↔ Available width of all examples` (`12×23px`) is an accidental viewport-edge collision with the page's resize slider.
2. **Real pointer-only resize handle caught zero-config on `source-tabs` (`I7 FAIL`):**
   - Once workbench cheat flags were stripped from `auditor.ts`, the purified static heuristic immediately caught `<div class="width-grip" style="cursor: ew-resize">` containing `<button class="width-grip-hit" tabindex="-1" aria-hidden="true">` on both `source-tabs` pages — whereas `growth/comparison.html`'s `<button id="edge" role="slider" aria-valuemin="16" aria-valuemax="100" aria-valuenow="60">` passed `I7` cleanly.
3. **Real `Q7` label-swapping `Invoke` caught live by Layer 1b `--probe` on `phase6` (`I2 WARN`):**
   - Clicking `Collapse navigation rail` on `phase6.axiomatic-previews.localhost` mutated its accessible name to `Expand or open navigation` without `aria-pressed`. That live discovery directly validates our `Q7` classification: valid single-verb `Invoke` emitting an advisory `WARN` for AI/AT locator churn.
4. **Honest `NOT-PROBED` reporting & `I10` observer non-interference:**
   - Default Layer 1a snapshots leave `document.body.innerHTML` 100% byte-identical (`I10 DOM intact: true`) on every audited URL and explicitly report `NOT-PROBED` for behavioral invariants until Layer 1b `--probe` (or a live runtime harness) observes them.
