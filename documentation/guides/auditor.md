# Playwright Auditor & 11 Rules

`@design-axioms/interaction` pairs copyable web-native patterns with a non-invasive auditor that runs both inside Playwright CI tests (`audit(page, opts)`) and from the command line (`bin/audit-url.ts`).

## Playwright CI Integration

```ts
import { expect, test } from "@playwright/test";
import { audit } from "@design-axioms/interaction";

test("primary routes satisfy static and probed interaction rules", async ({ page }) => {
  await page.goto("http://localhost:4321/");

  const report = await audit(page, {
    root: "body",
    probe: true,
    narrowWidth: 360,
  });

  const failures = report.results.filter((r) => r.status === "fail");
  expect(failures).toEqual([]);
  expect(report.domUnchanged).toBe(true);
});
```

### Browser-Side Snapshot API

For custom harnesses, Storybook decorators, or in-page diagnostics, import the read-only browser snapshot API directly from `@design-axioms/interaction/auditor`:

```ts
import {
  auditSnapshot,
  serializeAuditSnapshot,
} from "@design-axioms/interaction/auditor";

const raw = auditSnapshot(document.body);
const report = serializeAuditSnapshot(raw); // pure JSON, zero DOM handles
```

## CLI Runner (`bin/audit-url.ts`)

Audit one or more live URLs across Chromium, Firefox, and WebKit from the repository root:

```bash
# Layer 1a strictly read-only audit in Chromium
pnpm audit:url http://localhost:4321/

# Cross-browser Layer 1b probed audit with JSON output
pnpm audit:url http://localhost:4321/ --browser=all --probe --json

# Audit a specific root container and include safe toggle click probes
pnpm audit:url http://localhost:4321/ --root=main --probe-clicks
```

Supported flags:

| Flag | Default | Purpose |
| :--- | :--- | :--- |
| `--browser=chromium\|firefox\|webkit\|all` | `chromium` | Browser engine(s) to launch via Playwright. |
| `--root=<selector>` | `body` | Root element selector passed to `audit(page, { root })`. |
| `--probe` | off | Run Layer 1b behavioral probes (resize survival, overlay dismissal, explore-without-commit, focus return, scrollable-region keyboard reachability). |
| `--probe-clicks` | off | Implies `--probe` and clicks safe non-form buttons to warn on label-swapping toggles without `aria-pressed`. |
| `--json` | off | Emit pure JSON array of per-browser `AuditReport` objects (plus `consoleErrors` and `pageErrors`). |

## Complete 11-Rule Semantic Reference

Every rule exported in [`AUDIT_RULES`](../../packages/interaction/auditor.ts) reports an explicit `id`, `category`, `scope`, `status` (`"pass" | "warn" | "fail" | "not-probed"`), and human-readable `detail`.

### Authority Categories & Scopes

- **`normative-spec`** — Requirement grounded in HTML, WAI-ARIA, or WCAG 2.2 specifications.
- **`axiomatic-policy`** — Opinionated web-native discipline enforced by Axiomatic Interaction (such as preferring native `CloseRequest` channels and non-committing exploration).
- **`model-advisory`** — Ergonomic or coarse-input guidance emitted as advisory warnings (for example, `44px` coarse-pointer spacing advisories inside `target-size-minimum`).
- **`static` vs. `behavioral` scope** — Static rules run in Layer 1a (`auditSnapshot(root)`). Behavioral rules **always** report `"not-probed"` unless Layer 1b `{ probe: true }` supplies observed runtime evidence (or a live structural failure such as an open custom non-native overlay is already visible in the DOM).

### Rule Table

| Rule ID | Title | Category | Scope | Contract Checked |
| :--- | :--- | :--- | :--- | :--- |
| `no-nested-interactive` | No nested interactive controls | `normative-spec` | `static` | Interactive controls (`<button>`, `<a href>`, inputs, ARIA widgets, `tabindex >= 0`) never wrap other interactive controls. |
| `semantic-controls-and-toggles` | Semantic controls and stable toggles | `normative-spec` | `static` | Controls use native HTML semantics (no clickable `<div>`/`<span>` without role), avoid double-negative toggles (e.g., `"Unfollow"` + `aria-pressed="true"`), and warn on `cursor: pointer` non-interactive leaves or label-swapping buttons lacking `aria-pressed`. |
| `native-close-request` | Native CloseRequest dismissal | `axiomatic-policy` | `behavioral` | Open overlays use native `<dialog>` or `[popover="auto"]` (rather than custom non-native backdrops) and dismiss cleanly on platform `CloseRequest` (`Escape` probe in Layer 1b). |
| `explore-without-commit` | Focus exploration does not commit via script | `axiomatic-policy` | `behavioral` | Moving focus (`Tab` / `ArrowDown` inside menus/listboxes) does not mutate selection or toggle state before explicit activation (native `<input type="radio">` arrow behavior exempt per WCAG 3.2.2). |
| `state-survives-resize` | Controls and state survive viewport resize | `axiomatic-policy` | `behavioral` | Interactive controls and active `aria-selected` / `aria-current` / `aria-pressed` / checked state survive narrowing the viewport to `narrowWidth` (`360px` default). |
| `focus-survives-close` | Modal containment and focus recovery | `normative-spec` | `behavioral` | Open modals isolate background controls via `:modal` or `[inert]`, and closing a probed overlay never drops `document.activeElement` to `document.body`. |
| `pointer-drag-parity` | Pointer, drag, and hover parity (static) | `normative-spec` | `static` | Fails `role="application"` traps, `[draggable="true"]` lists without discrete move/reorder buttons, broken `role="slider"` controls, and pointer-only resize/drag handles (`cursor: ew-resize` on a handle/container lacking `<input type="range">` / `role="slider"` / focusable splitter parity, or `touch-action: none` without button/slider parity); warns on `:hover`-only CSS rules revealing interactive controls without companion `:focus`/`:focus-within`. |
| `hash-target-visible` | Hash destination reachability and visible arrival | `normative-spec` | `static` | Local `#hash` links point to valid, existing, focusable destinations (`tabindex="-1"` or native focusable) that declare visible arrival styling (`:target`, `:target:focus`, `:focus`, or `:focus-visible`), plus advisory checks for `:focus-visible`-only mouse gaps and `scroll-margin-block-start` under fixed/sticky headers (WCAG 2.4.11). |
| `target-size-minimum` | Non-overlapping targets and WCAG 2.5.8 spacing | `normative-spec` | `static` | Hard-fails overlapping interactive border boxes (including inset buttons inside padding) and WCAG 2.5.8 `< 24px` target spacing circle collisions; emits `model-advisory` coarse-pointer warnings for tight targets (`< 36px` / crowded pairs). |
| `scrollable-region-focusable` | Scrollable regions are keyboard reachable | `normative-spec` | `static` | Detects visible overflowing scroll containers (`scrollWidth - clientWidth > 2` or `scrollHeight - clientHeight > 2` on an `auto`/`scroll` axis) with no sequentially focusable descendant. Emits a static `warn` for bare scrollers (WebKit bug `#190870` holdout) and authored `tabindex="-1"` opt-outs (exempting an actively focused temporary `-1` lease); under Layer 1b `{ probe: true }`, upgrades any scroller skipped by plain `Tab` to `fail` (WCAG 2.1.1) without downgrading static warnings in engines that already focus bare scrollers. |
| `read-only-audit` | Audit leaves inspected DOM untouched | `axiomatic-policy` | `static` | Confirms via `MutationObserver.takeRecords()` that inspecting the root element mutated zero attributes, nodes, or text. |

See the [Interactive Patterns Cookbook](patterns.md) for copyable HTML/CSS/JS recipes that satisfy every rule without a client runtime shim, and the [Verification Ledger](verification.md) for automated Layer 2 CI and physical-device coverage.
