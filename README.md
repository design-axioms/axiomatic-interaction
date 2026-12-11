# Axiomatic Interaction (`@design-axioms/interaction`)

Pillar 3 of Axiomatic — **Web-Native Interaction Semantics**, independent peer to `@design-axioms/color` (Pillar 1) and `@design-axioms/layout` (Pillar 2).

`@design-axioms/interaction` is a **dev-time Playwright/browser auditor** paired with documented HTML/CSS patterns — it requires no runtime wrapper library in production bundles.

## What Lives Here

- **[packages/interaction/](packages/interaction/README.md)** — `@design-axioms/interaction`:
  - **Playwright audit harness** (`audit(page, opts)` via `@design-axioms/interaction` or `@design-axioms/interaction/playwright`) returning pure JSON `AuditReport` objects across `document.body` (or any custom `root` selector), with strictly read-only Layer 1a checks by default and opt-in `{ probe: true }` Layer 1b behavioral probes.
  - **Read-only browser auditor** (`auditSnapshot`, `serializeAuditSnapshot`, `recoverAuditSurface`, `computeTargetSeparation`, `computeHashDestinationAudit`, `computeSwitchScanStats`, `buildAgentYaml`) using `dom-accessibility-api` for standards-aligned AccName/role computation, verified non-mutating via `MutationObserver.takeRecords()`, and never emitting evidence-free `PASS` defaults on behavioral rules.
- **[docs/PATTERNS.md](docs/PATTERNS.md)** — Copyable HTML/CSS/JS recipes replacing runtime shims (modal `<dialog>`, `<dialog popover="auto">`, role-less `[popover="auto"]` lists, operation-specific focus recovery, native `<input type="range">` adjustment, move-the-neighbour + `aria-disabled` reordering, full-hit-area `<input type="radio">` mode switchers, and `#hash` arrival styling).
- **[docs/MODALITY-STUDY.md](docs/MODALITY-STUDY.md)** — Empirical 6-projection modality study (Desktop, Xbox/TV spatial nav, Screen Readers & AT, Touch + IME, visionOS, AI Browser Agents) separating normative W3C/WHATWG/Core-AAM specs, de-facto browser probes, and `[Unverified / Gap]` items.
- **[bin/audit-url.ts](bin/audit-url.ts)** — Cross-browser Playwright CLI (`--browser=chromium|firefox|webkit|all`, `--root=<selector>`, `--probe`, `--probe-clicks`, `--json`).
- **[layer2/](layer2/index.html)** — Self-contained Layer 2 Physical-Device Qualification Rig (`pnpm layer2:serve`) exercising native HTML controls and patterns across 7 stations (`0. T-HERO-SMOKE` through `6. T-HASH-FOCUS`) with structured provenance export (`osVersion`, `browserName`, `browserVersion`, `atName`, `atVersion`, `buildSha`) and `N/A` verdicts.
- **[scripts/layer2-ci/](scripts/layer2-ci/)** & **[.github/workflows/](.github/workflows/)** — Automated Layer 2 CI runners for Windows NVDA (Guidepup), nightly macOS VoiceOver (Guidepup), and Android Emulator API 36 `KEYCODE_BACK` verification.
- **[docs/LAYER-2-PROTOCOL.md](docs/LAYER-2-PROTOCOL.md)** & **[docs/LAYER-2-EVIDENCE.md](docs/LAYER-2-EVIDENCE.md)** — Physical-device runbook (macOS VoiceOver, iOS/iPadOS, Android, Xbox Edge, Windows NVDA, Apple Vision Pro) and combined Automated Layer 2 CI + physical-device evidence ledger.

## Commands

```bash
pnpm install
pnpm verify          # typecheck + prettier check + build + Node unit tests
pnpm docs:build      # Build Typebook docs + interactive proofs + isolated rig into .docs-site/
pnpm docs:serve      # Serve built Typebook docs on http://localhost:4328/
pnpm test:browser    # Build package + docs/rig and run Playwright suite across Chromium, Firefox, WebKit
pnpm audit:url <url> # Layer 1a read-only audit (--browser=all, --probe for Layer 1b)
pnpm layer2:build    # Build standalone static Layer 2 rig into layer2/dist/
pnpm layer2:serve    # Build and serve Layer 2 rig on 0.0.0.0:4339 (prints LAN URLs)
```
