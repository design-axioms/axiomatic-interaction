# Axiomatic Interaction (`@design-axioms/interaction`)

Pillar 3 of Axiomatic — **Web-Native Interaction Semantics**, independent peer to `@design-axioms/color` (Pillar 1) and `@design-axioms/layout` (Pillar 2).

## What Lives Here

- **[packages/interaction/](packages/interaction/README.md)** — `@design-axioms/interaction`:
  - **Zero-config, strictly non-invasive Layer 1a auditor** (`auditSnapshot`, `recoverTier1Kernel`, `computeTargetSeparation`, `computeHashDestinationAudit`, `computeSwitchScanStats`, `buildAgentYaml`, optional `validateTier2IR`) — never mutates DOM/ARIA/tabindex (`I10`), never overclaims `PASS` on unprobed runtime behavior (`"not-probed"`).
  - **Four narrow Baseline-gap shims** (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`) with zero runtime dependencies.
- **[bin/audit-url.ts](bin/audit-url.ts)** — Playwright CLI running strictly read-only Layer 1a snapshots by default, with opt-in `--probe` Layer 1b behavioral probes (`I2` `Q7` label-swap, `I3` close requests, `I4` explore-without-commit, `I5` resize survival, `I6` focus return).
- **[layer2/](layer2/index.html)** — Self-contained Layer 2 Physical-Device Qualification Rig (`pnpm layer2:serve`) dogfooding all four Pillar 3 shims and `auditSnapshot()` across 6 real-hardware stations (`T-VO-STATUS`, `T-CLOSE-REQ`, `T-SPATIAL-NAV`, `T-IME-COMPOSE`, `T-SWITCH-SCAN`, `T-HASH-FOCUS`).
- **[docs/LAYER-2-PROTOCOL.md](docs/LAYER-2-PROTOCOL.md)** & **[docs/LAYER-2-EVIDENCE.md](docs/LAYER-2-EVIDENCE.md)** — Physical-device runbook (macOS VoiceOver, iOS/iPadOS, Android, Xbox Edge, Windows NVDA) and structured Layer 2 qualification ledger (visionOS explicitly marked `[Unverified / Gap — hardware pending]`).
- **[docs/PILLAR-3-RFC.md](docs/PILLAR-3-RFC.md)** — Three-Pillar architectural RFC.
- **[docs/INTERACTION-IR.md](docs/INTERACTION-IR.md)** — Formal Tier 2 specification & schema appendix (`I1`–`I10`, `Q1`–`Q7`).
- **[docs/MODALITY-STUDY.md](docs/MODALITY-STUDY.md)** & **[docs/REAL-PAGE-AUDIT.md](docs/REAL-PAGE-AUDIT.md)** — Cross-projection empirical evidence & real-page audit record.

## Commands

```bash
pnpm install
pnpm verify          # typecheck + prettier check + build + Node unit tests
pnpm test:browser    # Playwright suite across Chromium, Firefox, WebKit
pnpm audit:url <url> # Layer 1a read-only audit (add --probe for Layer 1b)
pnpm layer2:build    # Build standalone static Layer 2 rig into layer2/dist/
pnpm layer2:serve    # Build and serve Layer 2 rig on 0.0.0.0:4339 (prints LAN URLs)
```
