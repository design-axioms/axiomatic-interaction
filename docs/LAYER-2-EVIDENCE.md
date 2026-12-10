# Axiomatic Pillar 3 — Layer 2 Qualification Evidence Ledger

**Package:** `@design-axioms/interaction`  
**Protocol:** [`docs/LAYER-2-PROTOCOL.md`](./LAYER-2-PROTOCOL.md)  
**Test Rig:** [`layer2/`](../layer2/index.html) (`pnpm layer2:serve`)  
**Automated Layer 2 CI:** [`.github/workflows/layer2-desktop-at.yml`](../.github/workflows/layer2-desktop-at.yml), [`.github/workflows/layer2-android-back.yml`](../.github/workflows/layer2-android-back.yml), [`scripts/layer2-ci/`](../scripts/layer2-ci/)

> **Epistemic Policy:** This ledger keeps three verification layers strictly separate:
> 1. **Layer 1a/1b Playwright CI** ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) verifies Chromium, Firefox, and WebKit DOM/CSS/behavioral rules only and never upgrades Layer 2 cells.
> 2. **Automated Layer 2 CI** (Section 1 below) runs real assistive technology and emulator input pipelines (`Guidepup` NVDA, nightly `Guidepup` VoiceOver, Android Emulator API 36 `KEYCODE_BACK`) against `layer2/dist/` on GitHub Actions runners. It catches OS/AT integration regressions automatically, **but never upgrades cells in the Manual Physical Hardware Qualification matrix**.
> 3. **Manual Physical Hardware Qualification** (Section 2 below) starts every applicable platform×station cell across the 7 stations (`0. T-HERO-SMOKE` through `6. T-HASH-FOCUS`) as **`[Unverified / Gap]`** until a human tester runs the Layer 2 rig on physical hardware and records the exported Markdown report in Section 3. Out-of-scope pairings (e.g., Xbox + IME, Android + iOS Switch Control) are marked **`N/A`** so the 5 active physical platforms can reach 100% completion (`0 of 5` recorded so far); Apple Vision Pro / visionOS remains **`[Unverified / Gap — hardware pending]`**.

---

## 1. Automated Layer 2 CI (Hosted Runners & Emulators)

| Workflow / Job | Runner & Harness | Stations / Surfaces Verified | Trigger Cadence | CI Status (`main`) | Uploaded Artifact |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **[`layer2-desktop-at.yml`](../.github/workflows/layer2-desktop-at.yml)** → `nvda-windows` ([`nvda-smoke.ts`](../scripts/layer2-ci/nvda-smoke.ts)) | `windows-latest` + Guidepup NVDA + headed Chromium (`--force-renderer-accessibility`) | `0. T-HERO-SMOKE` (`Follow` toggle + Notes `<dialog>`), `1. T-AT-STATUS` (`Queue` tab + native `<input type="range">`), `2. T-CLOSE-REQ` (`<dialog>` + `[popover="auto"]`), `6. T-HASH-FOCUS` (`#l2-dest-good`) | PR, `push` to `main`, nightly `schedule`, `workflow_dispatch` | **Passing** (verified on `main` `07494f7`, 2026-12-10) | `layer2-nvda-speech-log` |
| **[`layer2-desktop-at.yml`](../.github/workflows/layer2-desktop-at.yml)** → `voiceover-macos` ([`voiceover-smoke.ts`](../scripts/layer2-ci/voiceover-smoke.ts)) | `macos-latest` + Guidepup VoiceOver + real Safari | `0. T-HERO-SMOKE` VoiceOver cursor traversal & speech capture | Nightly `schedule` (`17 6 * * *`) & `workflow_dispatch` only (skipped on PR/`push`) | **Configured (nightly)** — no scheduled/dispatched run recorded yet | `layer2-voiceover-speech-log` |
| **[`layer2-android-back.yml`](../.github/workflows/layer2-android-back.yml)** → `android-back` ([`android-back-smoke.ts`](../scripts/layer2-ci/android-back-smoke.ts)) | `ubuntu-latest` + Android Emulator API 36 (`pixel_6`, `google_apis`, `x86_64`) + Chrome via Playwright `_android` + `adb` `KEYCODE_BACK` | `2. T-CLOSE-REQ`: `native-<dialog>`, `native-[popover="auto"]`, `native-CloseWatcher`, plus negative control `negative-control-broken-div-modal` | PR, `push` to `main`, nightly `schedule`, `workflow_dispatch` | **Passing** (verified on `main` `07494f7`, 2026-12-10) | `layer2-android-back-report` |

> **Scope boundary for Automated Layer 2 CI:** Hosted CI runners do **not** verify human speech-cadence review, Windows Edge + NVDA Forced Colors, physical Android TalkBack + Gboard CJK IME, physical iOS/iPadOS VoiceOver + Switch Control, physical Xbox Edge D-pad/A/B firmware, or physical Apple Vision Pro gaze/pinch ergonomics. Those require physical-device execution in Section 2.

---

## 2. Manual Physical Hardware Qualification Matrix (`0 of 5` Active Platforms Recorded)

Covers all 7 stations (`0. T-HERO-SMOKE` through `6. T-HASH-FOCUS`) across the 5 active physical platforms (**`0 of 5` recorded**), plus Apple Vision Pro / visionOS (**hardware pending**):

| Platform / AT Profile (Primary Browser) | `0. T-HERO-SMOKE` | `1. T-AT-STATUS` | `2. T-CLOSE-REQ` | `3. T-SPATIAL-NAV` | `4. T-IME-COMPOSE` | `5. T-SWITCH-SCAN` | `6. T-HASH-FOCUS` | Overall Status | Last Verified |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **macOS VoiceOver** (Safari) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/5) | — |
| **iOS / iPadOS** (Safari VO + Switch Control) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/5) | — |
| **Android** (Chrome TalkBack + Back + Gboard) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Xbox Console** (Microsoft Edge D-pad + A/B) | `[Unverified / Gap]` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Windows PC** (Edge + NVDA) | `[Unverified / Gap]` | `[Unverified / Gap]` | `[Unverified / Gap]` | `N/A` | `N/A` | `N/A` | `[Unverified / Gap]` | `[Unverified / Gap]` (0/4) | — |
| **Apple Vision Pro / visionOS** (Safari eye gaze + pinch) | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | `[Unverified / Gap — hardware pending]` | **`[Unverified / Gap — hardware pending]`** | — |

> **Why certain cells are `N/A`:**
> - `3. T-SPATIAL-NAV` tests Xbox Edge gamepad ray-casting (not applicable to touch/desktop screen-reader sessions).
> - `5. T-SWITCH-SCAN` tests physical iOS/iPadOS Switch Control item grouping.
> - `4. T-IME-COMPOSE` tests physical keyboard CJK/dead-key composition (`Escape`/`k`/`/` during `isComposing`); iOS/Android soft keyboards lack an Escape key (their OSK-first dismissal is tested inside `0. T-HERO-SMOKE` and `2. T-CLOSE-REQ`), Xbox has no CJK desktop IME workflow, and desktop IME is required once (macOS primary; Windows optional).
> - `1. T-AT-STATUS` tests screen-reader speech announcements (`N/A` on Xbox Edge).

---

## 3. Recorded Physical-Device Session Reports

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
