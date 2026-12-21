# Axiomatic Pillar 3: Empirical 6-Projection Modality Study

**Date:** 7 December 2026  
**Integrity Mode:** `benchmark` — Primary W3C, WHATWG, CSSWG, Open UI, Apple Developer / WebKit, Microsoft Learn, Android Developers, and Chrome / W3C WebML CG documentation only; reproducible local browser/DOM probes (Node `v24.21.0` + Playwright `1.64.0`: Chromium `156.0.8078.4` [build `1248`], Firefox `157.0` [build `1555`], WebKit `27.2` [build `2388`]) strictly separated as *de-facto engine behavior* where primary specs are silent; unverified physical/OS-gated behaviors explicitly marked `[Unverified / Gap]`.  
**Scope:** Empirical modality foundation for Axiomatic Pillar 3 (`@design-axioms/interaction`), grounding the auditor rules in [`packages/interaction/auditor.ts`](../packages/interaction/auditor.ts), the HTML/CSS recipes in [`docs/PATTERNS.md`](./PATTERNS.md), and the Layer 2 qualification protocol in [`docs/LAYER-2-PROTOCOL.md`](./LAYER-2-PROTOCOL.md). Reconciles primary W3C/WHATWG/vendor specifications against cross-engine browser probes and earlier Axiomatic layout, color focus-vs-selection, and `axioms.design` specimen studies.

---

## Methodology & Epistemic Discipline

Across all six canonical projections below, evidence is strictly partitioned into three epistemic buckets:

1. **Verified Primary Documentation:** Normative specifications (WHATWG DOM/HTML, W3C WAI-ARIA/AAM/AccName/UI/Pointer/Input/Selection/EditContext/Gamepad, CSSWG drafts, W3C WebML CG) and primary vendor/platform documentation (Microsoft Learn, Xbox Support, Apple Developer / HIG / Safari Release Notes, Android Developers, Chrome for Developers, `web-features@3.49.0`).
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):** Local read-only Playwright + CDP probes executed in Node `v24.21.0` against minimal fixtures and the 7 December 2026 `axioms.design` investigation-card specimen (served read-only in-memory with its companion script and stylesheet, stubbing `@design-axioms/layout`). Used **only** where specs leave heuristics open, where engine status needed empirical confirmation, or to capture live AXTree outputs. Framed strictly as **de-facto engine behavior** (what new engines feel pressed into implementing), *never* as normative specification or speech/hardware qualification.
3. **`[Unverified / Gap]` Register:** Behaviors requiring physical hardware, OS-gated assistive technology audio/speech output, proprietary console/TV browser internals, or unconfirmed platform flags not observable in local headless macOS engines.

### Compatibility Status Legend (as of December 2026)

- **`[Baseline Widely]`** — Interoperable across Chrome/Edge, Firefox, and Safari for 30+ months.
- **`[Baseline Newly]`** — Interoperable across Chrome/Edge, Firefox, and Safari within the last 30 months (dates/versions from `web-features@3.49.0` and vendor release notes).
- **`[Partial / Emerging]`** — Shipped in one or two engines, active standardization, or behind flags/betas.
- **`[Platform Gap]`** — Proposal/explainer stage or missing portable primitive where authors rely on conventions or small operation-specific recipes (see [`docs/PATTERNS.md`](./PATTERNS.md)).

---

## Cross-Engine Baseline & Specimen Probe Reference (Used Across Projections)

Before examining each projection individually, the table below records the **exact feature-detection and behavioral matrix** observed locally across Playwright `1.64.0` engines on 7 December 2026 (`node v24.21.0`). Note carefully that Playwright's `webkit-2388` build reports `Version/27.2` in its User-Agent while enabling several WebKit trunk/preview features announced for Safari 27.3 Beta; primary stable release status is always cited separately in Bucket 1 of each projection.

| Probe / API | Chromium `156.0.8078.4` (build `1248`) | Firefox `157.0` (build `1555`) | WebKit `27.2` (build `2388`) |
| :--- | :--- | :--- | :--- |
| `typeof window.CloseWatcher` | `"function"` | `"function"` | `"function"` *(ToT/27.3 beta preview in Playwright; see §P1 Bucket 1)* |
| `"closedBy" in HTMLDialogElement.prototype` | `true` | `true` | `true` *(ToT/27.3 beta preview in Playwright; see §P1 Bucket 1)* |
| `div.popover = "hint"; div.popover` | `"hint"` | `"hint"` | `"hint"` *(27.3 beta per Safari release notes)* |
| `button.command` & `commandForElement` | `true` | `true` | `true` |
| `"ariaActionsElements" in Element.prototype` | `true` | `false` | `false` |
| `"moveBefore" in Element.prototype` | `true` | `true` | `false` |
| `"interestForElement" in HTMLButtonElement.prototype` | `true` | `false` | `false` |
| `"focusgroup" in HTMLElement.prototype` (IDL) / Arrow nav (`focusgroup="toolbar"`) | `false` (IDL) / **`b1 -> b2` works** | `false` / no arrow move | `false` / no arrow move |
| `"referenceTarget" in ShadowRoot.prototype` | `true` | `false` | `false` |
| `"onbeforematch" in HTMLElement.prototype` / `hidden="until-found"` | `true` (`display: block`, `contentVisibility: hidden`) | `true` (`display: block`, `contentVisibility: hidden`) | `true` (`display: block`, `contentVisibility: hidden`) |
| `"virtualKeyboard" in navigator` *(`[SecureContext]`)* | `true` *(on `http://127.0.0.1`, `isSecureContext: true`; `false` on `about:blank`)* | `false` | `false` |
| `"EditContext" in window` | `true` | `false` | `false` |
| `"modelContext" in navigator` / `in document` (WebMCP) | `false` / `false` *(behind flag)* | `false` / `false` | `false` / `false` |
| `CSS.supports("reading-flow", "flex-visual")` | `true` | `false` | `false` |
| `CSS.supports("interactivity", "inert")` | `true` | `false` | `false` |
| `CSS.supports("appearance", "base-select")` | `true` | `false` | `true` |
| `CSS.supports("anchor-name", "--a")` & `position-anchor` | `true` / `true` | `true` / `true` | `true` / `true` |
| `btn.focus({ focusVisible: true \| false })` | `true` / `false` | `true` / `false` | `true` / `false` |
| Bare overflowing scroll container (`overflow-x: auto`, no focusable child) → plain `Tab` | Reaches scroller (`KeyboardFocusableScrollers`) | `[Unverified / Gap]` *(local Firefox run pending CI; native in Firefox)* | Skips scroller *(WebKit `#190870` / `#277290`)* |
| Mouse click `#follow` → `activeElement` / `:focus-visible` | `follow` / `false` | `follow` / `false` | `""` *(no click focus)* / `false` |

---

## Projection 1: Desktop (Mouse + Keyboard)

### (a) DOM / AAM / CSS Extraction Today

On desktop browsers, the user agent consumes:
- **DOM Activation & Event Pipeline:** DOM event dispatch walks the composed path for the nearest **activation target** (`dom.spec.whatwg.org/#concept-event-dispatch`), running legacy-pre-activation, activation behavior (`<a>` navigation, `<button>` submit/command, `<label>` forwarding, `<summary>` disclosure, `popovertarget`/`commandfor`), and legacy-canceled-activation rollback. Under Pointer Events Level 3, `click`, `auxclick`, and `contextmenu` are `PointerEvent` subclasses (inheriting `MouseEvent`), encoding non-pointer triggers (keyboard `Enter`/`Space`, `element.click()`) with `pointerId: -1`, `pointerType: ""`, and `UIEvent.detail === 0`.
- **HTML Focus & Top Layer:** `#focusable-area` partitions `#sequentially-focusable` stops (`<a>`, `<button>`, form controls, `[tabindex="0"]`) from `#click-focusable` stops (`[tabindex="-1"]`), scoped inside `#focus-navigation-scope` boundaries (`<dialog>.showModal()`, `inert` subtrees). `autofocus` sets initial focus on document load *and* on `<dialog>` / `popover` entry. `HTMLElement.focus({ preventScroll, focusVisible })` controls scroll-into-view and `:focus-visible` ring matching. `CloseWatcher` and `<dialog closedby>` bind platform close requests (`Escape` on desktop).
- **CSS Modality & Viewport Protection:** `:focus-visible` applies UA heuristics distinguishing keyboard traversal from pointer clicks on buttons (while keeping rings visible on text inputs); `:open`, `:popover-open`, `:modal` expose disclosure state; `scroll-margin` / `scroll-padding` keep focus stops outside sticky headers/toolbars (WCAG 2.4.11); `reading-flow` / `reading-order` (Chromium-only) realign visual CSS order with sequential focus order.
- **Composite & Declarative Primitives:** Roving `tabindex` (`0` vs `-1`) + `keydown` arrow handlers (ARIA-APG), `focusgroup` (Chromium 150+ only), `accesskey` / `aria-keyshortcuts`, Shadow DOM `delegatesFocus` + `::part():focus-visible`.

### (b) Latent Semantics Beyond Mouse + Keyboard

Even within desktop mouse + keyboard, separating the two physical inputs exposes latent protocol seams that mouse-only or key-only handlers conflate:
1. **Activation ≠ `mousedown` / `keydown`:** Mouse users click (`mousedown` → `mouseup` → `click`); keyboard users press `Enter` on links/buttons (`keydown` activates) or `Space` on buttons (`keyup` activates, cancelable by moving focus/Esc before release). Only the `click` activation channel (and `command`/`commandfor`) unifies both cleanly.
2. **Focus Visibility ≠ Focus Possession:** Clicking a `<button>` in Chromium/Firefox grants DOM focus without triggering `:focus-visible`, whereas clicking in macOS WebKit does not grant button focus at all; tabbing with a keyboard grants both focus and `:focus-visible`.
3. **Exploration ≠ Commit:** On `<select>`, pressing `Alt+Down` or `Space` opens the list; arrowing previews options while `Enter` commits and `Escape` reverts. On `popover="auto"`, `Escape` / light-dismiss closes without mutating underlying selection state.
4. **Close Request ≠ `Escape` Keydown:** `CloseWatcher` and `<dialog>` `cancel`/`close` events represent an abstract close request that integrates stacked popovers/dialogs in top-layer LIFO order, preventing global `window.addEventListener("keydown")` listeners from closing two nested surfaces on one `Escape` press.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **`:focus-visible` Heuristics:** Selectors Level 4 explicitly leaves the `:focus-visible` matching heuristic to user agents. On mouse click vs. programmatic `.focus()` vs. `:target` fragment jumps, engines diverge sharply (see Bucket 2 Probe 1 below: mouse-clicking `#actions a[href="#session"]` yields `:focus-visible === false` in Chromium `156` and Firefox `157` while WebKit `27.2` yields `true`; and after a prior mouse click, `.focus()` + `Enter` yields `:focus-visible === true` in Chromium and WebKit, whereas Firefox `157` propagates the prior pointer modality and yields `false`).
- **macOS Safari Sequential `Tab` Policy:** By default on macOS without Full Keyboard Access ("Press Tab to highlight each item on a webpage"), WebKit skips `<a href>` and `<button>` during `Tab`, visiting only form fields (`<input>`, `<select>`, `<textarea>`) unless `Option+Tab` is used—meaning desktop `Tab` assumptions break even on desktop Safari.
- **WebKit Keyboard-Focusable Scrollers Holdout (`#190870` / `#277290`):** Firefox and Chromium (`KeyboardFocusableScrollers`, Chrome 130+) automatically insert overflowing scroll containers without focusable descendants into sequential `Tab` order so keyboard users can scroll clipped tables and code blocks (WCAG 2.1.1). WebKit does not yet ship this behavior, skipping bare overflowing containers during plain `Tab`. Notably, adding dynamic `tabindex="0"` *only while overflowing* places the scroller on macOS WebKit's default plain-`Tab` path even without Full Keyboard Access, whereas static `tabindex="0"` creates dead Tab stops on non-overflowing containers.
- **`accesskey` Collisions & Fragmentation:** Different desktop browsers assign conflicting modifiers (`Alt`, `Alt+Shift`, `Control+Option`) and collide with browser/AT shortcuts; `aria-keyshortcuts` exposes metadata only and registers zero listeners.
- **Custom Composite Widgets Without `focusgroup`:** When authors omit roving `tabindex` or `focusgroup` (unsupported in Firefox/Safari), desktop keyboard users must `Tab` through dozens of items; conversely, hand-coded APG arrow scripts break if nested inside forms/inputs or if visual order diverges from DOM order without `reading-flow`.

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| DOM Activation & `moveBefore()` | [WHATWG DOM](https://dom.spec.whatwg.org/#concept-event-dispatch), [`#dom-parentnode-movebefore`](https://dom.spec.whatwg.org/#dom-parentnode-movebefore) | Event dispatch: `[Baseline Widely]`; `moveBefore()`: `[Partial / Emerging]` (Chrome 133+, FF 144+, Safari absent) |
| Focus, `autofocus`, `inert`, `FocusOptions` | [WHATWG HTML Focus](https://html.spec.whatwg.org/multipage/interaction.html#focus), [Safari 18.4 Release Notes](https://developer.apple.com/documentation/safari-release-notes/safari-18_4-release-notes) | `focus({ preventScroll })` & `inert`: `[Baseline Widely]`; `focus({ focusVisible })`: FF 104+, Safari 18.4+, Chrome 145+ (exact `web-features` Baseline date `[Unverified / Gap]`) |
| `<dialog>` & `closedby` | [WHATWG HTML Dialog](https://html.spec.whatwg.org/multipage/interactive-elements.html#the-dialog-element), [`#attr-dialog-closedby`](https://html.spec.whatwg.org/multipage/interactive-elements.html#attr-dialog-closedby), [Safari Release Notes](https://developer.apple.com/documentation/safari-release-notes) | `<dialog>` core: `[Baseline Widely]`; `closedby`: `[Partial / Emerging]` (Chrome 134+, FF 141+, Safari 27.3 Beta) |
| `CloseWatcher` | [WHATWG HTML Close requests](https://html.spec.whatwg.org/multipage/interaction.html#close-requests-and-close-watchers), [WebKit Bug #263305](https://bugs.webkit.org/show_bug.cgi?id=263305), [Safari Release Notes](https://developer.apple.com/documentation/safari-release-notes) | `[Partial / Emerging]` (Chrome 126+, FF 149+, Safari 27.3 Beta) |
| `popover` & `popovertarget` | [WHATWG HTML Popover](https://html.spec.whatwg.org/multipage/popover.html), `web-features@3.49.0` Baseline dataset | Per-key `popover`/`popovertarget`: `2024-04-16` → `[Baseline Widely]` `2026-10-16`; aggregate `popover` corrected to `2025-01-27` (`[Baseline Newly]`, iOS 18.3 fix); `popover="hint"`: `[Partial / Emerging]` (Chrome 151+, FF 153+, Safari 27.3 Beta) |
| `command` / `commandfor` | [WHATWG HTML Invoker Commands](https://html.spec.whatwg.org/multipage/form-elements.html#attr-button-command) | **`[Baseline Newly]`** (`2025-12-12`: Chrome 135 [139 `request-close`], FF 144, Safari 26.2) |
| `:focus-visible`, `:open`, `scroll-margin`, `reading-flow` | [Selectors 4](https://drafts.csswg.org/selectors-4/#the-focus-visible-pseudo), [`#open-state`](https://drafts.csswg.org/selectors-4/#open-state), [CSS Scroll Snap 1](https://drafts.csswg.org/css-scroll-snap-1/), [CSS Display 4](https://drafts.csswg.org/css-display-4/#reading-flow) | `:focus-visible` & `scroll-margin`: `[Baseline Widely]`; `:open`: **`[Baseline Newly]`** (`2026-05-11`); `reading-flow`: `[Partial / Emerging]` (Chrome 137+ only) |
| `focusgroup` & `accesskey` | [Open UI Scoped Focusgroup](https://open-ui.org/components/scoped-focusgroup.explainer/), [WHATWG PR #11723](https://github.com/whatwg/html/pull/11723), [HTML `accesskey`](https://html.spec.whatwg.org/multipage/interaction.html#the-accesskey-attribute) | `focusgroup`: `[Partial / Emerging]` (Chrome/Edge 150+ only); `accesskey`: `[Platform Gap]` in practice |
| Keyboard-Focusable Scrollers | [WCAG 2.1.1 Keyboard](https://www.w3.org/WAI/WCAG22/Understanding/keyboard.html), [W3C ACT Rule `0ssw9k`](https://www.w3.org/WAI/standards-guidelines/act/rules/0ssw9k/), [ChromeStatus `KeyboardFocusableScrollers`](https://chromestatus.com/feature/5231964663578624), [WebKit Bug #190870](https://bugs.webkit.org/show_bug.cgi?id=190870), [WebKit Bug #277290](https://bugs.webkit.org/show_bug.cgi?id=277290) | `[Partial / Emerging]` holdout — native in Firefox & Chromium 130+; unshipped in WebKit (bounded bridge in `@design-axioms/layout`) |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** All entries in §(d) above, plus `PointerEvent` inheritance for `click` ([Pointer Events L3](https://w3c.github.io/pointerevents/)), `UIEvent.detail === 0` ([UI Events](https://w3c.github.io/uievents/)), and `popover` per-key (`2024-04-16` / `2026-10-16`) vs. aggregate (`2025-01-27` via iOS 18.3 light-dismiss fix) reconciliation.
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):**
   - *Probe 1 — `:target` `display: none` → `display: block` + `tabindex="-1"` across 3 trigger paths on the Dec 2026 `axioms.design` specimen (served over `http://127.0.0.1` so URL fragment `:target` navigation activates):*
     ```js
     // Reproducible 3-path probe (run against http://127.0.0.1:<port>/ serving the Dec 2026 axioms.design specimen)
     // Path A (fresh): await page.locator('#actions a[href="#session"]').focus(); await page.keyboard.press('Enter');
     // Path B (post-click): await page.click('#follow'); await page.locator('#actions a[href="#session"]').focus(); await page.keyboard.press('Enter');
     // Path C (mouse click): await page.click('#actions a[href="#session"]');
     await page.evaluate(() => {
       const s = document.getElementById('session');
       return { hash: location.hash, display: getComputedStyle(s).display,
                activeId: document.activeElement?.id,
                focus: s.matches(':focus'), focusVisible: s.matches(':focus-visible') };
     });
     ```
     - **Observed Output:**
       - *Path A — Fresh `locator.focus()` + `Enter` (and `Tab` + `Enter` in Chromium/Firefox):* `#session` transitions to `display: "block"`, `activeId: "session"`, `focus: true`, and **`focusVisible: true` in all 3 engines** (Chromium `156.0.8078.4`, Firefox `157.0`, WebKit `27.2`). Pressing `Tab` next lands on `#open-notes` in Chromium and Firefox, but jumps to `#mode` (`<select>`) in macOS WebKit `27.2` because default macOS WebKit `Tab` skips `<a>` and `<button>` (confirmed via `<button id=b1><input id=i1><button id=b2><select id=s1>` where `Tab` went `b1 -> i1 -> s1`).
       - *Path B — Post-click `locator.focus()` + `Enter` (after `page.click("#follow")`):* Chromium `156` and WebKit `27.2` switch `#session` to `focusVisible: true`, whereas **Firefox `157` propagates the prior pointer modality and yields `focusVisible: false`**.
       - *Path C — Mouse `click()` on `#actions a[href="#session"]`:* **Both Chromium `156` and Firefox `157` yield `focusVisible: false`**, whereas WebKit `27.2` yields `focusVisible: true` *(demonstrating why explicit `:target` / `:focus` arrival styling—rather than `:focus-visible` alone—is load-bearing for mouse clicks in Chromium/Firefox and post-pointer `.focus()` + `Enter` in Firefox; audited by `hash-target-visible`)*.
       - *No-JS (`javaScriptEnabled: false`):* In all 3 engines, `.toolbar` (`hidden`) and `#grip` (`hidden`) remain `display: none`, `#follow` and `#open-notes` remain `disabled`, and clicking `#runs` sets `display: "block"` and `activeId: "runs"` purely via CSS `:target` + HTML `tabindex="-1"`.
   - *Probe 2 — `focus({ focusVisible })` after `.blur()` vs. same-element after mouse click on `#follow`:*
     ```js
     await page.click('#follow');
     const res = await page.evaluate(() => {
       const btn = document.getElementById('follow');
       btn.focus({ focusVisible: true });
       const sameEl = btn.matches(':focus-visible');
       btn.blur(); btn.focus({ focusVisible: true });
       const afterBlurTrue = btn.matches(':focus-visible');
       btn.blur(); btn.focus({ focusVisible: false });
       const afterBlurFalse = btn.matches(':focus-visible');
       return { activeAfterClick: document.activeElement?.id, sameEl, afterBlurTrue, afterBlurFalse };
     });
     ```
     - **Observed Output:** When moving focus from another element or after `btn.blur()`, `btn.focus({ focusVisible: true | false })` toggles `:focus-visible` to `true` / `false` in all 3 engines (`Chromium 156`, `Firefox 157`, `WebKit 27.2`). However, calling `btn.focus({ focusVisible: true })` while `btn` is **already** `document.activeElement` after a mouse click leaves `sameEl === false` in **Chromium `156` and Firefox `157`** (in WebKit `27.2`, clicking a `<button>` leaves `activeElement` on `body`, so calling `btn.focus({ focusVisible: true })` moves focus from `body` and yields `true`).
   - *Probe 3 — `focusgroup="toolbar"` ArrowRight & `hashchange` modal focus recovery on the Dec 2026 `axioms.design` specimen:*
     ```js
     // focusgroup="toolbar" probe
     await page.setContent('<div focusgroup="toolbar"><button id="b1">1</button><button id="b2">2</button></div>');
     await page.focus('#b1'); await page.keyboard.press('ArrowRight');
     // axioms.design specimen modal + hashchange probe
     await page.click('#actions a[href="#session"]'); await page.click('#open-notes');
     await page.evaluate(() => { location.hash = '#runs'; });
     ```
     - **Observed Output:** `<div focusgroup="toolbar">` moved focus `b1 → b2` on `ArrowRight` in Chromium `156` (even though `"focusgroup" in HTMLElement.prototype === false`), and did nothing in Firefox `157` / WebKit `27.2`. On the Dec 2026 specimen, opening `#notes-dialog` focused `#notes` (`autofocus`); `Escape` returned focus to `#open-notes`; setting `location.hash = "#runs"` closed `#notes-dialog` via `hashchange` (`openNotes.checkVisibility() === false`) and returned focus to `a[href="#session"]` in all 3 engines.
   - *Probe 4 — Overflowing scrollport plain-`Tab` reachability, temporary `-1` focus lease, and end-of-document exit (`tests/browser/scroll-regions.spec.ts`):*
     - **Observed Output (Chromium `156` & WebKit `27.2`):**
       - On a bare overflowing container (`overflow-x: auto`, `scrollWidth - clientWidth > 2`, no focusable descendant), plain `Tab` landed on the container in **Chromium `156`** and **skipped straight past it in WebKit `27.2`** (confirming `#190870` / `#277290`).
       - Adding dynamic `tabindex="0"` while overflowing made plain `Tab` land on the scrollport in **both** Chromium `156` and macOS WebKit `27.2` (even under default macOS WebKit settings where plain `Tab` skips `<a>` and `<button>`).
       - When a focused bridged scrollport stopped overflowing on resize, demoting `tabindex="0"` to a temporary `tabindex="-1"` lease preserved `document.activeElement` until `blur` without triggering `scrollable-region-focusable` warnings or `semantic-controls-and-toggles` failures.
       - For a trailing or lone bare scroller at document end in WebKit `27.2`, pressing plain `Tab` dropped `document.hasFocus()` from `true` to `false` while `document.activeElement` remained `document.body`, distinguishing true end-of-document exit from a `preventDefault()` keyboard trap (where `document.hasFocus()` remains `true`).
3. **`[Unverified / Gap]` Register:**
   - Local Firefox `157` execution of Probe 4 (`tests/browser/scroll-regions.spec.ts`) — covered in CI; local probe matrix verified Chromium `156` and WebKit `27.2`.
   - Exact `web-features` Baseline date/key for `HTMLElement.focus({ focusVisible })` (shipped across FF 104, Safari 18.4, Chrome 145, but not present in `web-features@3.49.0`).
   - Whether Safari `27.2` stable (as opposed to Playwright's `webkit-2388` ToT/preview build and Safari `27.3` Beta) ships `CloseWatcher`, `<dialog closedby>`, and `hidden="until-found"` enabled by default; Apple release notes place `CloseWatcher`, `closedby`, and `popover="hint"` in **Safari 27.3 Beta**, so stable remains `[Partial / Emerging]` until 27.3 ships.

---

## Projection 2: Xbox / TV (Spatial Navigation + Gamepad)

### (a) DOM / AAM / CSS Extraction Today

On 10-foot / controller-driven browsers (Microsoft Edge on Xbox, UWP/WinUI XY Focus hosts, Tizen/webOS Smart TV browsers), the platform projects 2D spatial geometry rather than 1D Tab order:
- **Reachability & Bounding-Box Geometry:** Extracted from HTML focusable areas (`<a href>`, `<button>`, `<input>`, `<select>`, `[tabindex]`) combined with rendered layout geometry (`DOM.getBoxModel` / bounding client rects, `visibility`, `inert`, top-layer clipping). Controls whose focusable boxes overlap, collapse to zero area, or live inside `inert` subtrees fail directional ray-casting.
- **Spatial Containers & Scroll:** Scroll containers and the viewport implicitly act as spatial navigation boundaries; `scroll-margin` / `scroll-padding` govern reveal offsets when directional focus scrolls an off-screen box into view. CSS Spatial Navigation Level 1 (`www.w3.org/TR/css-nav-1/`) defines `spatial-navigation-contain`, `spatial-navigation-action`, and `spatial-navigation-function` (while `nav-up`/`nav-right`/`nav-down`/`nav-left` belong to CSS Basic User Interface Level 3/4, `drafts.csswg.org/css-ui-4/#nav-dir`); `css-nav-1` remains unshipped in mainstream desktop browsers.
- **Controller → Web Protocol Mapping (Edge on Xbox / Windows App XY Focus):**
  - **D-pad / Left Analog Stick:** 2D directional focus movement across visible focusable bounding boxes (triggering `focus`/`blur` and matching `:focus-visible`).
  - **`A` Button:** Primary activation → synthesizes DOM `click` (`PointerEvent` activation path) on the focused element.
  - **`B` Button:** Browser/OS Back & Close Request → maps to `CloseWatcher` / `<dialog>` `cancel` / `popover="auto"` dismissal, or browser history Back if no dismissible surface is stacked.
  - **Triggers / Bumpers / Right Stick:** Page scrolling and browser tab/chrome actions.
  - **Menu Button (`☰`, press-and-hold):** Toggles Edge on Xbox between **browser controls (spatial nav / cursor)** and **Gamepad Mode** (forwarding raw controller state to `navigator.getGamepads()` for games/canvas apps).

### (b) Latent Semantics Beyond Mouse + Keyboard

1. **2D Spatial Topology ≠ 1D DOM Order (and ≠ `Tab` Order):** In a horizontal row of tabs with an adjacent `Open` link and `More` button, D-pad `Right` moves across the visible horizontal axis regardless of `tabindex="-1"` roving tricks if elements are focusable, or **skips** `tabindex="-1"` controls entirely if the engine's spatial search requires `IsTabStop` / sequential focusability! Conversely, a 2D card grid requires geometric neighbor accuracy (`target-size-minimum`) rather than `flex-direction: row-reverse` visual scrambling.
2. **One Target = One `A` Action (`no-nested-interactive`):** A controller has no `(x, y)` sub-pixel cursor in spatial-nav mode. Nested interactive elements (e.g., a clickable card containing a `<button>`) create ambiguous overlapping hit rects and make the inner or outer action unreachable.
3. **Close Request (`B`) ≠ `Escape` Key Event (`native-close-request`):** Pressing `B` on Xbox fires a platform close/back signal, not necessarily a raw `KeyboardEvent` with `key === "Escape"` targeted at `document`. Only native `<dialog>`, `popover="auto"`, or `CloseWatcher` hooks intercept `B` cleanly without accidentally navigating the user back out of the whole page.
4. **UI Layer vs. Raw Gamepad Layer:** Calling `navigator.getGamepads()` (`w3c.github.io/gamepad/`) or `WebHID` (`wicg.github.io/webhid/`) operates *below* the UI/AAM/focus layer, turning off browser spatial navigation and stranding assistive-tech and non-gamepad users.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **Virtual Mouse Cursor Fallback:** Because legacy websites rely on `<div onclick>`, `:hover` dropdowns, and tiny overlapping targets, Edge on Xbox provides an explicit virtual pointer / cursor fallback (controlled with the thumbstick) and lets users toggle Gamepad Mode by holding `☰` (`support.xbox.com`).
- **Heuristic Bounding-Box Search:** Without `css-nav-1` shipped, spatial-nav engines guess candidate targets by ray-casting/cone-scoring over element bounding rectangles, frequently jumping across unrelated columns, getting trapped in scrollable containers, or missing `tabindex="-1"` roving-tabindex items that aren't currently `tabindex="0"`.
- **`keydown` Only Listeners:** Pages that listen only to `keydown === "Escape"` or `ArrowLeft`/`ArrowRight` (without `CloseWatcher` or focusable geometry) break when Xbox intercepts `B` or drives spatial focus natively.

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| Windows / Xbox XY Focus & Gamepad Navigation | [Microsoft Learn — Gamepad and remote control interactions](https://learn.microsoft.com/en-us/windows/apps/design/input/gamepad-and-remote-interactions) | Normative Microsoft platform guidance (`[Baseline Widely]` in Xbox/WinUI hosts) |
| Edge on Xbox Gamepad Mode Toggle (`☰`) | [Xbox Support — Using Microsoft Edge on Xbox](https://support.xbox.com/en-US/help/apps/browse/using-microsoft-edge-on-xbox) *(press-and-hold Menu button to exit Gamepad Mode)* | Shipped Xbox OS/Edge shell behavior |
| CSS Spatial Navigation Level 1 & Directional Focus | [W3C `css-nav-1` WD](https://www.w3.org/TR/css-nav-1/) (`spatial-navigation-contain`, `spatial-navigation-action`, `spatial-navigation-function`); [CSS UI 4 `#nav-dir`](https://drafts.csswg.org/css-ui-4/#nav-dir) (`nav-up`, `nav-right`, `nav-down`, `nav-left`) | `css-nav-1`: `[Platform Gap]` (WD / at-risk; unshipped in mainstream desktop engines); `nav-*`: unshipped in mainstream browsers (Smart TVs & Xbox use internal heuristics) |
| Close Requests / `CloseWatcher` | [WHATWG HTML Close Requests](https://html.spec.whatwg.org/multipage/interaction.html#close-requests-and-close-watchers) | `[Partial / Emerging]` (see §P1; `<dialog>`/`popover="auto"` native close requests already `[Baseline Widely]`/`[Baseline Newly]`) |
| `Gamepad` API & `WebHID` (Below Boundary) | [W3C Gamepad API](https://w3c.github.io/gamepad/), [WICG WebHID](https://wicg.github.io/webhid/) | Gamepad: `[Baseline Widely]`; WebHID: `[Partial / Emerging]` (Chromium-only); **must not** replace UI focus/AAM |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** Microsoft Learn XY Focus / Gamepad navigation rules, Xbox Support press-and-hold Menu `☰` toggle for Gamepad Mode, W3C `css-nav-1` draft status (`spatial-navigation-contain` at-risk), WHATWG HTML Close Requests (`CloseWatcher` abstraction for platform back/cancel buttons), and W3C Gamepad / WebHID specs.
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):** None run on Xbox/TV spatial-nav hardware locally; local desktop Playwright probes confirmed that Chromium `156` ships `CloseWatcher`, `focusgroup="toolbar"` arrow traversal, and CSS `reading-flow` (which Xbox Edge inherits from Chromium's engine baseline where enabled).
3. **`[Unverified / Gap]` Register:**
   - Live **Microsoft Edge on Xbox** console firmware spatial-navigation heuristics (exact handling of `tabindex="-1"` roving-tabindex siblings vs. `tabindex="0"` stops, exact `B` button interaction with `CloseWatcher` vs. browser Back history stack on current 2026 Xbox OS builds).
   - Live **Samsung Tizen / LG webOS** Smart TV browser remote-control keycodes (`VK_BACK`, directional focus cone geometry, TV-specific virtual cursor behavior).

---

## Projection 3: Screen Readers & Assistive Tech (VoiceOver / NVDA / JAWS / Switch Control / Voice Control)

### (a) DOM / AAM / CSS Extraction Today

Browsers compile DOM + ARIA + CSS visibility into platform Accessibility APIs specified normatively by **Core-AAM 1.2** (desktop) and **HTML-AAM 1.0**, plus mobile engine mappings:

| Semantic Intent | HTML / ARIA Source | Windows MSAA + IA2 *(Core-AAM 1.2)* | Windows UIA *(Core-AAM 1.2)* | Apple AX API macOS *(Core-AAM 1.2)* | Linux ATK / AT-SPI2 *(Core-AAM 1.2)* | Mobile Engine Mappings *(outside Core-AAM 1.2)* |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Invoke / Activate** | `<button>`, `role="button"`, `commandfor` | `IAccessibleAction` *(simulates DOM `click`)* | `InvokePattern.Invoke()` | `AXPress` *(simulates DOM `click`)* | `AtkAction` *(simulates DOM `click`; action string widget-dependent)* | iOS `UIAccessibility` activate / Android `ACTION_CLICK` |
| **Navigate** | `<a href>`, `role="link"` | `IAccessibleAction` + link role | `InvokePattern` | `AXPress` | `AtkAction` / `AtkHyperlink` | iOS activate / Android `ACTION_CLICK` |
| **Toggle** | `<input type="checkbox">`, `aria-pressed`, `role="switch"` | `IAccessibleAction` + `STATE_SYSTEM_CHECKED` | `TogglePattern.Toggle()` | `AXPress` (`AXCheckBox` / `AXSwitch`) | `AtkAction` + `STATE_CHECKED` | Android `ACTION_CLICK` + checkable |
| **Select (Choice)** | `<option>`, `role="tab"`, `aria-selected`, `aria-current` | `IAccessibleAction` + `accSelect` / `STATE_SYSTEM_SELECTED` | `SelectionItemPattern.Select()` | `AXPress` + `AXSelected` | `AtkSelection` | Android `ACTION_CLICK` + `isSelected` |
| **Disclose / Expand** | `<summary>`, `popovertarget`, `aria-expanded` | `IAccessibleAction` + `STATE_SYSTEM_EXPANDED` | `ExpandCollapsePattern` | `AXPress` / `AXShowMenu` | `AtkAction` + `STATE_EXPANDED` | Android `ACTION_EXPAND` / `ACTION_COLLAPSE` |
| **Adjust / Confirm** | `<input type="range">`, `role="slider"`, `role="spinbutton"` | `IAccessibleValue` | `RangeValuePattern.SetValue()` | `AXIncrement` / `AXDecrement`; AppKit `AXConfirm` | `AtkValue` | Android `ACTION_SET_PROGRESS` |
| **Edit Text** | `<input>`, `<textarea>`, `contenteditable` | `IAccessibleText` / `IAccessibleEditableText` | `ValuePattern` + `TextPattern` | `AXValue` | `AtkText` / `AtkEditableText` | Android `ACTION_SET_TEXT` |
| **Scroll** | Scroll containers | `IAccessible` scroll conventions | `ScrollPattern` | `AXScrollToVisible`, page-scroll actions *(`[Unverified / Gap]` vs Core-AAM)* | `AtkComponent` | Android `ACTION_SCROLL_FORWARD` / `BACKWARD` / `UP` / `DOWN` / `LEFT` / `RIGHT` |
| **Dismiss / Cancel** | `<dialog>`, `popover="auto"`, `CloseWatcher` | Escape / window close | `WindowPattern.Close()` *(where dialog/window applies)* | `AXCancel` / iOS `accessibilityPerformEscape()` | Escape / close-request | Android `GLOBAL_ACTION_BACK` |

Additional extractions:
- **AccName 1.2 (`w3c.github.io/accname/`):** Computes accessible name/description from `aria-labelledby`, `aria-label`, `<label for>`, `textContent` (pruning `aria-actions` targets in Chromium's implementation of `w3c/aria#1805`), and `aria-describedby`.
- **Switch Control & Voice Control:** Switch Control scans focusable/accessible bounding boxes sequentially; Voice Control matches spoken `"click <AccName>"` against visible element names/labels or falls back to numbered grid overlays.

### (b) Latent Semantics Beyond Mouse + Keyboard

1. **Browse / Virtual-Cursor Mode vs. Focus / Forms Mode:** Screen readers (NVDA, JAWS, Narrator) intercept single keys (`H` headings, `B` buttons, `K` links, `Arrow` reading) in Browse Mode and only forward keys to the page inside Focus Mode (triggered automatically on widget roles like `tablist`/`slider`/`combobox` or dangerously forced across entire subtrees by `role="application"`).
2. **State Announcements Without Focus Hijacking:** `aria-live` (`polite`/`assertive`), `role="status"`, and `role="alert"` update users asynchronously while keeping interaction focus stationary (exercised with live screen readers in Layer 2 `T-AT-STATUS`).
3. **Secondary Actions Without Nesting (`no-nested-interactive`):** `aria-actions` (`w3c/aria#1805`, Chromium 151+) exposes secondary actions tied to a composite item (e.g., tab close or item `Open`) as AT-discoverable actions without illegally nesting interactive controls or cluttering AccName.
4. **Action-Specific AT Verbs:** VoiceOver two-finger Z-scrub (`accessibilityPerformEscape()`), UIA `RangeValuePattern`, and Voice Control `"click <AccName>"` invoke semantic verbs directly through AAM without synthesizing mouse coordinates or `Escape` `keydown` events.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **Missing Roles / `<div onclick>`:** Forces AT to expose un-named generic containers or guess clickability; Switch Control skips unfocusable elements; Voice Control cannot target by name and forces users into tedious numbered grid overlays.
- **Over-broad `role="application"` or Unfiltered `keydown`:** Traps Browse Mode users or collides with screen-reader shortcut keys (`aria-keyshortcuts` only documents keys; it does not resolve conflicts).
- **`aria-activedescendant` vs. Roving `tabindex`:** Virtual active-descendant focus leaves DOM `focus` on the container, so `:focus-visible`, implicit scroll-into-view, and some AT virtual-cursor synchronizations behave less reliably than real roving DOM `tabindex` movement.
- **`aria-actions` Non-Portability:** Because `w3c/aria#1805` is unmerged in `w3c.github.io/aria/` and absent in Firefox/Safari, portable apps must still place secondary actions as **adjacent siblings** in DOM + reading order, accepting extra linear reading stops rather than nesting.

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| WAI-ARIA 1.2 & 1.3 ED | [WAI-ARIA 1.2](https://www.w3.org/TR/wai-aria-1.2/), [WAI-ARIA 1.3 ED](https://w3c.github.io/aria/) | `1.2`: W3C Rec (`[Baseline Widely]`); `1.3 ED`: Draft |
| `aria-actions` Reconciliation | [w3c/aria PR #1805](https://github.com/w3c/aria/pull/1805) (open), [w3c/aria #1440](https://github.com/w3c/aria/issues/1440), [#2691](https://github.com/w3c/aria/issues/2691), [#2883](https://github.com/w3c/aria/issues/2883), [ChromeStatus #5161589307867136](https://chromestatus.com/feature/5161589307867136) | **`[Partial / Emerging]`** — Open PR in `w3c/aria` (NOT yet merged into `w3c.github.io/aria/` as of Dec 2026); shipped in Chromium 151+ (`ariaActionsElements`); absent in Firefox/Safari |
| Core-AAM 1.2 & HTML-AAM 1.0 | [Core-AAM 1.2](https://www.w3.org/TR/core-aam-1.2/) ([ED](https://w3c.github.io/core-aam/)), [HTML-AAM 1.0](https://w3c.github.io/html-aam/), [AccName 1.2](https://www.w3.org/TR/accname-1.2/) | Normative desktop API mappings (`MSAA+IA2`, `UIA`, `ATK/AT-SPI2`, `Apple AX API macOS`) |
| ARIA-APG | [ARIA Authoring Practices Guide](https://www.w3.org/WAI/ARIA/apg/) | Informative guidance (non-normative workarounds) |
| Apple `UIAccessibility` / `accessibilityPerformEscape()` / Dwell Control | [Apple `accessibilityPerformEscape()`](https://developer.apple.com/documentation/objectivec/nsobject/1615091-accessibilityperformescape), [Apple Support — Dwell Control on visionOS](https://support.apple.com/guide/apple-vision-pro/use-dwell-control-tan384f86292/visionos) | Normative iOS/iPadOS/visionOS framework & OS accessibility layer |
| Android `AccessibilityNodeInfo` | [Android `AccessibilityNodeInfo`](https://developer.android.com/reference/android/view/accessibility/AccessibilityNodeInfo) (`ACTION_CLICK`, `ACTION_SCROLL_*`) | Normative Android framework API |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** Core-AAM 1.2 simulated `click` rules (`AXPress`, `IAccessibleAction`, `InvokePattern`, `AtkAction`), iOS `accessibilityPerformEscape()`, Android `ACTION_CLICK` / `ACTION_SCROLL_*`, `aria-actions` open status in `w3c/aria#1805` + Chromium 151+ shipping (`ChromeStatus #5161589307867136`), and `aria-current` vs `aria-selected` distinctions in WAI-ARIA 1.2.
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):**
   - *Probe — `ariaActionsElements` & AccName/Role tree on the Dec 2026 `axioms.design` specimen:*
     - **Observed Output:** `"ariaActionsElements" in Element.prototype` is `true` in Chromium `156.0.8078.4` and `false` in Firefox `157.0` / WebKit `27.2`.
     - **Observed Output (historical 7 Dec 2026 specimen — `#follow` AccName mutation, subsequently fixed on `axioms.design`):** In the 7 Dec 2026 specimen snapshot, clicking `#follow` changed its accessible name in Playwright `ariaSnapshot()` and Chromium CDP AXTree from `button "Follow investigation"` to `button "Unfollow investigation"`, with **no** `pressed` / `aria-pressed` property exposed. That observation motivated the `semantic-controls-and-toggles` label-swap check in [`packages/interaction/auditor.ts`](../packages/interaction/auditor.ts) and has since been fixed on `axioms.design` using a stable button label paired with `aria-pressed`.
     - **Observed Output (`#grip` Slider):** `applyWidth()` set DOM `aria-valuetext="880 pixels"` on load, while Chromium CDP `Accessibility.getFullAXTree` exposed `role: "slider"`, `name: "Investigation card width"`, `valuemin: 160`, `valuemax: 880`, `describedby: "grip-help"`, `controls: "frame"`, `orientation: "horizontal"`, `settable: true`, `value: 880`, and `properties[valuetext]: ""` on `#grip` both on load (`129` nodes) and post-interaction (`137` nodes).
     - **Observed Output (`.destination` hidden sections):** While `#runs` and `#alert` had `display: none`, they were completely pruned from both Playwright `ariaSnapshot()` and exposed AXTree nodes; clicking `#session` revealed `region "Investigation session"` with `focusable=true, focused=true`.
3. **`[Unverified / Gap]` Register:**
   - **Real Screen-Reader Audio/Speech & Browse-Cursor Verification:** VoiceOver (macOS & iOS), NVDA, JAWS, TalkBack, Switch Control, and Voice Control spoken announcements, browse-cursor navigation across `Row + More + Picker + Open`, and real Z-scrub dismissal remain **`[Unverified / Gap]`** for physical hardware (browser AXTree dumps do **not** qualify AT speech or browse-mode heuristics; see [`docs/LAYER-2-EVIDENCE.md`](./LAYER-2-EVIDENCE.md) for Automated Layer 2 CI smoke coverage vs. physical-device gaps).
   - **Core-AAM macOS `AXScroll*` Exposure:** AppKit defines `AXScrollToVisible` and page-scroll actions (`AXScrollUpByPage` etc.), whereas Core-AAM 1.2 does not normatively prescribe `AXScroll*` across scrollable web containers; exact Chromium/WebKit live exposure remains `[Unverified / Gap]`.

---

## Projection 4: Touch + IME (Mobile Touch, Virtual Keyboards, Composition)

### (a) DOM / AAM / CSS Extraction Today

- **Pointer Events Level 3 (`w3c.github.io/pointerevents/`):** Unifies mouse, pen, and touch under `pointerdown`/`pointermove`/`pointerup`/`pointercancel`, `pointerType` (`"touch"` vs `"mouse"` vs `"pen"`), `setPointerCapture()` / `lostpointercapture`, and CSS `touch-action` (`auto | none | pan-x | pan-y | manipulation`) to arbitrate between browser scroll/zoom panning and custom direct manipulation (e.g., `touch-action: none` on a custom drag grip, or `touch-action: pan-y` on horizontal `<input type="range">` as in [`docs/PATTERNS.md`](./PATTERNS.md)).
- **Media Queries Level 5 (`drafts.csswg.org/mediaqueries-5/`):** `@media (pointer: coarse | fine | none)`, `(hover: hover | none)`, `(any-hover)`, `(any-pointer)` expose primary and secondary pointer capabilities without UA sniffing.
- **Virtual Keyboard & Input Hints (`html.spec.whatwg.org/multipage/interaction.html`):** `inputmode` (§6.8.9: `numeric`, `decimal`, `tel`, `email`, `url`, `search`, `none`), `enterkeyhint` (§6.8.10: `enter`, `done`, `go`, `next`, `previous`, `search`, `send`), `autocapitalize` (§6.8.7), `autocomplete`, and the **`VirtualKeyboard` API** (`w3c.github.io/virtual-keyboard/`, `navigator.virtualKeyboard.overlaysContent`, `geometrychange`, CSS `env(keyboard-inset-*)` — Chromium-only).
- **IME Composition & Intent-Typed Editing:**
  - `UI Events` (`w3c.github.io/uievents/`): `compositionstart`, `compositionupdate`, `compositionend`, plus `KeyboardEvent.isComposing` and `InputEvent.isComposing` (`[Baseline Widely]`).
  - `Input Events Level 2` (`w3c.github.io/input-events/`): `beforeinput` / `input` with `inputType` (`insertText`, `deleteContentBackward`, `insertFromPaste`, etc.) and `getTargetRanges()`.
  - `Selection API` (`w3c.github.io/selection-api/`), `contenteditable="plaintext-only"` (`[Baseline Newly]` Mar 2025 via Firefox 136), and `EditContext` (`w3c.github.io/edit-context/`, Chromium 121+ only).

### (b) Latent Semantics Beyond Mouse + Keyboard

1. **Gesture Arbitration (`touch-action` + `pointercancel`):** On touch screens, a finger touch is ambiguous between *scroll*, *zoom*, *long-press*, and *slider drag*. Without `touch-action: none` (e.g., on `#grip`) and `pointercancel` / `lostpointercapture` cleanup, the browser steals the gesture mid-drag to scroll the page and never fires `pointerup`.
2. **Pre-Commit Composition vs. Logical Key Commit (`isComposing`):** Pressing `Enter` or `Escape` during CJK/IME or mobile swipe composition commits/cancels the IME candidate window, **not** the enclosing form or modal! Listening to `keydown` without guarding `event.isComposing` corrupts text entry and dismisses dialogs prematurely.
3. **No Continuous Hover Channel (`hover: none`, `interestfor` concern):** Touch has no hover cursor before tap. Any UI gated behind `:hover` or `interestfor` (which WebKit/Safari has declined to ship due to device-independence / long-press conflicts) either becomes unreachable or triggers sticky hover states after tap.
4. **Virtual Keyboard Viewport Occlusion:** Touch keyboards shrink or overlay the layout viewport (`VirtualKeyboard` `overlaysContent`), making fixed/bottom toolbars or focused inputs invisible unless scroll-into-view / inset geometry adapts (WCAG 2.4.11; sticky-header scroll margins are audited statically by `hash-target-visible` and OSK dismissal is exercised in Layer 2 `T-HERO-SMOKE` / `T-CLOSE-REQ`).
5. **Drag-and-Drop Parity Failure (WCAG 2.5.7):** Native HTML `draggable` / `DataTransfer` is pointer/coordinate-centric and fails touch/keyboard/AT parity; `aria-grabbed` and `aria-dropeffect` were deprecated in WAI-ARIA 1.1.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **Sticky `:hover` & Synthetic Mouse Compatibility Events:** Mobile browsers synthesize `mouseover` / `:hover` on tap and hold it until the next tap elsewhere, causing hover-dependent menus to block taps or require double-tapping.
- **Touch Target Expansion & 300ms Delay Mitigation:** Touch browsers apply heuristic hit-target fuzzing around small links/buttons unless targets are cleanly separated and styled with `touch-action: manipulation` (or viewport meta).
- **Virtual Keyboard Resizing vs. Overlay:** Without `VirtualKeyboard` (`overlaysContent` is Chromium-only; `false` in Firefox `157` and WebKit `27.2`), engines independently choose whether to resize the layout viewport (iOS visual viewport vs. Android layout viewport differences), forcing defensive `scroll-margin` / `scrollIntoView` handling.

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| Pointer Events L3 (`touch-action`, `pointercancel`, `setPointerCapture`) | [W3C Pointer Events L3](https://w3c.github.io/pointerevents/) | `[Baseline Widely]` |
| Interaction Media Queries (`pointer`, `hover`, `any-hover`) | [Media Queries Level 5](https://drafts.csswg.org/mediaqueries-5/) | `[Baseline Widely]` |
| `inputmode`, `enterkeyhint`, `autocapitalize` | [WHATWG HTML §6.8.7–6.8.10](https://html.spec.whatwg.org/multipage/interaction.html) | `[Baseline Widely]` |
| `VirtualKeyboard` API | [W3C VirtualKeyboard API](https://w3c.github.io/virtual-keyboard/) | `[Partial / Emerging]` (Chromium 94+ only; absent in Firefox/Safari) |
| IME `composition*`, `isComposing`, `beforeinput`, `Selection`, `EditContext` | [UI Events](https://w3c.github.io/uievents/), [Input Events L2](https://w3c.github.io/input-events/), [Selection API](https://w3c.github.io/selection-api/), [EditContext API](https://w3c.github.io/edit-context/) | `composition*`/`isComposing`/`beforeinput`/`Selection`: `[Baseline Widely]`; `contenteditable="plaintext-only"`: `[Baseline Newly]` (Mar 2025); `EditContext`: `[Partial / Emerging]` (Chromium 121+ only) |
| Drag-and-Drop Modality Parity & `interestfor` | [HTML DnD](https://html.spec.whatwg.org/multipage/dnd.html), [WCAG 2.5.7 Dragging Movements](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html), [whatwg/html#11006](https://github.com/whatwg/html/pull/11006) | HTML DnD parity: `[Platform Gap]`; `interestfor`: `[Partial / Emerging]` (Chrome 142–149+ only; Firefox deferred, Safari absent) |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** Pointer Events L3 `touch-action`/`pointercancel` rules, WHATWG HTML input hints, W3C UI Events `isComposing` & composition lifecycle, W3C VirtualKeyboard & EditContext specs, WCAG 2.5.7 non-drag parity requirement.
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):**
   - *Feature Detection Probe across 3 desktop Playwright engines:* `"virtualKeyboard" in navigator` is `[SecureContext]` — returning `true` in Chromium `156.0.8078.4` on `http://127.0.0.1` (`isSecureContext: true`) and `false` on `about:blank` (`isSecureContext: false`), and `false` in both Firefox `157.0` and WebKit `27.2` regardless of context. `"EditContext" in window` and `"interestForElement" in HTMLButtonElement.prototype` are likewise `true` in Chromium `156.0.8078.4` and **`false`** in Firefox `157.0` and WebKit `27.2`, confirming Chromium-only status.
3. **`[Unverified / Gap]` Register:**
   - Physical iOS / Android touch + real CJK/IME composition behavior (live Android/iOS soft-keyboard resize vs. visual-viewport scroll, real long-press context-menu collisions, and touch slider ergonomics on `#grip`).

---

## Projection 5: visionOS (Gaze + Pinch)

### (a) DOM / AAM / CSS Extraction Today

Based on Apple Developer documentation and WWDC23 *"Meet Safari for spatial computing"* (`developer.apple.com/videos/play/wwdc2023/10279/`), visionOS Safari extracts:
- **Interactive Element Bounding Boxes & Hit Targets:** Standard HTML interactive elements (`<a href>`, `<button>`, `<input>`, `<select>`, `[role]` / focusable regions) supply bounding boxes and rounded-rect/shape geometry for **system-managed eye-gaze highlights** (`hoverEffect`-style OS visual highlight rendered externally around the looked-at element).
- **Pointer Media Query Projection:** Spatial indirect pinch input projects as `@media (pointer: coarse)` / touch-compatible pointer ergonomics in Safari on visionOS, while supporting hardware Bluetooth trackpads/mice when connected.
- **Activation & Pointer Events on Pinch Commit:** Web content receives standard `pointerdown` / `pointermove` / `pointerup` / `click` events **only after** the user pinches (commits) while gazing at a target.
- **Scroll & Zoom:** Pinch-and-drag gestures drive spatial scrolling; `<dialog>` / `popover="auto"` / native controls leverage WebKit's spatial sheet/popover presentation and platform dismissal.
- **Accessibility & Alternative Spatial Inputs:** Shares Apple's `UIAccessibility` / WebKit accessibility tree to power **Dwell Control** (gaze-hold or glance-up activation), **Switch Control**, **Voice Control**, and **VoiceOver** on visionOS.

### (b) Latent Semantics Beyond Mouse + Keyboard

1. **Eye-Gaze Privacy Boundary (Zero Continuous Hover Tracking):** Unlike a desktop mouse cursor—which continuously streams `(x, y)` coordinates via `pointermove` / `mousemove` / `:hover`—**eye gaze is biometric attention data**. Safari on visionOS **withholds raw eye-tracking coordinates and gaze hover state from web content** until an explicit pinch/tap occurs, applying the visual highlight entirely at the OS/compositor layer. Any UI whose core affordance requires `:hover`, `pointermove`, or hover-triggered `interestfor` reveals fails fundamentally under the gaze-privacy model.
2. **Target Separation Over Pixel Precision (60pt Rule, `target-size-minimum`):** Apple's visionOS HIG (*Eyes*, `developer.apple.com/design/human-interface-guidelines/eyes`) specifies **16pt minimum margins** around interactive items or **at least 60pt between interactive item centers** to prevent accidental pinch activations and visual highlight crowding. Tightly packed desktop icon strips or nested clickable cards (`no-nested-interactive`) fail eye-targeting ergonomics.
3. **Clear Focus/Highlight Distinction:** Because the OS draws a luminous gaze highlight over whatever interactive stop the user is looking at, application `Selection` (`--highlight-surface-color` / `aria-selected`) must remain visually distinct from transient OS gaze/focus highlights.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **System-Managed Gaze Highlight Guessing:** When authors use non-semantic `<div onclick>` or overlapping interactive elements (`no-nested-interactive`, `target-size-minimum`), Safari/visionOS either fails to apply an eye-gaze highlight at all or highlights an oversized container box instead of the intended control.
- **Hover-Only Menus & Tooltips:** Because eye gaze does not fire `:hover` or `mouseenter`, hover-revealed controls (such as a hover-only `Delete` button on a row or `:hover` dropdown menu) are unreachable via gaze+pinch unless surfaced persistently or via explicit activation/disclosure (`pointer-drag-parity`).
- **Dwell Control & Pinch-Drag Ambiguity:** Direct continuous drag controls (like a tiny resize handle) are hard to target and sustain with mid-air pinch-drag or Dwell Control unless paired with large hit areas (`#grip`'s `1.75rem` hit area vs `6px` visual thumb) and discrete stepped buttons/keyboard controls (`pointer-drag-parity`).

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| Safari Spatial Input & Gaze Privacy Model | [WWDC23: Meet Safari for spatial computing (Session 10279)](https://developer.apple.com/videos/play/wwdc2023/10279/) | Shipped platform behavior in Safari on visionOS (`[Baseline Widely]` on visionOS) |
| Eye-Targeting Spacing & Margins (`16pt` / `60pt`) | [Apple HIG — Eyes (visionOS)](https://developer.apple.com/design/human-interface-guidelines/eyes) | Primary Apple platform design specification |
| visionOS Gaze Privacy Architecture & Spatial Web | [Apple HIG — Eyes](https://developer.apple.com/design/human-interface-guidelines/eyes), [WebKit Blog — Try out your website in the spatial web](https://webkit.org/blog/15443/try-out-your-website-in-the-spatial-web/) | OS-isolated gaze hit-testing; no raw gaze coordinates exposed to web scripts |
| visionOS Dwell Control & Accessibility | [Apple Support — Use Dwell Control on Apple Vision Pro](https://support.apple.com/guide/apple-vision-pro/use-dwell-control-tan384f86292/visionos) | Native OS accessibility layer over WebKit AX tree |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** WWDC23 Session 10279 (*Meet Safari for spatial computing* — eye+hand indirect input, OS-managed gaze highlights, privacy isolation of eye gaze from web JS/CSS `:hover`, `pointer: coarse` spatial adaptation) and Apple HIG (*Eyes* — 16pt margin / 60pt center-to-center spacing, Dwell Control / Voice Control / Switch Control integration).
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):** Cannot be probed locally via desktop macOS Playwright WebKit `2388`; only the Dec 2026 `axioms.design` specimen's hit-target sizing and `:hover`-independence (`#grip` used a `1.75rem` hit box + discrete `keydown` slider steps, `#actions` items had explicit padding and no `:hover`-gated controls) were inspected in DOM/CSS.
3. **`[Unverified / Gap]` Register:**
   - **Live visionOS Safari / WebKit Runtime Details:** Exact Safari on visionOS behavior for `CloseWatcher`, `<dialog closedby>`, `popover="auto"` light-dismiss with indirect pinch outside, `:focus-visible` ring rendering alongside visionOS OS gaze highlight, and `pointerType` string emitted on pinch commit (`"touch"` vs `"mouse"` on trackpad) are **`[Unverified / Gap]`** without an Apple Vision Pro / visionOS Simulator run.

---

## Projection 6: AI Browser Agents (AXTree / CDP / WebMCP)

### (a) DOM / AAM / CSS Extraction Today

Modern browser agents perceive and act through two complementary layers—**browser inspection protocols** (CDP / Playwright) and **page-declared agent tool protocols** (WebMCP):

1. **CDP Inspection & Dispatch (`chromedevtools.github.io/devtools-protocol/`):**
   - `Accessibility.getFullAXTree` / `getPartialAXTree`: Extracts Chromium's compiled AXTree (roles, AccName, description, states `focusable`/`focused`/`disabled`/`expanded`/`selected`, `ignored` status, `valuemin`/`valuemax`/`valuetext`, `controls`/`describedby`, `url`).
   - `DOMSnapshot.captureSnapshot`: Captures serialized DOM, computed layout bounding boxes (`layout.bounds`), paint order, and selected computed styles in one payload (used by multimodal/layout agents like XY-Cut++ / HALT++).
   - `DOM.getBoxModel` + `Input.dispatchMouseEvent` / `Input.dispatchKeyEvent`: Low-level coordinate clicking and synthetic key injection.
2. **Playwright ARIA Snapshots (`playwright.dev`, `ariaSnapshot()`):**
   - Compiles the page/locator's semantic ARIA tree into concise YAML (`- navigation "Investigation actions": - link "Open investigation session": - /url: "#session" - button "Follow investigation"`) and powers role-based locators (`getByRole('button', { name: ... })`).
   - Automatically prunes `display: none` / `[hidden]` / `inert` subtrees, while surfacing `hidden="until-found"` status or revealed `:target` regions dynamically.
3. **WebMCP — Web Model Context Protocol (`github.com/webmachinelearning/webmcp`, Chrome Early Preview):**
   - **Imperative API:** `document.modelContext.registerTool({ name, description, inputSchema, execute })` (returning a `Promise` from Chrome 151+) / `unregisterTool` exposes typed JSON-Schema client tools directly from the active document without DOM scraping. *(Note: the earlier `navigator.modelContext` entry point in Chrome <=149 was deprecated/removed in Chrome 150+ in favor of `document.modelContext` so tools align with per-document and iframe lifecycles.)*
   - **Declarative API (HTML Forms):** Annotating standard `<form>` elements with `toolname`, `tooldescription`, `toolparamdescription`, and `toolautosubmit` lets the browser automatically synthesize a JSON Schema from native `<input>` / `<select>` controls and invoke the form semantically.

### (b) Latent Semantics Beyond Mouse + Keyboard

1. **Unambiguous AccName & Single Action Per Node (`no-nested-interactive`, `semantic-controls-and-toggles`):** Agents operating over `Accessibility.getFullAXTree` or `ariaSnapshot()` identify targets by `(role, accessibleName)` tuples. Duplicate names (e.g., five unlabeled `"Open"` links without file context) or interactive elements nested inside other interactive elements (`no-nested-interactive`) cause locator ambiguity and broken synthetic `click` dispatch.
2. **Semantic State vs. Label Mutation (`semantic-controls-and-toggles`):** As observed on the historical 7 Dec 2026 `axioms.design` specimen (verified in Bucket 2 below; subsequently fixed on `axioms.design` to keep a stable label with `aria-pressed`), mutating `textContent` from `"Follow investigation"` to `"Unfollow investigation"` changes the node's *identity* (`AccName`) in the AXTree rather than keeping a stable name with `pressed: true` (`aria-pressed`). Agents querying `getByRole("button", { name: "Follow investigation" })` lose the node after toggling, whereas `aria-pressed` preserves target identity across state transitions.
3. **Top-Layer / `inert` Pruning & `hidden="until-found"`:** Agents rely on `inert` / `<dialog>.showModal()` to prune background controls from action candidates, and `hidden="until-found"` + `beforematch` to keep collapsed sections discoverable without fake clicks.
4. **Intent Verbs Beyond UI Choreography (WebMCP):** WebMCP shifts agent interaction from *simulating UI input* (`click`, `type`, scroll) to *invoking declared domain verbs with JSON Schemas*—while inheriting session auth, user-in-the-loop confirmation, and permissions policy.

### (c) Where User Agents Are Forced to Guess or Fall Back

- **Pixel-Coordinate / Screenshot Guessing:** When pages use `<div onclick>`, unlabelled icon buttons, or `canvas` UI without AXTree nodes or WebMCP tools, agents fall back to vision models predicting `(x, y)` coordinates and calling `Input.dispatchMouseEvent`, which breaks across viewport widths, scroll offsets, and CSS transitions.
- **Fragile DOM/CSS Selectors:** Agents fall back to `nth-child` or hashed class selectors when AccName is missing or duplicated.
- **Hidden vs. Disabled vs. Out-of-Viewport Confusion:** Without `inert` or `hidden`, off-screen or visually obscured elements (e.g., behind sticky headers without `scroll-margin`) appear clickable in AXTree while failing `DOM.getBoxModel` hit-testing.

### (d) Primary Sources & Citations

| Mechanism | Primary Canonical Source | Spec & Shipping Status (Dec 2026) |
| :--- | :--- | :--- |
| CDP `Accessibility`, `DOMSnapshot`, `Input` | [Chrome DevTools Protocol — `Accessibility`](https://chromedevtools.github.io/devtools-protocol/tot/Accessibility/), [`DOMSnapshot`](https://chromedevtools.github.io/devtools-protocol/tot/DOMSnapshot/) | Shipping Chromium DevTools Protocol |
| Playwright `ariaSnapshot()` | [Playwright Docs — Aria snapshots](https://playwright.dev/docs/aria-snapshots) | Shipping Playwright test/automation API |
| WebMCP (`document.modelContext`, `<form toolname>`) | [W3C WebML CG `webmachinelearning/webmcp`](https://github.com/webmachinelearning/webmcp), [WebML CG](https://webmachinelearning.github.io/), [Chrome for Developers Blog — WebMCP Early Preview](https://developer.chrome.com/blog/webmcp-epp) | `[Partial / Emerging]` — W3C WebML CG incubation + Chrome Early Preview behind `#enable-webmcp-testing` flag |
| `inert` & `hidden="until-found"` | [WHATWG HTML `inert`](https://html.spec.whatwg.org/multipage/interaction.html#inert), [`hidden="until-found"`](https://html.spec.whatwg.org/multipage/interaction.html#the-hidden-attribute) | `inert`: `[Baseline Widely]`; `hidden="until-found"`: `[Partial / Emerging]` (Chrome 102+, FF 148+, WebKit bug `#304174` / enabled in Playwright WebKit `2388`) |

### (e) Strict Epistemic Separation (3 Buckets)

1. **Verified Primary Documentation:** CDP `Accessibility.getFullAXTree` and `DOMSnapshot.captureSnapshot` schemas, Playwright `ariaSnapshot()` YAML format, W3C WebML CG WebMCP imperative (`document.modelContext.registerTool` / `unregisterTool`) & declarative (`toolname`, `tooldescription`, `toolparamdescription`, `toolautosubmit`) APIs, and Chrome early-preview flag `#enable-webmcp-testing`.
2. **Observable Browser / DOM Checks (De-Facto Engine Behavior):**
   - *Probe 1 — WebMCP feature detection across 3 Playwright engines:* `"modelContext" in navigator` and `"modelContext" in document` returned `false` in Chromium `156.0.8078.4` (default flags), Firefox `157.0`, and WebKit `27.2` — confirming WebMCP is **not** enabled by default in standard Chromium `156`.
   - *Probe 2 — Playwright `ariaSnapshot()` + Chromium CDP `Accessibility.getFullAXTree` on the historical 7 Dec 2026 `axioms.design` specimen (`#follow` subsequently fixed on `axioms.design` to use `aria-pressed` with a stable label):*
     - **Initial `ariaSnapshot("#specimen")` (identical across Chromium `156`, Firefox `157`, WebKit `27.2`):**
       - Exposed `figure "Interactive investigation"`, two `combobox` controls (`"Mode"` with `"System" [selected]`, `"Atmosphere"` with `"Violet" [selected]`), `article "Bound the request-log query"`, `navigation "Investigation actions"` with three `link` stops and `button "Follow investigation"`, and `slider "Investigation card width"`.
       - Hidden `.destination` sections (`#session`, `#runs`, `#alert`) and closed `#notes-dialog` were **absent** (`display: none` / closed).
     - **After clicking `#follow` and `#actions a[href="#session"]` (historical pre-fix snapshot):**
       - `ariaSnapshot` updated `#follow` to `button "Unfollow investigation"` (name changed; no `pressed` state) and exposed `region "Investigation session"` containing `heading "Investigation session" [level=3]` and `button "Open investigation notes"`.
     - **Chromium CDP `Accessibility.getFullAXTree` (`137` total nodes, `20` ignored):**
       - Exposed `RootWebArea`, `figure "Interactive investigation"`, `combobox "Mode"` (`hasPopup="menu"`, `expanded=false`), `slider "Investigation card width"` (`settable=true`, `orientation="horizontal"`, `valuemin=160`, `valuemax=880`, `describedby="grip-help"`, `controls="frame"`, `valuetext=""`), `region "Investigation session"` (`focusable=true`, `focused=true`), and `button "Unfollow investigation"` (`focusable=true`, no `pressed` property — illustrating the label-mutation defect audited by `semantic-controls-and-toggles` and since fixed on `axioms.design`).
3. **`[Unverified / Gap]` Register:**
   - Runtime execution of WebMCP (`#enable-webmcp-testing` enabled in Chrome Canary/Dev with Gemini-in-Chrome agent invocation) and declarative `SubmitEvent.agentInvoked` / `respondWith` ergonomics were **not** executed locally and remain `[Unverified / Gap]`.

---

## Audit & Open-Question Resolution Table

Reconciles cross-specification tensions and earlier Axiomatic design-research findings against primary W3C/WHATWG/vendor documentation and local cross-engine probes.

| # | Item / Tension | Sources Involved | Resolution (Primary Docs + Empirical Probes) | Remaining `[Unverified / Gap]` |
| :--- | :--- | :--- | :--- | :--- |
| **R1** | **`aria-actions` spec & shipping status** | WAI-ARIA 1.3 ED vs. Chromium 151+ shipping | **Reconciled:** `w3c/aria#1805` remains an **open/unmerged PR** (not yet merged into `w3c.github.io/aria/`), while **Chromium 151+ shipped `aria-actions` / `Element.prototype.ariaActionsElements`** (`ChromeStatus #5161589307867136`, confirmed `true` in Chromium `156.0.8078.4` and `false` in Firefox `157.0` / WebKit `27.2`). Status is **`[Partial / Emerging]`** (Chromium-only; open ARIA 1.3 proposal). | Live AT (JAWS/NVDA/VoiceOver) exposure of `aria-actions` actions rotor. |
| **R2** | **`popover` / `popovertarget` Baseline date & status** | Per-key BCD Baseline (`2024-04-16`) vs. aggregate `popover` feature floor (`2025-01-27`) | **Reconciled:** Per `web-features@3.49.0`, individual BCD keys `html.global_attributes.popover` and `html.elements.button.popovertarget` reached Baseline Low on **`2024-04-16`** (Chrome 114, FF 125, Safari 17) and crossed 30 months to **`[Baseline Widely]` on `2026-10-16`**. However, the **aggregate `popover` feature** in `web-features` was corrected to **`2025-01-27`** (`[Baseline Newly]`) due to an iOS Safari light-dismiss bug fixed in **iOS Safari 18.3**. Both citations are accurate at their respective granularity; for light-dismiss reliability on mobile Safari, `2025-01-27` (`[Baseline Newly]`) is the safe compatibility floor. | None. |
| **R3** | **`CloseWatcher` & `<dialog closedby>` Safari status** | Safari 27.2 stable vs. Safari 27.3 Beta / WebKit trunk | **Updated:** Confirmed shipped in Chrome/Edge (`CloseWatcher` 126+, `closedby` 134+) and Firefox (`CloseWatcher` 149+, `closedby` 141+). Apple Developer **Safari 27.3 Beta** release notes added `CloseWatcher`, `<dialog closedby>`, and `popover="hint"`, meaning they remain **unshipped in Safari 27.2 stable** (Dec 2026) even though Playwright's `webkit-2388` ToT/preview build has them enabled. Status stays **`[Partial / Emerging]`**. | Exact public release date of Safari 27.3 stable. |
| **R4** | **`focus({ focusVisible })` Baseline/engine status** | WHATWG HTML `FocusOptions` vs. `web-features@3.49.0` | **Partially Resolved + Explicit Gap:** Specified in WHATWG HTML `FocusOptions`; shipped in **Firefox 104+**, **Safari 18.4+** (Apple Safari 18.4 release notes), and **Chrome/Edge 145+**; confirmed working in all 3 engines in our local Playwright probe (`matches(":focus-visible")` toggles `true`/`false`). Exact `web-features` key & Baseline Newly date remain **`[Unverified / Gap]`** (absent from `web-features@3.49.0`). | Exact `web-features` aggregate Baseline date for `focusVisible`. |
| **R5** | **macOS `AXScroll*` vs. Core-AAM 1.2** | Core-AAM 1.2 vs. macOS AppKit `AXScroll*` | **Closed as Explicit Gap:** Verified in `w3c.github.io/core-aam/` that Core-AAM 1.2 specifies `AXPress` (and AppKit defines `AXConfirm`, `AXScrollToVisible`, and page-scroll constants), while Core-AAM 1.2 does **not** normatively prescribe `AXScroll*` actions across scrollable web elements. | Live macOS VoiceOver/Chromium/WebKit `AXScroll*` action exposure on scrollable containers. |
| **R6** | **6 Assistive-Technology Questions for Overflow `tablist` + `More` + Adjacent `Open`** | WAI-ARIA 1.2 / Core-AAM 1.2 vs. live AT speech & browse mode | **Partitioned (AAM Spec vs. Unqualified Speech):**<br>1. *Zero-tab `More` value & description:* HTML-AAM/AccName map `aria-describedby` to accessible description, **but** whether VoiceOver/NVDA speaks `aria-describedby` before opening `More` and how terse it is remains **`[Unverified / Gap]`**.<br>2. *Left/Right on `More` changing file:* No `aria-live` is present; whether AT announces description/state mutations on focused `More` remains **`[Unverified / Gap]`**.<br>3. *`aria-current` on picker button & adjacent `Open` association:* WAI-ARIA 1.2 defines `aria-current="true"` and adjacent link sibling (`no-nested-interactive`), **but** real VoiceOver/NVDA phrasing and association remain **`[Unverified / Gap]`**.<br>4. *Dual marks (`aria-selected` vs `aria-current`) & partial `tablist` set size:* Core-AAM maps both as selected/current state and `tablist` computes `setsize` from accessible `tab` children (hidden parked tabs are excluded), **but** spoken equivalence & partial-count confusion remain **`[Unverified / Gap]`**.<br>5. *Browse mode reaching `Open` & `More` inside `tablist`:* Screen-reader virtual-cursor heuristics for non-`tab` children inside `role="tablist"` vary by AT and remain **`[Unverified / Gap]`**.<br>6. *Screen-reader dismiss gesture (Z-scrub / non-Escape close request) when `More` is absent:* `popover="auto"` hooks the browser's close-request / `accessibilityPerformEscape()` path (not just JS `keydown === "Escape"`), **but** live VoiceOver Z-scrub return-focus behavior when `More` is `display: none` remains **`[Unverified / Gap]`**. | All 6 live VoiceOver / NVDA / JAWS speech and browse-cursor behaviors (cannot be inferred from browser trees). |
| **R7** | **Keyboard-Focusable Scrollers holdout & audit epistemic split** | WCAG 2.1.1 & ACT `0ssw9k` vs. Chromium `KeyboardFocusableScrollers` vs. WebKit `#190870`/`#277290` | **Reconciled:** Static Layer 1a emits `warn` for bare overflowing scroll containers (`> 2px` per `auto`/`scroll` axis, no sequentially focusable descendant) because one engine's native behavior does not guarantee WebKit reachability. Layer 1b `{ probe: true }` only **upgrades** skipped scrollers to `fail` and never downgrades a static `warn` in Chromium. Authored `tabindex="-1"` remains `warn`, while an actively focused temporary `tabindex="-1"` focus lease passes cleanly. Bounded Baseline-holdout bridge (`<axiomatic-scroll>`, `Shelf`, `registerScrollable`) lives in `@design-axioms/layout` rather than `@design-axioms/interaction`. | Local Firefox `157` probe execution (verified in CI); Safari release date closing WebKit `#190870`/`#277290`. |

---

## De-Facto Web-Native Kernel Summary

Across all six canonical projections, the web platform already converges on a concrete **Web-Native Kernel**—and simultaneously exposes clear **Platform Gaps** where standard HTML benefits from small operation-specific recipes ([`docs/PATTERNS.md`](./PATTERNS.md)) and automated auditing ([`packages/interaction/auditor.ts`](../packages/interaction/auditor.ts)) rather than generic runtime shims:

1. **Universal Abstract Activation (`click` as `PointerEvent` + `command`/`commandfor`, `semantic-controls-and-toggles`):** `<a href>`, `<button>`, `<input>`, `<summary>`, and `command`/`commandfor` (`[Baseline Newly]` Dec 2025) compile uniformly across Mouse, Keyboard `Enter`/`Space`, Xbox `A`, VoiceOver `AXPress`, UIA `InvokePattern`, Voice Control `"click"`, and AI agent AXTree actions. **Lossy Seam:** `click` overloads invoke, toggle, and choice semantics, and macOS WebKit diverges on mouse-click button focus & default `Tab`-to-links behavior.
2. **Non-Nested Single-Stop Atomicity (`no-nested-interactive`, `target-size-minimum`):** Every projection—DOM activation targeting, Xbox D-pad cone search, AAM one-pattern-per-node, visionOS 60pt gaze hit boxes, and Playwright `ariaSnapshot()`—requires **one primary interactive stop per node**. **Lossy Seam:** Because `aria-actions` (`w3c/aria#1805`) is Chromium-only (`[Partial / Emerging]`), secondary actions must lower to **adjacent non-overlapping DOM siblings** in reading order.
3. **Top-Layer Surfaces & Platform Close Requests (`<dialog>`, `popover="auto"`, `CloseWatcher`, `inert`, `native-close-request`, `focus-survives-close`):** `<dialog>.showModal()` (`[Baseline Widely]`), `popover="auto"` (`[Baseline Newly]` `2025-01-27` mobile-safe), `:open` (`[Baseline Newly]` `2026-05-11`), and `inert` unify desktop `Escape`, light-dismiss, Xbox `B`, Android Back, and iOS `accessibilityPerformEscape()`. **Lossy Seam:** `CloseWatcher` and `<dialog closedby>` await Safari 27.3 stable (`[Partial / Emerging]`), and native popover focus return drops focus if the invoker hides during responsive reflow (addressed by the small operation-specific focus-recovery recipe in [`docs/PATTERNS.md` §3](./PATTERNS.md#3-focus-recovery-only-when-a-trigger-can-disappear) rather than a generic runtime shim).
4. **Separated Attention, Exploration & Reflection Channels (`explore-without-commit`, `semantic-controls-and-toggles`, `hash-target-visible`):** CSS `:focus-visible` (`[Baseline Widely]`), `focus({ focusVisible })`, `aria-selected` vs. `aria-current`, `<select>`'s explore-then-commit rule, and `aria-live` status regions separate ephemeral focus, persistent selection, and asynchronous announcements—critical for visionOS gaze privacy, Xbox D-pad browsing, and AI agent state tracking (the historical `#follow` `textContent`-mutation probe vs. `aria-pressed` shows why AccName mutation breaks stable target identity).
5. **Layout Continuity & Reading-Order Faithfulness (`state-survives-resize`, `pointer-drag-parity`, `target-size-minimum`, `scrollable-region-focusable`):** `scroll-margin`/`scroll-padding` (`[Baseline Widely]`), `touch-action` (`[Baseline Widely]`), and CSS Anchor Positioning per-key primitives (`anchor()`, `anchor-scope`, `position-anchor`, `flip-block`, `Baseline Newly` 2026) maintain spatial invariants; **`moveBefore()`** (Safari absent), **`reading-flow`** (Chromium-only), **`focusgroup`** (Chromium-only), and **WebKit keyboard-focusable scrollers** (`#190870` / `#277290`) remain `[Partial / Emerging]` boundaries where portable apps rely on small HTML/CSS/JS recipes (such as moving the neighbour element on list reorder in [`docs/PATTERNS.md` §5](./PATTERNS.md#5-list-reordering-without-losing-focus)) or a bounded Baseline-holdout bridge (`<axiomatic-scroll>` / `Shelf` / `registerScrollable` in `@design-axioms/layout`, [`docs/PATTERNS.md` §9](./PATTERNS.md#9-overflowing-scroll-regions)).
6. **Input-Mode Hygiene & Declarative Agent Surface (`pointer-drag-parity`, `read-only-audit`):** `isComposing` + `beforeinput` (`[Baseline Widely]`) guard IME/virtual-keyboard entry; `role="application"` and `navigator.getGamepads()` sit *outside* document UI; HTML Drag-and-Drop lacks modality parity (WCAG 2.5.7); and **WebMCP** (`document.modelContext` / `<form toolname>`) emerges alongside CDP `Accessibility.getFullAXTree` / `ariaSnapshot()` as an explicit typed tool projection for AI agents.
