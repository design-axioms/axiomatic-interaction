# Axiomatic Pillar 3 — Layer 2 Physical-Device Qualification Protocol

**Scope:** Real-hardware and live assistive-technology verification for [`@design-axioms/interaction`](../packages/interaction/README.md).  
**Companion Rig:** [`layer2/`](../layer2/index.html) (standalone static bundle built to `layer2/dist/`).  
**Evidence Ledger:** [`docs/LAYER-2-EVIDENCE.md`](./LAYER-2-EVIDENCE.md).

Layer 1a (read-only static DOM/CSS/geometry inspection) and Layer 1b (automated Playwright probes) deliberately cannot verify live screen-reader speech cadence, physical console firmware close requests, hardware Switch Control grouping, or mobile CJK IME composition boundaries. This runbook defines the repeatable **Layer 2** qualification pass across five physical target platforms (one primary browser pairing per platform).

> **Apple Vision Pro / visionOS:** **`[Unverified / Gap — hardware pending]`**. Spatial eye-gaze dwell, pinch separation comfort (`60pt` / `16pt` HIG guidance), and visionOS Safari `:hover` / `CloseWatcher` behavior are **not** claimed until executed on physical visionOS hardware.

---

## 0. 10-Minute Prioritized Smoke Pass per Device

Run these four checks in order of evidence value (~10 minutes per device, single primary browser per platform). Every device starts with **Station 0 (`T-HERO-SMOKE`)**, then runs its highest-signal hardware check:

| Priority | Platform (Primary Browser) | 10-Minute Smoke Sequence | Key Falsifiable Checks |
| :---: | :--- | :--- | :--- |
| **1** | **Xbox Console** (Microsoft Edge) | `T-HERO-SMOKE` → `T-CLOSE-REQ` (fresh load!) → `T-SPATIAL-NAV` → `T-HASH-FOCUS` | **First observation:** note what the D-pad does by default (cursor vs. spatial focus; press **View** / toggle cursor mode if Edge opens in cursor mode). Verify **B** dismisses native `<dialog>`, `<dialog>` with `<textarea>` (OSK first, dialog second), `[popover="auto"]`, and `CloseWatcher Sheet`, while **Broken `<div>` Modal** fails to dismiss on **B** (or navigates back). |
| **2** | **Android** (Chrome + TalkBack + Gboard) | `T-HERO-SMOKE` → `T-CLOSE-REQ` (fresh load!) → `T-AT-STATUS` (range + speech) → `T-IME-COMPOSE` (Gboard CJK) → `T-HASH-FOCUS` | Verify system **Back** dismisses `<dialog>`, `<dialog>` with `<textarea>` (OSK on press 1, dialog on press 2), `[popover="auto"]`, and native `CloseWatcher Sheet`, whereas **Broken `<div>` Modal** fails on Back — and verify Back still navigates when nothing is open. Verify TalkBack adjusts native `<input type="range">` controls (and `-`/`+` fallback buttons), speaks expected utterances, and Gboard Japanese/Pinyin composition advances `compositionstart/update/end` without firing shortcuts. |
| **3** | **iOS / iPadOS** (Safari + VoiceOver + Switch Control) | `T-HERO-SMOKE` → `T-CLOSE-REQ` → `T-AT-STATUS` (VO range swipe up/down + speech) → `T-IME-COMPOSE` (iOS Romaji/Pinyin) → `T-SWITCH-SCAN` → `T-HASH-FOCUS` | Verify **two-finger Z-scrub** dismisses native surfaces vs. **Broken `<div>` Modal** (note `CloseWatcher Sheet` has no synthetic Escape fallback so unsupported Safari reports honestly); verify VoiceOver swipe-up/down on native `<input type="range">` and `-`/`+` buttons; verify iOS CJK composition commits cleanly; verify Switch Control item grouping on matched Semantic vs. Flat controls. |
| **4** | **macOS** (Safari + VoiceOver) | `T-HERO-SMOKE` → `T-AT-STATUS` (VO Caption Panel) → `T-CLOSE-REQ` → `T-IME-COMPOSE` (Japanese/Pinyin or `Option+e`) → `T-HASH-FOCUS` (VO) | Compare VoiceOver Caption Panel output against **Expected Utterances**; verify CJK/dead-key `isComposing` blocks `Escape`/`k`/`/` without dismissing the banner (desktop IME is required once — macOS primary, Windows optional). |
| **5** | **Windows PC** (Edge + NVDA) | `T-HERO-SMOKE` → `T-AT-STATUS` (NVDA Speech Viewer) → `T-CLOSE-REQ` → `T-HASH-FOCUS` (NVDA) | Compare NVDA Speech Viewer output against **Expected Utterances**; optionally test Forced Colors (Aquatic/Desert theme) to verify focus vs. selection contrast. |

### Station 0 (`T-HERO-SMOKE`) 5-Step Script (All Devices)

1. Activate **Follow** and confirm state announces/toggles cleanly while keeping the `"Follow"` name intact.
2. Adjust **Card width** via slider drag/swipe/arrows AND via `-20px` / `+20px` single-pointer step buttons; verify the card resizes smoothly.
3. Activate **Jump to `#session`** and confirm focus lands visibly on `#hero-session`.
4. Activate **Open Notes**, confirm focus enters the autofocused `<textarea>` (type a few characters on touch/Xbox to raise the OSK).
5. Issue the platform **CloseRequest** (Xbox **B**, Android **Back**, iOS VO **Z-scrub**, or **Escape**): confirm OSK dismisses first (where applicable), then the dialog closes and focus returns to **Open Notes**.

---

## 1. Launching the Qualification Rig & Host Write-Back

From `/Users/wycats/Code/Axiomatic/interaction/`:

```bash
pnpm layer2:serve
```

`layer2:serve` builds `layer2/dist/` (`index.html`, `styles.css`, `rig.js`) and starts a zero-cache HTTP server bound to `0.0.0.0:4339` (override with `PORT=4400` or `node layer2/serve.ts --port 4400`). It prints:

- `http://127.0.0.1:4339/` — for local macOS testing
- `http://<LAN-IPv4>:4339/` — for iOS/iPadOS, Android, Xbox Edge, and Windows PC on the same local network
- `POST /api/report` — host write-back endpoint saving submitted reports straight to `layer2/reports/<timestamp>-<platform>.{md,json}` (gitignored)

Alternatively, `layer2/dist/` is a self-contained static directory deployable to any HTTPS host when testing `[SecureContext]` APIs outside a LAN.

---

## 2. Standard Recording Workflow (All Platforms)

1. Open the rig URL on the target device. (For `T-CLOSE-REQ`, reload the page fresh before opening any overlay so in-page hash navigation does not confound Back / B history behavior.)
2. In the **Target Platform / AT Profile** bar, select the active platform and fill in **Device / OS / Browser Build Notes** (for example, `Xbox Series X, Edge 132`). Verdicts, notes, and UTC observation timestamps are stored **per platform profile** in `localStorage` so switching profiles starts a clean ledger.
3. Execute the stations applicable to that platform. Watch the **Live Telemetry** panel for `activeElement`, raw key events, `CloseRequest` channel, IME flags, and `:focus` / `:focus-visible` state.
4. For each station, mark **`Pass`**, **`Fail`**, **`Blocked`**, or **`N/A`** (for stations that do not apply on the target device) and fill in the structured provenance fields (**OS & Version**, **Browser**, **Browser Version**, **Assistive Tech**, **AT Version**, **Build SHA**) plus concise physical observations (including actual heard utterances for `T-AT-STATUS`).
5. Tap **Save Report to Host Mac** (ideal on Xbox Edge, iOS, and Android — writes directly to `layer2/reports/<timestamp>-<platform>.md` and `.json` on the Mac running `pnpm layer2:serve`) OR click **Copy Markdown**.
6. Transfer the saved Markdown block into [`docs/LAYER-2-EVIDENCE.md`](./LAYER-2-EVIDENCE.md) and update the summary matrix row.

---

## 3. Station Pass Criteria Reference

| Station | Primary Rules | What Must Hold on Physical Hardware |
| :--- | :--- | :--- |
| **`T-HERO-SMOKE`** | `semantic-controls-and-toggles`, `native-close-request`, `focus-survives-close`, `pointer-drag-parity`, `hash-target-visible` | Flagship Investigation card replica: `Follow` stable toggle, native `<input type="range">` `Width` + `-`/`+` step parity, `#hero-session` visible arrival, and Notes `<dialog>` with autofocused `<textarea>` (OSK-first dismiss + focus return). |
| **`T-AT-STATUS`** | `focus-survives-close`, `pointer-drag-parity` | Roving tabs, move-the-neighbour + `aria-disabled` reorder, and native `<input type="range">` + `-25 ms`/`+25 ms` update the debounced polite `role="status"` region cleanly. Heard speech matches the station's **Expected Utterances** without clipping labels or dropping focus. |
| **`T-CLOSE-REQ`** | `native-close-request`, `focus-survives-close` | Native `<dialog>`, `<dialog>` with `<textarea>`, `[popover="auto"]`, and native `CloseWatcher` (with **no** synthetic Escape fallback) close on platform close gesture (Xbox `B`, Android Back, iOS VO Z-scrub, Escape) where supported, while **Broken `<div>` Modal (Escape keydown only)** serves as the negative control. With **Hide trigger while open** checked, focus lands on **Fallback Focus Target**; clicking another control to light-dismiss `[popover="auto"]` yields without stealing focus back. Verify Back still navigates when nothing is open. |
| **`T-SPATIAL-NAV`** | `no-nested-interactive`, `target-size-minimum` | Roving tabs, adjacent non-overlapping `Open ↗` siblings, and `More ▾` popover (which clears inline `aria-selected` when picking an overflow file) are independently reachable via Xbox D-pad ray-casting; raw key readout distinguishes spatial nav from JS Arrow roving. |
| **`T-IME-COMPOSE`** | `pointer-drag-parity` | During desktop or mobile CJK/dead-key composition (`isComposing === true` / `keyCode === 229`), `Escape`, `Arrow`, `k`, and `/` operate on the IME candidate window without firing shortcuts or dismissing the armed banner. On iOS Romaji/Pinyin and Android Gboard CJK, verify `compositionstart`/`compositionupdate`/`compositionend` fire cleanly and candidate commitment does not trigger shortcuts. |
| **`T-SWITCH-SCAN`** | `focus-survives-close`, `target-size-minimum` | Matched button controls in **Semantic Regions Mode** (`<nav>`, `<section aria-labelledby>`, `<article aria-labelledby>`) vs. **Flat `<div>` Soup Mode** isolate Region grouping in iOS Switch Control (with Item Grouping ON). Moving `Step 2` up to position 1 keeps focus right on `Move Step 2 up` (`aria-disabled="true"`) instead of dropping to `document.body`. |
| **`T-HASH-FOCUS`** | `hash-target-visible` | Activating `#l2-dest-good` via touch, screen reader, or Xbox **A** lands focus with a visible arrival indicator (`:target` + `:focus`); record actual focus, ring visibility, viewport landing, and AT reading position compared against `#l2-dest-visible-only` (`:focus-visible`-only). (Desktop mouse-click engine parity belongs in Layer 1b Playwright.) |

---

## 4. Platform-Specific Runbooks

### 4.1 macOS VoiceOver (Primary: Safari)

- **Enable VoiceOver:** `Cmd + F5` (or Touch ID triple-press). Enable the **VoiceOver Caption Panel** (VoiceOver Utility → Visuals → Show caption panel) to capture heard utterances verbatim. Note in Device Notes whether Safari Settings → Advanced → **"Press Tab to highlight each item on a webpage"** is ON or OFF.
- **Key Gestures:** `VO + Right` / `VO + Left` to navigate; `VO + Space` to activate; `Escape` to dismiss; `VO + U` rotor check.
- **Stations to Run:** `T-HERO-SMOKE`, `T-AT-STATUS`, `T-CLOSE-REQ`, `T-IME-COMPOSE` (Japanese Romaji / Pinyin or `Option + e` dead-key), `T-HASH-FOCUS` (VoiceOver activation).
- **Expected Utterances (`T-AT-STATUS`):**
  - Tab switch to `Queue`: `"Queue, selected, tab, 2 of 3"` → `"Selected 'Queue' view. Focus confirmed on 'Queue' tab."`
  - `Move Beta up`: `"Moved 'Beta' to position 1 of 3."` (VO cursor stays in Beta row)
  - `Cadence window` (`ArrowRight` from 250 ms): `"275 milliseconds"` → `"Cadence window set to 275 milliseconds (keyboard)."`

### 4.2 iOS / iPadOS (Primary: Safari + VoiceOver + Switch Control)

- **VoiceOver Setup:** Settings → Accessibility → VoiceOver. Swipe right/left to navigate; double-tap to activate; **swipe up/down** on focused `role="slider"` (`#hero-width-slider`, `#vo-adjust-slider`) to test touch screen-reader adjustment (also verify `-`/`+` single-pointer step buttons); **two-finger Z-scrub** for native CloseRequest.
- **Stations to Run (VoiceOver):** `T-HERO-SMOKE`, `T-AT-STATUS` (slider + expected utterances), `T-CLOSE-REQ` (all native surfaces + `<textarea>` dialog OSK-first dismiss + **Broken `<div>` Modal** negative control), `T-HASH-FOCUS` (touch tap + VO double-tap).
- **Switch Control Setup:** Settings → Accessibility → Switch Control → **Item Grouping ON**; record exact scan mode (Auto vs. Manual) in Device Notes.
- **Station to Run (Switch Control):** `T-SWITCH-SCAN` — compare group highlights & step counts between **Semantic Regions Mode** and **Flat `<div>` Soup Mode** (identical button count in both modes), then trigger `Move Step 2 up` and confirm focus hands off to `Down`.
- **Mobile CJK IME (`T-IME-COMPOSE`):** Enable iOS Japanese Romaji or Simplified Pinyin keyboard, type into `#ime-input`, tap a candidate word, and verify `compositionstart`/`compositionupdate`/`compositionend` advance cleanly without firing `/` or `k` shortcuts (note: touch keyboards lack an Escape key; OSK dismissal is exercised via the `<textarea>` dialog in `T-HERO-SMOKE` and `T-CLOSE-REQ`).
- _Note:_ Mark `T-SPATIAL-NAV` as `N/A` on iOS/iPadOS.

### 4.3 Android (Primary: Chrome + TalkBack + Gboard)

- **TalkBack Setup:** Settings → Accessibility → TalkBack (or hold both Volume keys 3s). Swipe right/left to navigate; double-tap to activate; **swipe up/down** (or volume-key adjustment) on `role="slider"` plus `-`/`+` buttons; **system Back gesture** for CloseRequest.
- **Stations to Run:**
  - `T-HERO-SMOKE`: complete 5-step smoke pass, noting OSK dismissal on press 1 and dialog dismissal on press 2 in Notes.
  - `T-CLOSE-REQ` (**fresh page load!**): test `<dialog>`, `<dialog>` with `<textarea>`, `[popover="auto"]`, `CloseWatcher Sheet` (Chrome Android ships native `CloseWatcher`), and **Broken `<div>` Modal**. Also confirm Back navigates browser history normally when no overlay is open.
  - `T-AT-STATUS`: verify TalkBack speech against Expected Utterances and test both the slider and `-25 ms`/`+25 ms` buttons at `0 ms` vs. `250 ms` vs. `500 ms` debounce.
  - `T-IME-COMPOSE`: switch Gboard to Japanese or Pinyin, type into `#ime-input`, confirm `compositionstart`/`update`/`end` counters advance, tap a candidate to commit, and confirm OSK-first Back dismissal does not drop focus or fire shortcuts.
  - `T-HASH-FOCUS`: test touch tap (TalkBack off and TalkBack on).
- _Note:_ Mark `T-SPATIAL-NAV` and `T-SWITCH-SCAN` (iOS Switch Control) as `N/A` on Android.

### 4.4 Xbox Console (Primary: Microsoft Edge)

- **Cursor Mode vs. Focus Mode:** Open the LAN URL in Microsoft Edge on Xbox. **Record what the D-pad does by default as your first observation!** By default, Edge on Xbox may start in virtual-cursor mode (left stick moves a pointer); press the **View** button (two overlapping squares) or switch Edge's navigation mode to test D-pad / focus navigation if available, and explicitly note which mode was active in Device Notes.
- **Controller Mapping:** Directional move = **D-pad**; Activate = **A**; Platform CloseRequest = **B**.
- **Stations to Run:**
  - `T-HERO-SMOKE`: complete 5-step smoke pass; verify **B** dismisses OSK first and Notes `<dialog>` second.
  - `T-CLOSE-REQ` (**fresh page load!**): test `<dialog>`, `<dialog>` with `<textarea>`, `[popover="auto"]`, `CloseWatcher Sheet`, and **Broken `<div>` Modal**. Verify **B** dismisses native surfaces (without navigating history back), fails or navigates back on the broken `<div>` modal, and still navigates history when nothing is open.
  - `T-SPATIAL-NAV`: traverse tabs, adjacent `Open ↗` siblings, and `More ▾` popover; check `#spatial-key-readout` to note whether D-pad delivered `Arrow*` key events or pure browser ray-casting.
  - `T-HASH-FOCUS`: activate both links with **A** and verify visible focus ring legibility at 10-foot viewing distance.
- **Saving Evidence on Xbox:** Tap **Save Report to Host Mac** (`A`) to write the Markdown + JSON directly into `layer2/reports/` on the host Mac—no clipboard wrestling required!
- _Note:_ `T-AT-STATUS`, `T-IME-COMPOSE`, and `T-SWITCH-SCAN` are `N/A` on Xbox Edge.

### 4.5 Windows PC (Primary: Edge + NVDA)

- **Screen Reader Setup:** Launch NVDA (`Ctrl + Alt + N`) and open **Tools → Speech Viewer** to capture exact heard utterances. (Optional secondary check: Windows Settings → Accessibility → Contrast themes to verify Forced Colors focus vs. selection distinction.)
- **Stations to Run:**
  - `T-HERO-SMOKE`: complete 5-step smoke pass with NVDA.
  - `T-AT-STATUS`: Tab into `vo-tablist` (verify Focus Mode activates), arrow between tabs, reorder `Beta`, and adjust `Cadence window` (`0 ms` vs. `250 ms` vs. `500 ms`); compare NVDA Speech Viewer against Expected Utterances.
  - `T-CLOSE-REQ`: verify `<dialog>`, `<dialog>` with `<textarea>`, `[popover="auto"]`, `CloseWatcher Sheet`, and **Hide trigger while open** fallback return.
  - `T-HASH-FOCUS`: activate both links via NVDA / keyboard `Enter` and verify NVDA reading cursor moves cleanly to the destination heading.
- _Note:_ `T-SPATIAL-NAV` and `T-SWITCH-SCAN` are `N/A` on Windows PC; `T-IME-COMPOSE` is `N/A` when already verified on macOS (optional if testing Windows Japanese/Chinese IME via `Win + Space`).

### 4.6 Apple Vision Pro / visionOS

- **Status:** **`[Unverified / Gap — hardware pending]`**.
- **Planned Checks Once Hardware Is Available:**
  - `T-HERO-SMOKE` and `T-SPATIAL-NAV` eye-gaze dwell + pinch accuracy on adjacent `Open ↗` siblings (`I9` coarse `60pt` / `16pt` comfort).
  - visionOS Safari `CloseRequest` on `<dialog>`, `[popover="auto"]`, and `CloseWatcher` in `T-CLOSE-REQ`.
  - Look-to-focus + pinch on `T-HASH-FOCUS` destinations.
