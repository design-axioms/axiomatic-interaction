# Web-Native Interaction Patterns

`@design-axioms/interaction` does not ship runtime shims (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`). Native HTML elements already handle focus restoration, top-layer stacking, platform close requests, range adjustment, and radio groups across input modalities; the remaining application-specific gaps are shorter, clearer, and more honest as direct HTML/CSS/JS recipes than as generic wrapper abstractions.

---

## 1. Playwright CI Audit (`audit(page, opts)`)

Install `@design-axioms/interaction` as a `devDependency` and audit rendered pages in your Playwright suite:

```ts
import { expect, test } from "@playwright/test";
import { audit } from "@design-axioms/interaction";

test("home page satisfies static and probed interaction rules", async ({ page }) => {
  await page.goto("http://localhost:4321/");

  const report = await audit(page, { probe: true });
  const failures = report.results.filter((r) => r.status === "fail");
  expect(failures).toEqual([]);
  expect(report.domUnchanged).toBe(true);
});
```

Default options:

- `root: "body"` — audits landmarks, headers, nav, main, and footer together (override with e.g. `{ root: "main" }` when auditing an isolated specimen).
- `probe: false` — strictly read-only Layer 1a check; behavioral rules (`native-close-request`, `explore-without-commit`, `state-survives-resize`, `focus-survives-close`) explicitly report `"not-probed"` instead of assuming `pass`.
- `probe: true` — runs real viewport resize, overlay open → Tab explore → Escape close → focus-return, and overflowing scroll-region plain-`Tab` reachability probes.
- `probeClicks: true` — also clicks safe non-form buttons (restoring binary toggle state) to flag label-swapping buttons missing `aria-pressed`.

---

## 2. Overlays and Platform Close Requests

Use native top-layer elements so desktop Escape, Android system Back, Xbox B, and iOS VoiceOver two-finger Z-scrub all route through the browser's native close request pipeline.

### Modal dialog (`<dialog>` + `showModal()`)

```html
<button type="button" id="open-notes">Open Notes</button>

<dialog id="notes-dialog" aria-labelledby="notes-heading">
  <h2 id="notes-heading">Investigation Notes</h2>
  <label for="notes-body">Notes</label>
  <textarea id="notes-body" rows="4" autofocus></textarea>
  <button type="button" id="close-notes">Done</button>
</dialog>

<script type="module">
  const openBtn = document.getElementById("open-notes");
  const dialog = document.getElementById("notes-dialog");
  const closeBtn = document.getElementById("close-notes");

  openBtn.addEventListener("click", () => dialog.showModal());
  closeBtn.addEventListener("click", () => dialog.close());
</script>
```

### Non-modal dialog popover (`<dialog popover="auto">`)

Use `<dialog popover="auto">` when an overlay needs dialog semantics and light-dismiss without making the rest of the page inert. Author the heading, `aria-labelledby`, and `autofocus` target directly in HTML:

```html
<button type="button" popovertarget="theme-popover">Theme</button>

<dialog id="theme-popover" popover="auto" aria-labelledby="theme-heading">
  <h2 id="theme-heading">Theme Controls</h2>
  <label for="hue-range">Hue</label>
  <input id="hue-range" type="range" min="0" max="360" value="210" autofocus />
</dialog>
```

### Overflow action list (`popover="auto"` + `<ul>`)

For overflow actions ("More" menus), use a plain `<div popover="auto">` containing a `<ul>` of `<button>` / `<a href>` elements placed adjacent to its `popovertarget` trigger. Do not add `role="menu"` unless you are intentionally implementing full ARIA menu keyboard navigation and typeahead:

```html
<button type="button" popovertarget="more-panel">More</button>
<div id="more-panel" popover="auto">
  <ul>
    <li><button type="button">Export JSON</button></li>
    <li><a href="/docs">Documentation</a></li>
  </ul>
</div>
```

### Rare custom sheet (`CloseWatcher` without faking support)

Only reach for `CloseWatcher` when a surface cannot use `<dialog>` or `popover="auto"`. Feature-detect `CloseWatcher` explicitly instead of masking missing support behind a synthetic `Escape` listener when measuring platform close requests:

```ts
let watcher: CloseWatcher | null = null;

function openSheet(sheet: HTMLElement, closeSheet: () => void) {
  sheet.hidden = false;
  if ("CloseWatcher" in window) {
    watcher = new CloseWatcher();
    watcher.addEventListener("close", closeSheet, { once: true });
  }
}
```

---

## 3. Focus Recovery Only When a Trigger Can Disappear

Native `<dialog>` and `[popover="auto"]` already return focus to their invoker on close. Write an explicit, operation-specific fallback **only** when the invoker itself may be hidden or removed while the overlay is open (for example, deleting the row that opened a confirmation dialog, or a responsive collapse that hides the trigger):

```ts
function recoverFocusAfterClose(
  invoker: HTMLElement,
  fallback: HTMLElement,
  overlay: HTMLElement,
) {
  const active = document.activeElement;
  // Yield if light-dismiss already moved focus onto another page control.
  if (
    active &&
    active !== document.body &&
    active !== document.documentElement &&
    !overlay.contains(active)
  ) {
    return;
  }
  const canFocusInvoker =
    invoker.isConnected && invoker.getClientRects().length > 0;
  (canFocusInvoker ? invoker : fallback).focus({ preventScroll: true });
}
```

---

## 4. Range Adjustment and Resize Handles

Prefer `<input type="range">` over custom `<button role="slider">` widgets. Native range inputs provide VoiceOver/TalkBack/NVDA swipe adjustment, Arrow/Home/End/PageUp/PageDown keys, pointer drag, and native Forced Colors rendering. Pair with `-` / `+` buttons when single-pointer stepped adjustment helps coarse-input or switch users:

```html
<div class="range-group">
  <label for="card-width">Card width</label>
  <button type="button" id="width-dec" aria-label="Decrease card width">-20px</button>
  <input
    id="card-width"
    type="range"
    min="280"
    max="640"
    step="20"
    value="520"
  />
  <button type="button" id="width-inc" aria-label="Increase card width">+20px</button>
  <output for="card-width" id="width-readout">520 px</output>
</div>
```

```css
input[type="range"] {
  touch-action: pan-y; /* keeps vertical page scroll intact on touch */
}
```

---

## 5. List Reordering Without Losing Focus

Moving the focused item itself via `insertBefore()` detaches and re-inserts the node, which drops focus in browsers without `moveBefore()`. Disabling a boundary button via native `disabled` drops focus straight to `document.body`.

Instead:

1. **Move the neighbour** around the active item (`list.insertBefore(prev, item.nextElementSibling)` or `list.moveBefore(...)` when available) so the focused item and its button stay connected in place.
2. **Use `aria-disabled="true"`** on boundary buttons instead of `disabled`, so focus stays put and activating at a boundary announces `"Already first"` / `"Already last"` politely.
3. **Author initial `aria-disabled="true"` in HTML** on the first item's Move Up button and the last item's Move Down button.

```html
<ul id="steps" aria-label="Checklist order">
  <li data-label="Verify index scan">
    <span>Verify index scan</span>
    <button type="button" data-move="up" aria-disabled="true">Move Up</button>
    <button type="button" data-move="down">Move Down</button>
  </li>
  <li data-label="Bound query window">
    <span>Bound query window</span>
    <button type="button" data-move="up">Move Up</button>
    <button type="button" data-move="down" aria-disabled="true">Move Down</button>
  </li>
</ul>
<p id="steps-status" role="status" aria-live="polite"></p>
```

```css
button[aria-disabled="true"] {
  opacity: 0.55;
  cursor: not-allowed;
}

@media (forced-colors: active) {
  button[aria-disabled="true"] {
    opacity: 1;
    color: GrayText;
    border-color: GrayText;
  }
}
```

```ts
const list = document.getElementById("steps")!;
const status = document.getElementById("steps-status")!;

function syncBoundaries() {
  const items = [...list.children];
  items.forEach((item, index) => {
    item
      .querySelector('[data-move="up"]')
      ?.setAttribute("aria-disabled", String(index === 0));
    item
      .querySelector('[data-move="down"]')
      ?.setAttribute("aria-disabled", String(index === items.length - 1));
  });
}

list.addEventListener("click", (event) => {
  const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
    "[data-move]",
  );
  const item = btn?.closest<HTMLElement>("li");
  if (!btn || !item) return;

  const dir = btn.dataset.move;
  const label = item.dataset.label ?? "Item";

  if (dir === "up") {
    const prev = item.previousElementSibling;
    if (!prev) {
      status.textContent = `${label} is already first.`;
      return;
    }
    // Move the neighbour after the focused item so focus never drops.
    list.insertBefore(prev, item.nextElementSibling);
  } else {
    const next = item.nextElementSibling;
    if (!next) {
      status.textContent = `${label} is already last.`;
      return;
    }
    list.insertBefore(next, item);
  }

  syncBoundaries();
  const pos = [...list.children].indexOf(item) + 1;
  status.textContent = `Moved "${label}" to position ${pos} of ${list.children.length}.`;
});
```

---

## 6. Exploration vs. Commitment (Activate on Click / Enter, Never `focus`)

With a mouse, eyes scan options for free and only a click commits. With a keyboard, screen reader, D-pad, or Switch Control, **moving focus is how you look around**. Never bind selection, navigation, or live query switches to `focus` — wait for explicit activation (`click`, which unifies mouse click, keyboard `Enter`/`Space`, Switch Control select, and Xbox **A**):

```html
<div role="group" aria-label="Query target">
  <button type="button" data-env="Production" aria-pressed="true">Production</button>
  <button type="button" data-env="Staging" aria-pressed="false">Staging</button>
  <button type="button" data-env="Preview" aria-pressed="false">Preview</button>
</div>
```

```ts
// Only commit on explicit activation — never on `focus` or `focusin`.
group.addEventListener("click", (event) => {
  const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
    "button[data-env]",
  );
  if (!btn) return;
  for (const option of group.querySelectorAll<HTMLButtonElement>("button[data-env]")) {
    option.setAttribute("aria-pressed", String(option === btn));
  }
  switchEnvironment(btn.dataset.env!);
});
```

*(Note: Native `<input type="radio">` groups are explicitly exempt under WCAG 3.2.2 because browsers natively move selection with arrow keys inside radio groups — use radios for local form/mode toggles as in §7, and explicit activation buttons when switching triggers a heavy side effect or remote query.)*

---

## 7. Lossless Mode Switchers (Styled `<input type="radio">`)

When switching between mutually exclusive visual modes (for example, Light / Dark or Mouse / Keyboard / Touch), use a native `<fieldset>` of `<input type="radio">` controls with full-hit-area styling instead of re-implementing `role="radiogroup"` or `aria-pressed` button groups:

```html
<fieldset class="mode-group">
  <legend>Input modality</legend>
  <label class="mode-pill">
    <input type="radio" name="modality" value="mouse" checked autocomplete="off" />
    <span>Mouse</span>
  </label>
  <label class="mode-pill">
    <input type="radio" name="modality" value="keyboard" autocomplete="off" />
    <span>Keyboard</span>
  </label>
</fieldset>
```

```css
.mode-group {
  min-inline-size: 0; /* avoids intrinsic min-content overflow in grid/flex */
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}

.mode-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-block-size: 44px;
  padding: 0 0.9rem;
  border: 1px solid currentColor;
  border-radius: 999px;
}

.mode-pill input[type="radio"] {
  appearance: none;
  position: absolute;
  inset: 0;
  margin: 0;
  border-radius: inherit;
  cursor: pointer;
}

.mode-pill:has(input:checked) {
  background: CanvasText;
  color: Canvas;
}

@media (forced-colors: active) {
  .mode-pill:has(input:checked) {
    background: Highlight;
    color: HighlightText;
    border-color: Highlight;
  }
}
```

Sync state on `pageshow` so browser bfcache restoration matches the checked radio input:

```ts
window.addEventListener("pageshow", () => {
  const checked = document.querySelector<HTMLInputElement>(
    'input[name="modality"]:checked',
  );
  if (checked) applyModality(checked.value);
});
```

---

## 8. In-Page `#hash` Arrival Styling

Make in-page `#hash` targets focusable with `tabindex="-1"`, style arrival with `:target` and `:focus-visible` (plus `:target:focus`), and set `scroll-margin-block-start` whenever a fixed or sticky top header could obscure the destination (WCAG 2.4.11):

```css
section[id][tabindex="-1"] {
  scroll-margin-block-start: 5rem;
}

section[id][tabindex="-1"]:target,
section[id][tabindex="-1"]:target:focus,
section[id][tabindex="-1"]:focus-visible {
  outline: 3px solid Highlight;
  outline-offset: 4px;
}
```

---

## 9. Overflowing Scroll Regions

Firefox and Chromium (`KeyboardFocusableScrollers`, Chrome 130+) automatically make overflowing scroll containers keyboard focusable when they contain no sequentially focusable descendant. WebKit does not yet ship keyboard-focusable scrollers ([WebKit Bug #190870](https://bugs.webkit.org/show_bug.cgi?id=190870), [#277290](https://bugs.webkit.org/show_bug.cgi?id=277290)), leaving clipped prose tables, code blocks, and overflowing shelves unreachable by keyboard in Safari (WCAG 2.1.1).

`@design-axioms/interaction` stays a zero-runtime dev-time auditor; the bounded **Baseline-holdout bridge** lives in `@design-axioms/layout` (`<axiomatic-scroll>`, `Shelf`, and `registerScrollable(el)`).

### Why static `tabindex="0"` is an anti-pattern

Putting static `tabindex="0"` on every `<pre>` or table wrapper makes **non-overflowing** containers into dead Tab stops on wide viewports (which `semantic-controls-and-toggles` flags as a hard failure when a non-interactive container does not actually scroll). The stop must exist **only while the container genuinely overflows** (`scrollWidth - clientWidth > 2` or `scrollHeight - clientHeight > 2` on an `auto`/`scroll` axis) and has no sequentially focusable descendant.

### Declarative scrollport (`<axiomatic-scroll>`)

Wrap prose tables or standalone overflowing regions in `<axiomatic-scroll>` with the zero-specificity `@design-axioms/layout/scroll.css` stylesheet so scrolling works before JavaScript upgrades:

```html
<axiomatic-scroll class="prose-table-wrap">
  <table>
    <!-- wide tabular content -->
  </table>
</axiomatic-scroll>
```

```ts
import { defineAxiomaticScroll } from "@design-axioms/layout/scroll";
defineAxiomaticScroll();
```

### Existing scroll element (`registerScrollable(el)`)

When styling or DOM structure requires keeping an existing scrolling element (such as `<pre>` inside a code block frame), register the element that **actually scrolls** rather than an outer `overflow: hidden` wrapper:

```ts
import { registerScrollable } from "@design-axioms/layout/scroll";

const cleanups = Array.from(
  document.querySelectorAll<HTMLElement>(".code-block pre"),
  (pre) => registerScrollable(pre),
);
```

```css
/* Inside an overflow: hidden card frame, inset the focus ring so it is never clipped. */
.code-block pre:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: -2px;
}

@media (forced-colors: active) {
  .code-block pre:focus-visible {
    outline-color: Highlight;
  }
}
```

### Focus lease, opt-out, and sunset

- **Focus lease on overflow shrinkage:** If the user is currently focused on a bridged scrollport and a resize removes its overflow, the bridge demotes `tabindex="0"` to a temporary `tabindex="-1"` until `blur` instead of stripping `tabindex` outright and dropping focus to `document.body`.
- **Explicit opt-out:** Author `tabindex="-1"` on a scroll container when an application intentionally manages scrolling programmatically or via an explicit companion control; the bridge leaves authored `tabindex` untouched, and `scrollable-region-focusable` treats authored `tabindex="-1"` as an advisory `warn` rather than a `fail`.
- **Sunset trigger:** The bridge is a temporary Baseline-holdout accommodation. Once WebKit ships keyboard-focusable scrollers in a Baseline-supported release (closing WebKit `#190870` / `#277290`), the runtime toggles become a no-op and `<axiomatic-scroll>` reduces to plain CSS `overflow`.
