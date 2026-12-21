# Quick Start & Epistemic Model

`@design-axioms/interaction` ships **zero client runtime JavaScript** into production bundles. Instead of wrapping native controls behind custom shims, you author standard Baseline HTML/CSS patterns and run a read-only Playwright auditor in CI alongside `axe-core`.

## 1. Install as a Dev Dependency

```bash
pnpm add -D @design-axioms/interaction@alpha
```

The package exports three entry points:

- `@design-axioms/interaction` — re-exports both the Playwright harness (`audit`) and the browser snapshot auditor (`auditSnapshot`, `serializeAuditSnapshot`, `AUDIT_RULES`, geometry/hash/switch helpers).
- `@design-axioms/interaction/playwright` — Node-side Playwright audit runner (`audit(page, options)`).
- `@design-axioms/interaction/auditor` — zero-DOM-mutation browser snapshot functions powered by `dom-accessibility-api`.

## 2. Drop `audit(page)` Beside `axe-core` in Playwright

Add a single test to your existing Playwright suite:

```ts
import { expect, test } from "@playwright/test";
import { audit } from "@design-axioms/interaction";

test("page meets web-native interaction contracts", async ({ page }) => {
  await page.goto("http://localhost:4321/");

  // Layer 1a (default): strictly read-only snapshot of document.body
  const staticReport = await audit(page);
  expect(staticReport.passed).toBe(true);
  expect(staticReport.domUnchanged).toBe(true);

  // Layer 1b (opt-in): live resize, overlay dismissal, explore-without-commit, focus return, scroll reachability
  const probedReport = await audit(page, { probe: true });
  expect(probedReport.passed).toBe(true);
});
```

### Options at a Glance

| Option | Default | What It Controls |
| :--- | :--- | :--- |
| `root` | `"body"` | CSS selector for the audited root element. Defaults to `"body"` so landmarks, header, nav, main, and footer are audited together. Pass e.g. `{ root: "main" }` when auditing an isolated specimen. |
| `probe` | `false` | Enables Layer 1b behavioral probes (narrow viewport resize survival, overlay open → `Tab` explore → `Escape` close → focus return, and scrollable-region plain-`Tab` reachability). When `false`, behavioral rules explicitly report `"not-probed"`. |
| `probeClicks` | `false` | Implies `probe: true`, and also clicks safe non-form buttons (restoring binary flip-back state) to warn on label-swapping buttons missing `aria-pressed`. |
| `narrowWidth` | `360` | Narrow viewport width in pixels used when checking `state-survives-resize`. |

## 3. Why Four Epistemic Layers?

Playwright can prove a great deal about a page, and it is easy to mistake a green Playwright run for real assistive-technology or hardware verification. Axiomatic Interaction keeps four verification layers strictly separate:

1. **Layer 1a — Static Read-Only Audit (`audit(page)`):** Inspects live DOM structure, accessible names/roles via `dom-accessibility-api`, computed styles, stylesheet arrival rules, and bounding rectangles without mutating a single node (`MutationObserver.takeRecords().length === 0`). Behavioral rules never default to `"pass"` here — they report `"not-probed"`.
2. **Layer 1b — Live Browser Probes (`audit(page, { probe: true })`):** Drives real Playwright viewport resizes, keyboard overlay traversal, and plain-`Tab` scroll-region walks to supply observed runtime evidence for `native-close-request`, `explore-without-commit`, `state-survives-resize`, `focus-survives-close`, and `scrollable-region-focusable`.
3. **Automated Layer 2 CI (Hosted Runners & Emulators):** Runs `Guidepup` Windows NVDA, nightly `Guidepup` macOS Safari VoiceOver, and Android Emulator API 36 `adb` `KEYCODE_BACK` checks against `layer2/dist/` on GitHub Actions. Catches OS/AT integration regressions without pretending to replace human physical-device runs.
4. **Manual Physical Layer 2 Qualification ([Layer 2 Protocol](layer2-protocol.md) + [7-Station Rig](/rig/index.html)):** Repeatable 10-minute smoke passes on physical Xbox Edge, Android TalkBack + Gboard, iOS/iPadOS VoiceOver + Switch Control, macOS VoiceOver, Windows NVDA, and (once hardware is available) Apple Vision Pro.

## 4. Next Steps

- Copy production HTML/CSS/JS recipes and interact with live Problem-vs-Solution proofs in the [Interactive Patterns Cookbook](patterns.md).
- Review all 11 auditor rules, categories, and CLI usage in [Playwright Auditor & 11 Rules](auditor.md).
- Inspect live CI vs. physical hardware evidence in the [Verification Ledger](verification.md).
