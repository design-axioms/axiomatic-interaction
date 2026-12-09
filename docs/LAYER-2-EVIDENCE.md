# Axiomatic Pillar 3 — Layer 2 Physical-Device Qualification Evidence Ledger

**Package:** `@design-axioms/interaction`  
**Protocol:** [`docs/LAYER-2-PROTOCOL.md`](./LAYER-2-PROTOCOL.md)  
**Test Rig:** [`layer2/`](../layer2/index.html) (`pnpm layer2:serve`)

> **Epistemic Policy:** Every applicable platform×station cell starts explicitly marked **`[Unverified / Gap]`** until a human tester executes the Layer 2 rig on physical hardware and records the exported Markdown report below. Impossible or out-of-scope platform×station pairings (e.g., Xbox + IME, Android + iOS Switch Control) are marked **`N/A`** so the 5 active platforms can reach 100% completion. Automated Chromium/Firefox/WebKit Playwright suites qualify **Layer 1a/1b only** and never upgrade cells in this table.

---

## 1. Platform Qualification Summary Matrix

| Platform / AT Profile (Primary Browser) | `T-HERO-SMOKE` | `T-AT-STATUS` | `T-CLOSE-REQ` | `T-SPATIAL-NAV` | `T-IME-COMPOSE` | `T-SWITCH-SCAN` | `T-HASH-FOCUS` | Overall Status | Last Verified |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **macOS VoiceOver** (Safari) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/5) | — |
| **iOS / iPadOS** (Safari VO + Switch Control) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/5) | — |
| **Android** (Chrome TalkBack + Back + Gboard) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Xbox Console** (Microsoft Edge D-pad + A/B) | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Windows PC** (Edge + NVDA) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Apple Vision Pro / visionOS** (Safari eye gaze + pinch) | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | **`[Unverified / Gap — hardware pending]`** | — |

> **Why certain cells are `N/A`:**
> - `T-SPATIAL-NAV` tests Xbox Edge gamepad ray-casting (not applicable to touch/desktop screen-reader sessions).
> - `T-SWITCH-SCAN` tests physical iOS/iPadOS Switch Control item grouping.
> - `T-IME-COMPOSE` tests physical keyboard CJK/dead-key composition (`Escape`/`k`/`/` during `isComposing`); iOS/Android soft keyboards lack an Escape key (their OSK-first dismissal is tested inside `T-HERO-SMOKE` and `T-CLOSE-REQ`), Xbox has no CJK desktop IME workflow, and desktop IME is required once (macOS primary; Windows optional).
> - `T-AT-STATUS` tests screen-reader speech announcements (`N/A` on Xbox Edge).

---

## 2. Recorded Session Reports

Paste Markdown reports copied from the Layer 2 rig (**Copy Markdown**) or saved via **Save Report to Host Mac** (`layer2/reports/<timestamp>-<platform>.md`) under the matching platform section below.

### macOS VoiceOver

_No physical session recorded yet (`[Unverified / Gap]`)._

### iOS / iPadOS

_No physical session recorded yet (`[Unverified / Gap]`)._

### Android

_No physical session recorded yet (`[Unverified / Gap]`)._

### Xbox Edge

_No physical session recorded yet (`[Unverified / Gap]`)._

### Windows NVDA

_No physical session recorded yet (`[Unverified / Gap]`)._

### Apple Vision Pro / visionOS

**`[Unverified / Gap — hardware pending]`** — Do not fill in from desktop or simulator proxies.
