# `@design-axioms/interaction`

Experimental: non-invasive Web-Native Interaction Semantics auditor (`I1`–`I10`) and four narrow Baseline-gap shims. Zero runtime dependencies; independent peer to `@design-axioms/color` and `@design-axioms/layout`.

## Authoring Model

Write standard Baseline 2026 HTML (`<a href>`, `<button>`, `<dialog>`, `popover="auto"`, `aria-pressed`, native landmarks) — no wrapper component or interaction DSL required.

### 1. Non-Invasive Auditor (`@design-axioms/interaction/auditor`)

```ts
import { auditSnapshot, validateTier2IR } from "@design-axioms/interaction/auditor";

const report = auditSnapshot(document.querySelector("main") ?? document.body);
// Behavioral invariants without runtime evidence explicitly report status: "not-probed".
```

### 2. Narrow Baseline-Gap Shims (`@design-axioms/interaction/shims`)

Import only the helpers needed for explicit Baseline 2026 gaps:

- `createReturnPolicy(steps, options?)` — ordered fallback focus recovery when an overlay outlives its trigger (`I6`).
- `watchCloseRequest(element, onClose, options?)` — unified `dialog` `cancel` + `popover` `toggle` + optional `CloseWatcher` + IME-guarded `Escape` (`I3`, `I7`).
- `installAdjust(element, config)` — `role="slider"` + pointer capture + `touch-action: none` + `Arrow`/`Shift`/`Home`/`End` parity (`Q4`, `I7`).
- `installReorder(listEl, config)` — discrete `Move Up`/`Move Down` buttons + optional pointer drag + `moveBefore` + boundary focus handoff + polite `StatusChannel` (`Q4`, `I6`, `I7`).

## License

Dual-licensed under `(MIT OR Apache-2.0)`.
