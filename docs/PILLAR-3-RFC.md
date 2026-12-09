# RFC: Axiomatic Pillar 3 — Web-Native Interaction Semantics

**Status:** Draft Specification (Post-Distillation, Strict TS Prototype & Layer 1a/1b Real-Page Audit Verification)  
**Date:** December 7, 2026  
**Companion Specifications & Artifacts:**
- [MODALITY-STUDY.md](./MODALITY-STUDY.md) — Empirical 6-projection study (Desktop, Xbox, Screen Readers/AT, Touch+IME, visionOS, AI Browser Agents)
- [REAL-PAGE-AUDIT.md](./REAL-PAGE-AUDIT.md) — Layer 1a static + Layer 1b `--probe` audits against live Axiomatic previews
- [INTERACTION-IR.md](./INTERACTION-IR.md) — **Formal Appendix:** Tier 2 Pure Intent IR, JSON Schema, Seam Contracts, Ten Invariants (`I1`–`I10`), and Resolved `Q1`–`Q7`
- [packages/interaction/](../packages/interaction/package.json) — `@design-axioms/interaction` (strict ES2024 TS `auditor`, `shims`, CLI [`audit-url.ts`](../bin/audit-url.ts))
- Live Playable Workbench: `https://interaction-semantics.axiomatic-previews.localhost` ([workbench/](./workbench/index.html))

---

## 1. Thesis: Why Axiomatic Needs a Third Pillar

Modern UI engineering routinely confuses **device event handlers** (`keydown`, `pointerdown`, `:hover`, `resize`) with **interaction semantics** — just as pre-Axiomatic CSS confused raw hex triplets with perceived contrast (**Color**) and fixed breakpoints with available container space (**Layout**).

When an operating system or assistive modality implements a web browser — Edge on Xbox (`D-pad` + `A`/`B` + `☰`), Safari on visionOS (eye gaze + pinch), iOS Switch Control / VoiceOver (group scan / `AXPress` / two-finger Z-scrub), Touch + CJK IME, or AI Browser Agents (AXTree / Playwright snapshots) — it **cannot reliably emulate a desktop mouse and physical keyboard**. Instead, each browser compiles the DOM, computed CSS, top layer, and accessibility tree down to a convergent **de-facto Web-Native Interaction Kernel**.

When application code shortcuts that kernel (using clickable `<div>`s, nested interactive elements, hover-only reveals, pointer-only resize handles, drag-only lists, or `keydown === "Escape"` listeners), the breakage is structural across modalities rather than cosmetic.

Axiomatic therefore organizes client architecture into **three independent peer pillars** coupled by explicit, typed contracts:

| Pillar | What the Author States (Pure Intent) | What the Platform / Runtime Owns | Package & Seam Boundary |
| :--- | :--- | :--- | :--- |
| **1. Color** | Polarity, perceptual surface roles, semantic emphasis & state tokens (`Focus` blue vs. `Selection` magenta) | OKLCH gamut mapping, WCAG/APCA contrast solving, `light-dark()`, `forced-colors: active` | `@design-axioms/color` + `ColorSeamContract` |
| **2. Layout** | Flow structure (`Stack`, `Shelf`, `Switcher`), natural/wrapped/isolated atoms, attachment tiers (`tight`/`related`/`distinct`/`section`), optional `More` overflow | Inline-size adaptation, `moveBefore` member retention, Rule 3 focus retention (`panel`), native CSS geometry & `more.css` | `@design-axioms/layout` + `LayoutSeamContract` |
| **3. Interaction** | Domain interaction state (`Selection`, `ToggleState`, `RangeValue`, `Order`, `Presence`), atomic verbs (`Navigate`, `Invoke`, `Toggle`, `Choose`, `Adjust`, `Reorder`, `Edit`), coarse `Region`s & bounded surfaces/scopes | Activation equivalence (`click` / `commandfor`), top-layer `CloseRequest` (`dialog` / `popover="auto"` / `CloseWatcher`), `returnPolicy`, discrete step parity, honest Layer 1a/1b `I1`–`I10` verification | `@design-axioms/interaction` |

---

## 2. Architecture: Independent Peer Packages, HTML-First Authoring

**Design Choice (Locked `Q1`):** Pillar 2 (`@design-axioms/layout`) and Pillar 3 (`@design-axioms/interaction`) are **independent peer packages**, never a runtime dependency hierarchy.

1. **`@design-axioms/layout` stays zero-dependency:** Its own layout-safety guards — pausing `More` reparenting during active pointer/drag/Space-button presses ([more-interaction.ts](../../layout/packages/layout/internal/more-interaction.ts)), Rule 3 focus retention on surface changes, and Rule 5 `continueFromTrigger()` in `panel` mode ([more.ts](../../layout/packages/layout/internal/more.ts)) — remain self-contained inside Pillar 2 so layout primitives run bare without pulling in an interaction runtime.
2. **HTML-first + zero-config inverse auditor + four narrow shims (no authoring DSL):** Pillar 3 **does not introduce** a mandatory `<axiomatic-interaction>` wrapper, `data-axm-*` interaction DSL, or runtime Tier 2 AST requirement. Authors write standard Baseline 2026 HTML (`<a href>`, `<button>`, `<dialog>`, `popover="auto"`, `aria-pressed`, native landmarks), audit any rendered page directly via `auditSnapshot(root, observed?)`, and import small TS shims only for explicit Baseline gaps:
   - `createReturnPolicy(steps)` — ordered fallback focus recovery when an overlay outlives its trigger (`I6`).
   - `watchCloseRequest(element, onClose)` — unified `dialog` `cancel` + `popover` `toggle` + optional `CloseWatcher` + composition-guarded `Escape` (`I3`, `I7`).
   - `installAdjust(element, config)` — `role="slider"` + pointer capture + `touch-action: none` + `Arrow`/`Shift`/`Home`/`End` parity (`Q4`, `I7`).
   - `installReorder(listEl, config)` — discrete `Move Up` / `Move Down` `<button>`s + optional pointer drag + `ParentNode.moveBefore()` + boundary focus handoff + polite `StatusChannel` (`Q4`, `I6`, `I7`).
3. **Decoupled Tier 2 IR Reference:** `validateTier2IR(ir)` remains a standalone optional export for serialized spec/compiler checks ([INTERACTION-IR.md](./INTERACTION-IR.md)); `auditSnapshot()` inspects the live DOM directly with zero IR prerequisite and zero custom test attributes.

---

## 3. Epistemic Verification Architecture: Layer 1a, Layer 1b, and Layer 2

Verification splits explicitly into three tiers so automated tooling never overclaims what it has observed:

| Layer | Mechanism | What It Proves | Epistemic Guarantee |
| :--- | :--- | :--- | :--- |
| **Layer 1a — Static Snapshot** (`auditSnapshot(root)`, default `audit-url.ts`) | Pure read-only DOM, computed CSS, stylesheet, and bounding-rect inspection | `I1` nesting, `I2` structural roles & double negatives, `I3`/`I6` structural overlay channel & `[inert]` when open, `I7` structural direct-manipulation parity, `I8` `#hash` `:focus` CSS rules, `I9` two-tier target separation & `Region` Switch stats, `I10` DOM immutability | **Zero DOM mutation (`I10`).** Never defaults unprobed behavioral invariants to `PASS` — explicitly reports **`NOT-PROBED`**. Uses two-tier confidence: hard **`FAIL`** on unambiguous structural defects (`onclick`/`tabindex` without interactive role, double-negative `aria-pressed`, open non-native `[role="dialog"]` without `[inert]`, `role="application"`, `[draggable="true"]` without move buttons, pointer-only resize cursors, broken sliders) and **`WARN`** on medium-precision CSS heuristics (leaf `cursor: pointer` on non-interactive `div`/`span`, `:hover`-only reveal of interactive descendants). |
| **Layer 1b — Behavioral Probes** (`audit-url.ts --probe`, or workbench `observed` runtime) | Automated Playwright interaction probes on a live page | `I2` post-click `Q7` label-swap detection, `I3` live `Escape`/close-request dismissal, `I4` overlay focus traversal without mutating external `Selection`, `I5` 360px↔1280px responsive survival, `I6` post-dismissal & boundary focus recovery | Strictly opt-in (`--probe`); upgrades `NOT-PROBED` invariants to observed `PASS`/`WARN`/`FAIL`. |
| **Layer 2 — Real-Device & Live-AT** | Physical hardware & assistive technology testing | Real VoiceOver/NVDA speech cadence, physical Xbox Edge `B` firmware & D-pad ray-casting, iOS/Android CJK IME composition boundaries, visionOS gaze/pinch comfort | Explicitly tracked as `[Unverified / Gap]` until executed on physical targets. |

---

## 4. Ten Falsifiable Interaction Invariants (`I1`–`I10`) & Locked Decisions (`Q1`–`Q7`)

1. **`I1` Single Primary Target:** No nested interactive elements (including `[onclick]` containers); `[tabindex="-1"]` destination landmarks are excluded from nesting violations (**Locked `Q2`**).
2. **`I2` Abstract Activation & Stable `Toggle`:** Actions lower to native `<a href>`/`<button>` activation (`click` / `commandfor`). `Toggle` pairs a **stable AccName** with `aria-pressed`/checkbox (double negatives like `"Unfollow"` + `aria-pressed="true"` are **`FAIL`**). Binary label-swapping buttons without `aria-pressed` (`"Follow"` ↔ `"Unfollow"`) are valid `Invoke` controls emitting an advisory **`WARN`** when observed for AI/AT locator churn (**Locked `Q7`**).
3. **`I3` Modality-Agnostic Dismissal:** `"ephemeral"`/`"modal"` surfaces bind native `CloseRequest` channels (`<dialog>` / `popover="auto"` / `CloseWatcher`), never `Escape`-only `keydown` hacks on custom `<div>` overlays.
4. **`I4` Exploration ≠ Commitment:** Overlays default to `"sequential"` + `"explicit"`, allow `"linear"` + `"explicit"` (menus/listboxes), and forbid `"follow-focus"` inside overlays (**Locked `Q3`**).
5. **`I5` State Survival & Zero-Fit Readout:** Domain `Selection` and `Presence` survive responsive changes; zero-fit overflow keeps a visible current-value readout + open verb intact.
6. **`I6` Containment, `returnPolicy` & Reorder Boundary Focus:** Modals isolate background via `:modal` or `[inert]`; host-managed overlays resolve ordered fallback focus (`createReturnPolicy`) so focus never drops to `document.body`; `Reorder` preserves boundary focus across `Move Up`/`Move Down` disabling.
7. **`I7` Modality-Clean Input & Direct Manipulation Parity:** Guards shortcuts on `e.isComposing`, avoids `role="application"` in document UI, rejects `:hover`-only core verbs (`WARN`), rejects pointer-only resize handles and drag-only `[draggable="true"]` lists (`FAIL`), and pairs continuous pointer capture (`Adjust` and first-class `Reorder` — **Locked `Q4`**) with discrete keyboard/button steps.
8. **`I8` Attention Channel Separation & `#hash` `:focus`:** Keeps `Focus`, `Selection`, `Interest`, and polite `StatusChannel` distinct under light/dark and `forced-colors: active`. Local `<a href="#id">` targets (`[tabindex="-1"]`) declare explicit **`:focus`** styling (not `:focus-visible`-only) so mouse/post-click pointer propagation in Firefox and Chromium never hides focus landing (**Locked `Q2`**).
9. **`I9` Reading Order, Viewport & Two-Tier Target Separation:** Visual order matches DOM/`reading-flow`, focus stays clear of sticky headers/VK, Shadow DOM hosts set `delegatesFocus`, and spatial separation uses **two tiers** (**Locked `Q6`**):
   - **Hard `FAIL`:** **Any** overlapping interactive border boxes (`> 1.5px` on both axes) — **including** inset-pinned `AttachAction` siblings placed inside a host control's reserved padding (e.g., `padding-inline-end: 24px` + `position: absolute; inset-inline-end: 0`), which still create zero-gap nested hit targets for visionOS gaze, Xbox D-pad cone search, and touch — or non-prose WCAG 2.5.8 (`< 24px` without 24px spacing clearance). `AttachAction` must render as an adjacent non-overlapping sibling box (as in Specimen 1's flex `Open ↗`).
   - **Coarse Advisory `WARN`:** visionOS / coarse touch (`< 60pt` center / `< 16pt` gap), plus `data-axm-attachment="tight"` enclosing multiple interactive siblings.
10. **`I10` Native-First & Strictly Non-Invasive Observer:** Baseline primitives run bare; `auditSnapshot()` never mutates DOM, ARIA, `tabindex`, or geometry (`beforeHtml === afterHtml`).

---

## 5. The Pillar 2 ↔ Pillar 3 `More` Overflow Seam (`panel` vs. `parking`)

Dogfooding real `@design-axioms/layout` inside Specimen 1 cleanly separated the two legal overflow architectures:

- **`panel` Mode (`overflowMode: "panel-layout-managed"`):** `installMore({ ..., panel })` reparents overflowing `.file-tab-member` nodes between `#source-row` and `#source-more-panel[popover]`. Pillar 2's Rule 3 retains any focused tab inside the panel across widens, and once focus leaves, closes the panel and runs `continueFromTrigger()` automatically as tabs return inline.
- **`parking` Mode (`overflowMode: "parking-host-presence"`):** `installMore({ ..., parking })` parks overflowing tabs inside inert, `aria-hidden="true"` `#source-parking`, while **More** toggles an application-owned Complete Picker (`#source-picker-popover`). If width widens while open (`More` hides cleanly), the picker **stays open** anchored to persistent `#source-row` (`--source-row`), making `Presence` + `I6` `createReturnPolicy` explicitly host-owned.

Both modes are first-class valid realizations inside `LayoutSeamContract` and are verified live side-by-side in Specimen 1.

---

## 6. Empirical Validation Summary (`MODALITY-STUDY.md` & `REAL-PAGE-AUDIT.md`)

Running the distilled zero-config auditor ([`audit-url.ts`](../bin/audit-url.ts), default Layer 1a + `--probe` Layer 1b) across existing Axiomatic previews caught real cross-modality defects without modifying any page:

- **`https://source-tabs.axiomatic-previews.localhost/` & `/picker.html`:** Layer 1b `--probe` verified live overlay traversal, Escape dismissal, focus recovery, and resize survival (`I3`–`I6 PASS`), while Layer 1a caught **two real structural issues**: (1) a pointer-only resize handle (`<div class="width-grip" style="cursor: ew-resize">` with `tabindex="-1" aria-hidden="true"`, **`I7 FAIL`**), and (2) `.code-source-open` pinned inside the selected tab's `24px` right padding (`24×28px`–`28×28px` inset border-box overlap, **`I9 FAIL`**).
- **`https://phase6.axiomatic-previews.localhost/` (`69` stops, `7` regions, `22` `#hash` links):** Passed `I1`, `I5` (probed), `I7`, `I8` (`0` missing `:focus` rules on `#hash` targets), and `I10`; estimated hierarchical scan-step reduction from semantic regions (`28.5` avg vs `35.0` flat; physical iOS Switch Control grouping remains verified in Layer 2); surfaced `10` visionOS `60pt` advisories (`I9 WARN`); and Layer 1b `--probe` caught a live **`Q7` label-swapping `Invoke`** (`Collapse navigation rail` ↔ `Expand or open navigation` without `aria-pressed`, **`I2 WARN`**).
- **`https://growth.axiomatic-previews.localhost/comparison.html` (`10` stops):** Passed `I1`, `I2`, `I5` (probed), `I7` (`<button role="slider">` recognized as natively focusable), `I8`, and `I10`, while catching an accidental **`I9` overlap** (`12×23px`) between the rightmost `Follow` button and the full-height width-grip slider at `1280×900`.
- **`site/public/index.html` (`file://` unbuilt check):** Surfaced unstyled `18px` link stacking (`I9` WCAG 2.5.8 `FAIL`) when `/assets/site.css` failed to load over `file://` and reported unreadable stylesheet `cssRules` honestly (`I8`).
- **4-Specimen Strict-TS Workbench (`https://interaction-semantics.axiomatic-previews.localhost`):** Dogfoods `@design-axioms/layout` plus **all four** Pillar 3 shims (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`). All broken modes use realistic defective HTML with zero `data-*` cheat flags and are verified end-to-end via Playwright (`0` console errors, `0` page errors, `I10` byte-identical DOM, honest `NOT-PROBED` transitions to `PASS`/`WARN`/`FAIL`).

---

## 7. Open Layer 2 Work Before Final `@design-axioms/interaction` Promotion

Layer 1a/1b browser verification and architectural distillation inside `outputs/interaction-semantics-20261207/` are complete. Promoting `interaction-kit/` to `/Users/wycats/Code/Axiomatic/interaction/` as a peer to `@design-axioms/color` and `@design-axioms/layout` is ready whenever desired, with targeted physical-device **Layer 2** qualification checks explicitly tracked (`[Unverified / Gap]`):
1. Live VoiceOver (macOS/iOS), TalkBack (Android), and NVDA speech announcement cadence for `StatusChannel` after `Choose`, `Reorder`, and `Adjust` (`T-AT-STATUS`).
2. Physical Xbox Edge console hardware `B` (CloseRequest) and D-pad ray-casting over `roving` tabs vs `More`.
3. Physical iOS/Android soft-keyboard + CJK IME composition boundaries (`isComposing`, `VirtualKeyboard`).
4. Hardware visionOS eye-gaze + pinch separation comfort on `I9` coarse-safe targets.
