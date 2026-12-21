# Axiomatic Interaction

Web-native interaction semantics for `@design-axioms/interaction` — **zero client runtime JavaScript**, copyable Baseline HTML/CSS patterns, a read-only Playwright & browser auditor, and an isolated 7-station hardware qualification rig.

`@design-axioms/interaction` is a **dev-time dependency**. Production pages ship standard HTML (`<a href>`, `<button>`, `<input type="radio">`, `<input type="range">`, `<dialog>`, `[popover="auto"]`, `aria-pressed`, `aria-disabled`), and your Playwright test suite verifies that interaction contracts hold across mouse, keyboard, touch, screen readers, D-pads, and browser agents.

## Quick Start (5 Minutes)

Install `@design-axioms/interaction` as a `devDependency`:

```bash
pnpm add -D @design-axioms/interaction@alpha
```

Drop `await audit(page, { probe: true })` right beside `axe-core` in an existing Playwright test:

```ts
import { expect, test } from "@playwright/test";
import { audit } from "@design-axioms/interaction";

test("page satisfies web-native interaction contracts", async ({ page }) => {
  await page.goto("http://localhost:4321/");

  const report = await audit(page, { probe: true });
  expect(report.passed).toBe(true);
  expect(report.domUnchanged).toBe(true);
});
```

- **Default (`await audit(page)`):** runs strictly read-only **Layer 1a** structural, semantic, `#hash`, and WCAG 2.5.8 target-geometry checks across `document.body`, verified non-mutating via `MutationObserver.takeRecords()`. Behavioral rules explicitly report `"not-probed"` instead of passing without evidence.
- **Opt-in (`{ probe: true }`):** adds **Layer 1b** behavioral probes — viewport resize survival (`360px`), overlay open → Tab explore → Escape close → focus return, and scrollable-region plain-`Tab` reachability. Pass `{ probeClicks: true }` to also check safe non-form buttons for label-swapping invokes missing `aria-pressed`.

## Four-Layer Epistemic Model

Every claim in Axiomatic Interaction is partitioned by what the measurement tool can actually observe. A lower layer never upgrades a higher layer's status:

| Layer | Mechanism | What It Verifies | What It Cannot Claim |
| :--- | :--- | :--- | :--- |
| **Layer 1a (Static)** | `audit(page)` / `auditSnapshot(root)` | Nested interactive controls, native roles & toggle stability, drag/slider/hover static parity, `#hash` arrival styles, WCAG 2.5.8 target geometry, overflowing scroll-region coverage, zero DOM mutation. | Live overlay dismissal, focus survival, or OS assistive-technology speech. |
| **Layer 1b (Probed)** | `audit(page, { probe: true })` | Live viewport resize survival, overlay `Escape` dismissal, explore-without-commit, focus return after close, plain-`Tab` scroll-region reachability, optional label-swap click check. | Physical Android Back, Xbox **B**, iOS VoiceOver Z-scrub, Switch Control grouping, or CJK IME candidate menus. |
| **Automated Layer 2 CI** | GitHub Actions (`Guidepup` NVDA, nightly `Guidepup` VoiceOver, Android Emulator API 36) | Real Windows NVDA speech smoke, nightly macOS Safari VoiceOver smoke, and Android API 36 `adb` `KEYCODE_BACK` close requests against `layer2/dist/`. | Human speech-cadence review, iOS Switch Control, physical Xbox Edge firmware, mobile Gboard CJK IME, or Apple Vision Pro. |
| **Physical Layer 2 Hardware** | [Isolated 7-Station Rig](/rig/index.html) (`pnpm layer2:serve`) | Real hardware qualification across 5 active platforms (`0 of 5` recorded so far) + Apple Vision Pro (`[Unverified / Gap — hardware pending]`). | Automated regression gating on every pull request. |

## Where to Go Next

- **Adopt:**
  - [Quick Start & Epistemic Model](guides/index.md) — five-minute Playwright setup, Layer 1a vs. Layer 1b options, and epistemic boundaries.
  - [Interactive Patterns Cookbook](guides/patterns.md) — Copyable HTML/CSS/JS recipes paired with 3 live interactive proofs (IME & platform dismissal, exploration vs. commitment, focus continuity & reorder boundaries).
  - [Playwright Auditor & 11 Rules](guides/auditor.md) — CI integration, `bin/audit-url.ts` CLI, and the complete 11-rule semantic reference table.
  - [Layer 2 Physical-Device Protocol](guides/layer2-protocol.md) — 10-minute physical hardware smoke scripts and direct link to the [standalone 7-station Rig](/rig/index.html).
- **Reference & Explanation:**
  - [Verification Ledger](guides/verification.md) — Reconciled Automated Layer 2 CI status vs. Manual Physical Hardware qualification matrix.
  - [6-Projection Modality Study](guides/modality-study.md) — Empirical W3C/WHATWG/Core-AAM study across Desktop, Xbox/TV, Screen Readers & AT, Touch + IME, visionOS, and AI Browser Agents.
  - **TypeScript API Reference** — Explore the published exports in the API tab (`index`, `playwright`, `auditor`).
