# `@design-axioms/interaction`

Dev-time Playwright and browser auditor for web-native interaction semantics, paired with copyable HTML/CSS patterns. Independent peer to `@design-axioms/color` and `@design-axioms/layout`.

`@design-axioms/interaction` ships **zero client runtime code** into your production bundle: install it as a `devDependency`, write standard Baseline HTML (`<a href>`, `<button>`, `<input type="radio">`, `<input type="range">`, `<dialog>`, `[popover="auto"]`, `aria-pressed`, `aria-disabled`), and audit rendered pages in Playwright CI.

## Install

```bash
pnpm add -D @design-axioms/interaction@alpha
```

## Playwright CI Audit (`@design-axioms/interaction`)

```ts
import { expect, test } from "@playwright/test";
import { audit } from "@design-axioms/interaction";

test("page meets web-native interaction rules", async ({ page }) => {
  await page.goto("http://localhost:4321/");

  // Layer 1a (default): strictly read-only static snapshot on document.body
  const staticReport = await audit(page);
  expect(staticReport.passed).toBe(true);
  expect(staticReport.domUnchanged).toBe(true);

  // Layer 1b (opt-in): live resize, overlay dismissal, explore-without-commit, focus return, scroll reachability
  const probedReport = await audit(page, { probe: true });
  expect(probedReport.passed).toBe(true);
});
```

Every rule reports:

- `id`: descriptive kebab-case identifier (`no-nested-interactive`, `semantic-controls-and-toggles`, `native-close-request`, `explore-without-commit`, `state-survives-resize`, `focus-survives-close`, `pointer-drag-parity`, `hash-target-visible`, `target-size-minimum`, `scrollable-region-focusable`, `read-only-audit`)
- `category`: `"normative-spec"` (HTML / WAI-ARIA / WCAG requirement), `"axiomatic-policy"` (opinionated web-native discipline), or `"model-advisory"` (coarse-input / ergonomic advisory)
- `scope`: `"static"` or `"behavioral"` (behavioral rules always report `"not-probed"` unless `{ probe: true }` supplies observed evidence)
- `status`: `"pass" | "warn" | "fail" | "not-probed"`

## Composable Layer 1b Probe Collector (`collectProbes`)

Harnesses that already orchestrate their own snapshots (such as `@design-axioms/devtools/playwright`) can drive Layer 1b probes directly via `collectProbes(page, options)` and pass `result.observed` into `auditSnapshot(root, observed)`:

```ts
import { collectProbes } from "@design-axioms/interaction";

const { observed, overlayTriggerKey } = await collectProbes(page, {
  resize: true,
  overlay: true,
  scroll: true,
  seenOverlayTriggers,
});
```

## Browser-Side Snapshot API (`@design-axioms/interaction/auditor`)

For custom harnesses or in-page diagnostics, import the read-only browser functions directly:

```ts
import {
  auditSnapshot,
  serializeAuditSnapshot,
} from "@design-axioms/interaction/auditor";

const raw = auditSnapshot(document.body);
const jsonReport = serializeAuditSnapshot(raw); // pure JSON, zero DOM handles
```

## Patterns & Recipes

Runtime shims (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`) have been retired in favor of native HTML/CSS patterns and small operation-specific recipes documented in [`docs/PATTERNS.md`](../../docs/PATTERNS.md).

## License

Dual-licensed under `(MIT OR Apache-2.0)`.
