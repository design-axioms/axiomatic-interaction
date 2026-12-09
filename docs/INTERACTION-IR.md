# Axiomatic Pillar 3: Interaction IR — Tier 2 Intent, Tier 1 Web-Native Kernel & Lowering Contract

**Date:** 7 December 2026  
**Role:** Formal Tier 2 Specification & Schema Appendix to [PILLAR-3-RFC.md](PILLAR-3-RFC.md) (grounded in [MODALITY-STUDY.md](MODALITY-STUDY.md), [SPEC-MAP.md](SPEC-MAP.md), [COMPLETENESS-AUDIT.md](COMPLETENESS-AUDIT.md), [CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md), [FABLE-MODEL.md](../selection-platform-20261203/FABLE-MODEL.md), [REVIEW.md](../selection-platform-20261203/REVIEW.md), [selection-vs-focus.md](../../../color/docs/design/specs/selection-vs-focus.md), and [site/public/index.html](../../site/public/index.html)).

> **Specification Role vs. Runtime API (`Q1`):** Authoring in Pillar 3 is **HTML-first** with zero-config DOM auditing (`auditSnapshot`) and four narrow Baseline-gap shims (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`). The TypeScript interfaces and JSON Schema in this document serve as the formal Tier 2 vocabulary, static rule reference (`validateTier2IR`), and educational Intent Model inspector rather than a required runtime AST input for auditing real pages.

---

## 1. Fundamental Theorem & Two-Tier Architecture

### 1.1 The Fundamental Theorem of Pillar 3

$$
\text{Realization} = f(\text{Modality \& Surface Context},\; \text{Interaction Intent})
$$

Just as **Axiomatic Color** treats contrast across light/dark/hue/surface contexts as a mathematical constraint rather than a post-hoc audit, and **Axiomatic Layout** declares grouping and arrangement contracts rather than device breakpoints, **Axiomatic Interaction** declares *agency, state ownership, surface boundaries, and attention topology* rather than physical device scripts.

Empirical synthesis across all six canonical projections in [MODALITY-STUDY.md](MODALITY-STUDY.md) — **Desktop (Mouse + Keyboard)**, **Xbox / TV (Spatial Navigation + Gamepad)**, **Screen Readers & Assistive Tech**, **Touch + IME**, **visionOS (Gaze + Pinch)**, and **AI Browser Agents (AXTree / CDP / WebMCP)** — reveals that the web platform already operates a convergent abstract protocol, split across two distinct architectural tiers:

| Architectural Tier | Role | What Lives Here | Explicit Boundary |
| :--- | :--- | :--- | :--- |
| **Tier 2 — Pure Axiomatic Intent** | Authorial & relational semantic layer | Domain interaction state (`Selection`, `ToggleState`, `RangeValue`, `EditableText`, `Presence`), atomic agency (`Navigate`, `Invoke`, `Toggle`, `Choose`, `Adjust`, `Edit`, `AttachAction`), surfaces/scopes/attention channels (`Surface`, `NavigationScope`, `Interest`, `StatusChannel`), bounded policy rules, and typed Color/Layout seam contracts. | Expressible **without** naming `tabindex`, `keydown`, `aria-selected` vs. `aria-current`, `popover`, `CloseWatcher`, or `pointerdown`. |
| **Tier 1 — Web-Native Kernel** | Convergent de-facto platform protocol | The shared cross-projection kernel across WHATWG DOM/HTML, WAI-ARIA/Core-AAM/HTML-AAM/AccName, UI/Pointer/Input/Selection/EditContext Events, CSS Selectors/UI/Display/Anchor, and Open UI (`click` as `PointerEvent`, `command`/`commandfor`, `<dialog>`/`popover="auto"`/`CloseWatcher`/`inert`, `:focus-visible`, `aria-selected`/`aria-current`, `isComposing`, `touch-action`, `scroll-margin`, `AXTree`/WebMCP). | Serves as **both** the **forward lowering target** (+ narrow Baseline-2026 shims where gaps remain) **and** the **inverse observation recovery target** for auditors and agents. |

The division of labor mirrors [CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md):
- **Tier 1 (HTML + AAM + CSS + Events) owns physical modality projection:** activation synthesis (`click` / `InvokePattern` / `AXPress` / Xbox `A`), focus-ring heuristics (`:focus-visible`), close requests (`Escape` / Xbox `B` / Android Back / iOS `accessibilityPerformEscape()`), top-layer isolation (`inert`), gaze privacy on visionOS, and AXTree/spatial reachability.
- **Tier 2 (Pure Axiomatic Intent) declares semantic relationships:** who owns state, which atomic verbs exist, how surfaces and scopes constrain exploration vs. commitment, and how Color/Layout transitions preserve continuity.
- **Narrow Runtime JS owns only explicitly justified Baseline gaps:** shims where Baseline 2026 Tier 1 has `[Partial / Emerging]` or `[Platform Gap]` holes (e.g., `returnPolicy` when an invoker vanishes during resize, `CloseWatcher` fallback until Safari 27.3 ships stable, roving `tabindex` only when `"linear"` opt-in is declared without cross-browser `focusgroup`, or logical-ID focus handoff where `moveBefore()` is absent).

### 1.2 Why Closed Widget Archetypes Fail

A conventional design system captures interaction by shipping closed widget monoliths (`<Tabs>`, `<Dropdown>`, `<Select>`, `<ClickableCard>`). That breaks as soon as real composition requires two presentations of one relationship or auxiliary verbs inside a group.

The [Dec 3 source-explorer analysis](../selection-platform-20261203/FABLE-MODEL.md) and [owner synthesis](../selection-platform-20261203/REVIEW.md) establish this concretely:
- One ordered collection and one current file (`Selection`) are presented simultaneously by an inline tab row (partial, always-present) and a `More` overflow picker (complete, transient).
- Both choosers reflect and mutate the *same* `Selection`, yet use different native reflection vocabularies (`aria-selected` on tabs vs. `aria-current` on picker buttons) and different exploration policies.
- An `Open` action (`Navigate`) tracks the selected file and appears once beside it in each visible presentation without ever becoming a nested child of a `<button>` or `<option>` (`I1`).
- As the container widens past a fit boundary, `More` disappears while the open picker, its anchor alignment to the persistent row, and its focused choice survive (`I5`, `I6`).

No closed `<Tabs>` or customizable `<select>` primitive covers that composition without breaking native semantics. Splitting **Tier 2 Pure Axiomatic Intent** from **Tier 1 Web-Native Kernel** lets authors declare the invariants once while lowering cleanly across all six modalities.

---

## 2. Complete Migration Table (Zero Silent Loss)

Every primitive, invariant, lowering row, stress test, open question, and subsystem across prior `INTERACTION-IR.md`, [SPEC-MAP.md](SPEC-MAP.md) §3.3, and [COMPLETENESS-AUDIT.md](COMPLETENESS-AUDIT.md) §3.1–§3.10 is accounted for below:

| Legacy Source & Item | Destination in This Document | Reconciliation & Updates |
| :--- | :--- | :--- |
| Prior `INTERACTION-IR.md` §1 (Theorem & Closed Widget Critique) | **§1** (Fundamental Theorem & Two-Tier Architecture) | Preserved in full; reorganized into Tier 2 (Pure Axiomatic Intent) ↔ Tier 1 (Web-Native Kernel). |
| Prior §2 Layer A (`Selection`, `ToggleState`, `RangeValue`, `EditableText`, `Presence`) | **§3.1** (Tier 2 — Domain Interaction State) | Formalized in provisional TS/JSON IR; `Selection` encodes zero-fit readout policy (`FABLE-MODEL.md` / `REVIEW.md`); `EditableText` binds IME `isComposing` & `EditContext`. |
| Prior §2 Layer B (`Navigate`, `Invoke`, `Toggle`, `Choose`, `Adjust`, `Edit`, `AttachAction`) | **§3.2** (Tier 2 — Atomic Agency) | Formalized in TS/JSON IR; `Adjust` encodes WCAG 2.5.7 continuous + discrete step parity (`Q4`); `AttachAction` explicitly tracks adjacent-sibling vs. `aria-actions` (`w3c/aria#1805`). |
| Prior §2 Layer C (`Surface`, `NavigationScope`, `Interest`, `StatusChannel`) | **§3.3** (Tier 2 — Surfaces, Scopes & Attention Topology) | `NavigationScope` is structurally scoped inside a `Surface` discriminated union (`"inline" \| "ephemeral" \| "modal" \| "hint"`) with safe defaults (`"sequential"`, `"explicit"`), allowing `"linear"` + `"explicit"` inside overlays (for menus/listboxes/modal toolbars), statically forbidding `"follow-focus"` inside transient overlays, and keeping `REVIEW.md` focus-redirection priority on `returnPolicy`. |
| Prior §2 Layer D (Color & Layout Seams) | **§4** (Independent Adoptability & Typed Cross-Pillar Seam Contracts) | Elevated to standalone-adoptable abstract `ColorSeamContract` (`selection-vs-focus.md` + `forced-colors`) and `LayoutSeamContract` (`moveBefore()`, anchor independence from disappearing `More`, zero-fit readout, `reading-flow`, `scroll-margin`). |
| Prior §3 Invariants (`I1`–`I10`) | **§7** (The Ten Interaction Invariants `I1`–`I10`) | Updated across all 6 projections (adding Touch `touch-action`/IME/`VirtualKeyboard`, visionOS gaze privacy/no-`:hover`/60pt spacing, AI CDP AXTree/WebMCP); `I4` aligns static prohibition on `"follow-focus"` in overlays; `I8` binds `selection-vs-focus.md` + `forced-colors`; `I10` + Auditor columns separate Layer 1 Browser-Tree vs. Layer 2 Real-Device verification. |
| Prior §4 Lowering Matrix (11 rows) + Overlay Anchoring | **§5.2 & §5.3** (Tier 1 Lowering Matrix — 12 Canonical Rows + Supplemental Subsystem Rows) | All 11 prior rows preserved plus explicit **Row 12: Overlay Anchoring** (`anchor()`, `anchor-scope`, `flip-block`, `position-anchor`, `position-visibility`). Every row adds an explicit **Lossy Seam / Fidelity Loss** column, reconciled Baseline dates from [MODALITY-STUDY.md](MODALITY-STUDY.md), and 6-projection notes. |
| Prior §5 Stress Tests 1–3 | **§8** (Three Worked 6-Projection Stress Tests) | Case 1 (`Row+More+Picker+Open`), Case 2 (`site/public/index.html` with full `site.ts`/`site.css` hydration, `<select>` controls, `#follow` AccName-vs-`aria-pressed` seam, `#grip` `::before` ring & `touch-action: none`, `:target` `display:none`→`block` cross-engine findings, `hashchange` close, `checkVisibility()` `returnPolicy`, `forced-colors`), and Case 3 (Clickable Card) all expanded to 6 projections. |
| Prior §6 Open Questions (`Q1`–`Q5`) | **§9** (Reconciled Decisions & Remaining Open Questions) | `Q1` settled via Dual-Use (§6); `Q3` settled via bounded defaults + persistent-inline opt-in (§3.3); `Q2`, `Q4`, and `Q5` updated with [MODALITY-STUDY.md](MODALITY-STUDY.md) findings. |
| `SPEC-MAP.md` §3.3 sketch (`Action`, `ChoiceGroup`, `Disclosure`, `CompositeScope`, `Interest`) | **§2** (here) & **§3** | `Action` → `Navigate` / `Invoke` / `AttachAction`; `ChoiceGroup` → `Selection` + `NavigationScope` + `Choose`; `Disclosure` → `Presence` + `Surface`; `CompositeScope` → `NavigationScope`; `Interest` → `InterestChannel` (`Interest`). |
| `COMPLETENESS-AUDIT.md` §3.1–§3.10 subsystems | **§5.1–§5.3** (Tier 1 Kernel & Lowering Matrix) | §3.1 Xbox/TV spatial nav (Rows 4, 5, 9, 11); §3.2 Shadow DOM `delegatesFocus`/`::part():focus-visible`/`ElementInternals`/`referenceTarget` (Supplemental Row S3); §3.3 VirtualKeyboard & IME `isComposing` (Supplemental Row S1); §3.4 Rich editing/`Selection`/`EditContext` (Supplemental Row S1); §3.5 Focus scrolling/`scroll-margin`/`focus({ focusVisible })` (Row 11); §3.6 `accesskey`/`aria-keyshortcuts` (Supplemental Row S4); §3.7 `touch-action`/`pointercancel`/DnD parity (Supplemental Row S2); §3.8 Screen-reader Browse vs. Focus mode/`aria-live` (Rows 5, 11 & `I7`/`I8`); §3.9 `Gamepad`/`WebHID` boundary (`I7` & §5.1); §3.10 `hidden="until-found"` & `moveBefore()` (Rows 8, 10). |

---

## 3. Tier 2 — Pure Axiomatic Intent & Provisional IR Schema

Tier 2 models **what the interaction means** independently of DOM tags, ARIA strings, or pointer/key choreography.

### 3.1 Domain Interaction State

Domain state is owned by the application/component model and **outlives any single visual presentation or responsive width transition (`I5`)**:

| Primitive | Semantic Responsibility & Parameters | What It Does *Not* Own |
| :--- | :--- | :--- |
| **`Selection(cardinality, required, zeroFitReadout)`** | Authoritative chosen value(s): `cardinality: "single" \| "multiple"`, `required: boolean`, `zeroFitReadout` invariant (`"visible-caption-and-action" \| "inline-bounded-member"`). Exposes a single mutation channel (`choose(item)`). | Which surface renders the choices, whether items fit inline, or whether focus moves on commit. |
| **`ToggleState(value)`** | Binary or tri-state boolean (`boolean \| "mixed"`). | Whether rendered as a checkbox, toggle button (`aria-pressed`), or switch — or how AccName stays stable across state flips. |
| **`RangeValue(min, max, step, coarseStep?, value, valueText?)`** | Bounded numeric/ordinal value with fine/coarse step increments and optional human-readable text (`aria-valuetext`). | Whether driven by pointer drag, `Arrow` keys, Xbox bumpers/triggers, or AT `AXIncrement`/`AXDecrement`. |
| **`EditableText(mode, hints)`** | Text/IME editing domain: `mode: "single-line" \| "multiline" \| "plaintext" \| "rich"`, plus platform hints (`inputmode`, `enterkeyhint`, `autocomplete`, `autocapitalize`). Lowering/auditing guarantees IME `isComposing` protection. | Keystroke-by-keystroke interception; consumes semantic edits via `beforeinput`/`input` (`inputType`) and respects IME `isComposing`. |
| **`Presence(open)`** | Whether a disclosed `Surface` is open or closed (`boolean`), independent of `Selection` and layout overflow fit. | Width-driven inline visibility (a tab fitting in a row is layout; a picker being open is `Presence`). |

#### Zero-Fit Value Visibility Invariant ([FABLE-MODEL.md](../selection-platform-20261203/FABLE-MODEL.md) / [REVIEW.md](../selection-platform-20261203/REVIEW.md))
When a required single `Selection` is presented by an adaptive inline surface whose inline items are all overflowed (zero-fit), **the current chosen value and any attached primary action (`Open`) must remain visibly rendered and programmatically identifiable without requiring the user to open the overflow chooser**. Hiding the chosen value inside a generically labeled `"More files"` trigger's `aria-describedby` alone fails visual, Xbox/TV, and Touch users.

### 3.2 Atomic Agency (Indivisible Targets)

Each primary primitive compiles to **exactly one primary interactive stop (`I1`)** targeted uniformly across mouse `click`, keyboard `Enter`/`Space`, Xbox `A`, Voice Control `"click ..."`, UIA `InvokePattern`/`SelectionItemPattern`/`TogglePattern`, VoiceOver `AXPress`, Touch tap, visionOS pinch, and AI AXTree invocation:

| Primitive | Semantic Verb & Contract | Tier 1 Lowering Target & AAM Role |
| :--- | :--- | :--- |
| **`Navigate(destination, relation?, accessibleName)`** | Move to a URL, route, or in-page destination (`"external" \| "in-page-destination"`). Preserves link inspection, open-in-new-tab, and history semantics. | `<a href>` (`link`). |
| **`Invoke(effectOrCommand, accessibleName)`** | Execute an action or declarative command without claiming link destination semantics. | `<button type="button">` or `<button command="..." commandfor="...">` (`button`). |
| **`Toggle(stateRef, accessibleName)`** | Flip or cycle a `ToggleState` with **semantic state reflection** rather than destructive AccName mutation (see Stress Test 2 `#follow`; lowered to `<input type="checkbox">`, switch, or `<button aria-pressed>` in §5.2). | `<input type="checkbox">` (`checkbox` / `switch`) or `<button aria-pressed>` (`button`). |
| **`Choose(selectionRef, itemId, accessibleName)`** | Represent a candidate item in a `Selection`; reflects whether `itemId` is current in the host surface's native vocabulary and requests `choose(itemId)` according to the enclosing `NavigationScope`. | `<button aria-current>`, `role="tab"` (`aria-selected`), `<option>`, or `<input type="radio">`. |
| **`Adjust(rangeRef, accessibleName, supportsContinuousPointer)`** | Step or set a `RangeValue`. Lowering/auditing guarantees **WCAG 2.5.7 modality parity**: even when `supportsContinuousPointer` is true, discrete keyboard/button/AT step increments are always supported. | `<input type="range">` or `role="slider"` / `role="spinbutton"` with `aria-value*` + `touch-action: none` (if vertical/horizontal drag). |
| **`Edit(textRef, accessibleName)`** | Text/IME entry stop. Suspends single-key document shortcuts while focused or while `isComposing === true`. | `<input>`, `<textarea>`, `contenteditable="plaintext-only"`, or `EditContext`. |
| **`AttachAction(hostItemId, action)`** | Auxiliary/secondary action bound to an item (e.g., `Open` beside a file tab, `Delete` on a list row) without nesting inside the primary target (`I1`). | **Adjacent sibling** in DOM + reading order (`[Baseline Widely]`), or `aria-actions` once portable beyond Chromium (§5.2). |

### 3.3 Surfaces, Scopes, Attention Channels & Bounded Policy Rules

Surfaces and scopes govern **reachability, containment, exploration vs. commitment, and non-activating feedback**.

#### Normative Bounded Policy Rules
1. **Safe Defaults (`I4`):** Every `NavigationScope` defaults to `topology: "sequential"` (`Tab` order) and `commitPolicy: "explicit"` (moving focus explores candidates without mutating domain `Selection`).
2. **Live `follow-focus` Opt-In on Persistent Inline Surfaces Only (`Surface(kind: "inline")`)**: `commitPolicy: "follow-focus"` (live selection on focus movement) is permitted **only** when the enclosing `Surface` has `kind: "inline"`.
3. **Bounded Rules for Transient Overlays (`Surface(kind: "ephemeral" | "modal")`)**:
   - `topology: "linear"` (1D arrow / D-pad traversal, e.g., menus, listboxes, or modal toolbars) **and** `"2d-grid"` **ARE** permitted inside `"ephemeral"` and `"modal"` overlays when paired with `commitPolicy: "explicit"` *(note: hybrid scopes that mix `AttachAction` siblings like the `More` picker still prefer `"sequential"` because non-member siblings split a `focusgroup` into segments per [FABLE-MODEL.md](../selection-platform-20261203/FABLE-MODEL.md))*.
   - `commitPolicy: "follow-focus"` is **statically forbidden** inside `"ephemeral"` and `"modal"` overlays (regardless of `topology`). Exploring options in an overlay must never commit `Selection` or dismiss the overlay without explicit activation (`I4`).
4. **Static Prohibition in Hint Surfaces (`Surface(kind: "hint")`)**: Lightweight non-focus-stealing tips (`popover="hint"` where supported) **MUST NOT** hold required controls, interactive `NavigationScope`s, or `"follow-focus"` state (enforced structurally by the type/schema rather than a literal boolean field).
5. **Structural Scoping & Type-Level Guarantees:** In the declarative IR, `NavigationScope` is **structurally nested inside** the `Surface` discriminated union (keyed by `kind`), never attached by loose string reference, so both TypeScript and JSON Schema reject illegal combinations at compile/validation time. Cross-cutting rules (IME `isComposing` protection, discrete `Adjust` parity, `Interest` never gating core agency, `StatusChannel` never stealing focus, and `returnPolicy` yielding to deliberate app focus redirection) are **guarantees of the IR types themselves**, not ceremonial booleans authors must write.
6. **`returnPolicy` & Application Focus Priority ([REVIEW.md](../selection-platform-20261203/REVIEW.md)):** Every `"ephemeral"` and `"modal"` surface declares an ordered fallback chain `[invokerIfConnected, currentSelectionControl, stableContainerFallback]` and inherently yields to any explicit application focus handoff (e.g., navigating into a newly created item or focusing a `:target` region).

### 3.4 Provisional Declarative TypeScript IR Framing

*(Verified cleanly with `tsc --noEmit --strict` including all `@ts-expect-error` negative rejections.)*

```typescript
// PROVISIONAL DECLARATIVE IR FRAMING — final public API spelling remains open.

export type BrandedId<Tag extends string> = string & { readonly __brand: Tag };
export type SelectionId = BrandedId<"Selection">;
export type ToggleId = BrandedId<"ToggleState">;
export type RangeId = BrandedId<"RangeValue">;
export type OrderId = BrandedId<"Order">;
export type TextId = BrandedId<"EditableText">;
export type PresenceId = BrandedId<"Presence">;
export type SurfaceId = BrandedId<"Surface">;
export type ScopeId = BrandedId<"NavigationScope">;
export type RegionId = BrandedId<"Region">;

// --- Domain Interaction State ---
export interface SelectionStateSpec {
  readonly kind: "Selection";
  readonly id: SelectionId;
  readonly cardinality: "single" | "multiple";
  readonly required: boolean;
  readonly zeroFitReadout: "visible-caption-and-action" | "inline-bounded-member";
}

export interface ToggleStateSpec {
  readonly kind: "ToggleState";
  readonly id: ToggleId;
  readonly value: boolean | "mixed";
}

export interface RangeValueSpec {
  readonly kind: "RangeValue";
  readonly id: RangeId;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly coarseStep?: number;
  readonly value: number;
  readonly valueText?: string;
}

export interface EditableTextSpec {
  readonly kind: "EditableText";
  readonly id: TextId;
  readonly mode: "single-line" | "multiline" | "plaintext" | "rich";
  readonly hints?: {
    readonly inputmode?: "text" | "decimal" | "numeric" | "tel" | "search" | "email" | "url" | "none";
    readonly enterkeyhint?: "enter" | "done" | "go" | "next" | "previous" | "search" | "send";
    readonly autocomplete?: string;
    readonly autocapitalize?: "none" | "sentences" | "words" | "characters";
  };
}

export interface PresenceSpec {
  readonly kind: "Presence";
  readonly id: PresenceId;
  readonly open: boolean;
}

export interface OrderStateSpec {
  readonly kind: "Order";
  readonly id: OrderId;
  readonly itemIds: readonly string[];
}

export type DomainInteractionState =
  | SelectionStateSpec
  | ToggleStateSpec
  | RangeValueSpec
  | OrderStateSpec
  | EditableTextSpec
  | PresenceSpec;

// --- Atomic Agency (Indivisible Targets, I1) ---
export interface NavigateIntent {
  readonly kind: "Navigate";
  readonly destination: string;
  readonly relation?: "external" | "in-page-destination";
  readonly accessibleName: string;
}

export interface InvokeIntent {
  readonly kind: "Invoke";
  readonly effectOrCommand: string;
  readonly accessibleName: string;
}

// Q7: Toggle MUST keep a stable accessibleName + semantic pressed/checked reflection;
// label-swapping verbs (e.g. "Follow" <-> "Unfollow" without aria-pressed) are InvokeIntent.
export interface ToggleIntent {
  readonly kind: "Toggle";
  readonly stateRef: ToggleId;
  readonly accessibleName: string;
}

export interface ChooseIntent {
  readonly kind: "Choose";
  readonly selectionRef: SelectionId;
  readonly itemId: string;
  readonly accessibleName: string;
}

export interface AdjustIntent {
  readonly kind: "Adjust";
  readonly rangeRef: RangeId;
  readonly accessibleName: string;
  readonly supportsContinuousPointer: boolean; // discrete step parity is guaranteed by the Adjust contract
}

// Q4: Reorder is a first-class Tier 2 primitive canonically lowered via discrete Move Up / Move Down
// buttons + optional pointer-capture drag + moveBefore + boundary focus preservation + StatusChannel.
export interface ReorderIntent {
  readonly kind: "Reorder";
  readonly orderRef: OrderId;
  readonly itemId: string;
  readonly accessibleName: string;
  readonly supportsPointerDrag: boolean;
}

export interface EditIntent {
  readonly kind: "Edit";
  readonly textRef: TextId;
  readonly accessibleName: string;
}

export type PrimaryAtomicAgency =
  | NavigateIntent
  | InvokeIntent
  | ToggleIntent
  | ChooseIntent
  | AdjustIntent
  | ReorderIntent
  | EditIntent;

export interface AttachActionIntent {
  readonly kind: "AttachAction";
  readonly hostItemId: string;
  readonly action: NavigateIntent | InvokeIntent | ToggleIntent;
}

// --- Surfaces, Bounded NavigationScopes & Attention Channels ---
export type ReturnFallbackStep =
  | { readonly kind: "invokerIfConnected"; readonly targetId: string }
  | { readonly kind: "currentSelectionControl"; readonly selectionRef: SelectionId; readonly surfaceId?: SurfaceId }
  | { readonly kind: "stableContainerFallback"; readonly targetId: string };

export interface ReturnPolicy {
  // Always yields to explicit application focus redirection (REVIEW.md)
  readonly fallbackChain: readonly [ReturnFallbackStep, ...ReturnFallbackStep[]];
}

export type SurfaceEntryPolicy =
  | { readonly kind: "autofocus"; readonly targetId: string }
  | { readonly kind: "currentSelection"; readonly selectionRef: SelectionId }
  | { readonly kind: "container" };

export type ClosePolicy = "closerequest" | "explicit-only";

export interface NavigationScopeBase {
  readonly id: ScopeId;
  readonly wrap: boolean;
  readonly memory: boolean;
  readonly members: readonly (PrimaryAtomicAgency | AttachActionIntent)[];
}

// Permitted ONLY inside persistent "inline" surfaces
export interface InlineNavigationScope extends NavigationScopeBase {
  readonly topology?: "sequential" | "linear" | "2d-grid"; // defaults to "sequential"
  readonly commitPolicy?: "explicit" | "follow-focus"; // defaults to "explicit"
}

// Permitted inside transient overlays ("ephemeral" | "modal"):
// Allows "linear" (menus/listboxes/toolbars) & "2d-grid", but statically FORBIDS commitPolicy: "follow-focus"
export interface OverlayNavigationScope extends NavigationScopeBase {
  readonly topology?: "sequential" | "linear" | "2d-grid"; // defaults to "sequential"
  readonly commitPolicy?: "explicit"; // defaults to "explicit"
}

export interface InlineSurface {
  readonly kind: "inline";
  readonly id: SurfaceId;
  readonly scopes: readonly InlineNavigationScope[];
}

export interface EphemeralSurface {
  readonly kind: "ephemeral";
  readonly id: SurfaceId;
  readonly presenceRef: PresenceId;
  readonly entry: SurfaceEntryPolicy;
  readonly returnPolicy: ReturnPolicy;
  readonly closePolicy: ClosePolicy;
  readonly scopes: readonly OverlayNavigationScope[];
}

export interface ModalSurface {
  readonly kind: "modal";
  readonly id: SurfaceId;
  readonly presenceRef: PresenceId;
  readonly entry: SurfaceEntryPolicy;
  readonly returnPolicy: ReturnPolicy;
  readonly closePolicy: ClosePolicy;
  readonly scopes: readonly OverlayNavigationScope[];
}

// Hint surfaces statically FORBID interactive scopes, required controls, and follow-focus.
export interface HintSurface {
  readonly kind: "hint";
  readonly id: SurfaceId;
  readonly triggerId: string;
  readonly scopes?: never;
  readonly nonInteractiveSummary: string;
}

export type Surface = InlineSurface | EphemeralSurface | ModalSurface | HintSurface;

export interface InterestChannel {
  readonly kind: "Interest";
  readonly triggerId: string;
  readonly hintSurface: HintSurface;
}

export interface StatusChannel {
  readonly kind: "StatusChannel";
  readonly id: string;
  readonly politeness: "polite" | "assertive";
  readonly channelKind: "status" | "alert";
}

// Q6: Coarse Region grouping auto-inferred by the inverse auditor from native landmarks/containers
// (used by Switch Control group scanning, AT rotor jumps, and Xbox spatial containment).
export interface RegionSpec {
  readonly kind: "Region";
  readonly id: RegionId;
  readonly role: "navigation" | "region" | "article" | "section" | "tablist";
  readonly accessibleName: string;
  readonly scopeIds: readonly ScopeId[];
}

export interface InteractionSurfaceGraph {
  readonly states: readonly DomainInteractionState[];
  readonly surfaces: readonly Surface[];
  readonly regions?: readonly RegionSpec[];
  readonly statusChannels?: readonly StatusChannel[];
}
```

**Static Prohibition & Bounded Overlay Examples (Checked by `tsc --noEmit --strict`):**
```typescript
const presId = "pickerOpen" as PresenceId;

// Valid: "linear" arrow traversal with "explicit" commit inside a modal menu/listbox
export const validLinearMenuInModal: Surface = {
  kind: "modal",
  id: "CommandMenu" as SurfaceId,
  presenceRef: presId,
  entry: { kind: "container" },
  returnPolicy: {
    fallbackChain: [{ kind: "stableContainerFallback", targetId: "row" }],
  },
  closePolicy: "closerequest",
  scopes: [
    {
      id: "menu-scope" as ScopeId,
      topology: "linear",
      commitPolicy: "explicit",
      wrap: true,
      memory: false,
      members: [],
    },
  ],
};

// @ts-expect-error — "follow-focus" is statically forbidden inside "ephemeral" overlays
export const invalidFollowFocusInEphemeral: Surface = {
  kind: "ephemeral",
  id: "BadPicker" as SurfaceId,
  presenceRef: presId,
  entry: { kind: "container" },
  returnPolicy: {
    fallbackChain: [{ kind: "stableContainerFallback", targetId: "row" }],
  },
  closePolicy: "closerequest",
  scopes: [
    {
      id: "bad-scope-1" as ScopeId,
      topology: "sequential",
      commitPolicy: "follow-focus",
      wrap: false,
      memory: false,
      members: [],
    },
  ],
};

// @ts-expect-error — "follow-focus" is statically forbidden even with "2d-grid" inside "modal"
export const invalidFollowFocusIn2DModal: Surface = {
  kind: "modal",
  id: "BadModal2D" as SurfaceId,
  presenceRef: presId,
  entry: { kind: "container" },
  returnPolicy: {
    fallbackChain: [{ kind: "stableContainerFallback", targetId: "row" }],
  },
  closePolicy: "closerequest",
  scopes: [
    {
      id: "bad-scope-3" as ScopeId,
      topology: "2d-grid",
      commitPolicy: "follow-focus",
      wrap: false,
      memory: false,
      members: [],
    },
  ],
};

// @ts-expect-error — "hint" surfaces statically forbid interactive NavigationScopes
export const invalidInteractiveScopeInHint: Surface = {
  kind: "hint",
  id: "BadHint" as SurfaceId,
  triggerId: "info-btn",
  scopes: [{ id: "bad-hint-scope" as ScopeId, wrap: false, memory: false, members: [] }],
  nonInteractiveSummary: "Keyboard shortcut: Cmd+K",
};
```

### 3.5 Provisional Declarative JSON Schema (Draft 2020-12 Framing)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://axioms.design/schemas/provisional/interaction-surface.v0.json",
  "title": "Provisional Axiomatic Surface & Bounded NavigationScope Schema",
  "oneOf": [
    { "$ref": "#/$defs/InlineSurface" },
    { "$ref": "#/$defs/EphemeralSurface" },
    { "$ref": "#/$defs/ModalSurface" },
    { "$ref": "#/$defs/HintSurface" }
  ],
  "unevaluatedProperties": false,
  "$defs": {
    "EntryPolicy": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind", "targetId"],
          "properties": {
            "kind": { "type": "string", "const": "autofocus" },
            "targetId": { "type": "string", "minLength": 1 }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind", "selectionRef"],
          "properties": {
            "kind": { "type": "string", "const": "currentSelection" },
            "selectionRef": { "type": "string", "minLength": 1 }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind"],
          "properties": {
            "kind": { "type": "string", "const": "container" }
          }
        }
      ]
    },
    "ReturnFallbackStep": {
      "oneOf": [
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind", "targetId"],
          "properties": {
            "kind": { "type": "string", "const": "invokerIfConnected" },
            "targetId": { "type": "string", "minLength": 1 }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind", "selectionRef"],
          "properties": {
            "kind": { "type": "string", "const": "currentSelectionControl" },
            "selectionRef": { "type": "string", "minLength": 1 },
            "surfaceId": { "type": "string", "minLength": 1 }
          }
        },
        {
          "type": "object",
          "additionalProperties": false,
          "required": ["kind", "targetId"],
          "properties": {
            "kind": { "type": "string", "const": "stableContainerFallback" },
            "targetId": { "type": "string", "minLength": 1 }
          }
        }
      ]
    },
    "ReturnPolicy": {
      "type": "object",
      "additionalProperties": false,
      "required": ["fallbackChain"],
      "properties": {
        "fallbackChain": {
          "type": "array",
          "minItems": 1,
          "items": { "$ref": "#/$defs/ReturnFallbackStep" }
        }
      }
    },
    "NavigateMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "destination", "accessibleName"],
      "properties": {
        "kind": { "type": "string", "const": "Navigate" },
        "destination": { "type": "string" },
        "relation": { "type": "string", "enum": ["external", "in-page-destination"] },
        "accessibleName": { "type": "string", "minLength": 1 }
      }
    },
    "InvokeMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "effectOrCommand", "accessibleName"],
      "properties": {
        "kind": { "type": "string", "const": "Invoke" },
        "effectOrCommand": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 }
      }
    },
    "ToggleMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "stateRef", "accessibleName"],
      "properties": {
        "kind": { "type": "string", "const": "Toggle" },
        "stateRef": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 }
      }
    },
    "ChooseMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "selectionRef", "itemId", "accessibleName"],
      "properties": {
        "kind": { "type": "string", "const": "Choose" },
        "selectionRef": { "type": "string", "minLength": 1 },
        "itemId": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 }
      }
    },
    "AdjustMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "rangeRef", "accessibleName", "supportsContinuousPointer"],
      "properties": {
        "kind": { "type": "string", "const": "Adjust" },
        "rangeRef": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 },
        "supportsContinuousPointer": { "type": "boolean" }
      }
    },
    "ReorderMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "orderRef", "itemId", "accessibleName", "supportsPointerDrag"],
      "properties": {
        "kind": { "type": "string", "const": "Reorder" },
        "orderRef": { "type": "string", "minLength": 1 },
        "itemId": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 },
        "supportsPointerDrag": { "type": "boolean" }
      }
    },
    "Region": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "id", "role", "accessibleName", "scopeIds"],
      "properties": {
        "kind": { "type": "string", "const": "Region" },
        "id": { "type": "string", "minLength": 1 },
        "role": { "type": "string", "enum": ["navigation", "region", "article", "section", "tablist"] },
        "accessibleName": { "type": "string", "minLength": 1 },
        "scopeIds": { "type": "array", "items": { "type": "string", "minLength": 1 } }
      }
    },
    "EditMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "textRef", "accessibleName"],
      "properties": {
        "kind": { "type": "string", "const": "Edit" },
        "textRef": { "type": "string", "minLength": 1 },
        "accessibleName": { "type": "string", "minLength": 1 }
      }
    },
    "AttachActionMember": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "hostItemId", "action"],
      "properties": {
        "kind": { "type": "string", "const": "AttachAction" },
        "hostItemId": { "type": "string", "minLength": 1 },
        "action": {
          "oneOf": [
            { "$ref": "#/$defs/NavigateMember" },
            { "$ref": "#/$defs/InvokeMember" },
            { "$ref": "#/$defs/ToggleMember" }
          ]
        }
      }
    },
    "MemberRef": {
      "oneOf": [
        { "$ref": "#/$defs/NavigateMember" },
        { "$ref": "#/$defs/InvokeMember" },
        { "$ref": "#/$defs/ToggleMember" },
        { "$ref": "#/$defs/ChooseMember" },
        { "$ref": "#/$defs/AdjustMember" },
        { "$ref": "#/$defs/ReorderMember" },
        { "$ref": "#/$defs/EditMember" },
        { "$ref": "#/$defs/AttachActionMember" }
      ]
    },
    "InlineNavigationScope": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "wrap", "memory", "members"],
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "topology": { "type": "string", "enum": ["sequential", "linear", "2d-grid"], "default": "sequential" },
        "commitPolicy": { "type": "string", "enum": ["explicit", "follow-focus"], "default": "explicit" },
        "wrap": { "type": "boolean" },
        "memory": { "type": "boolean" },
        "members": { "type": "array", "items": { "$ref": "#/$defs/MemberRef" } }
      }
    },
    "OverlayNavigationScope": {
      "type": "object",
      "additionalProperties": false,
      "required": ["id", "wrap", "memory", "members"],
      "properties": {
        "id": { "type": "string", "minLength": 1 },
        "topology": { "type": "string", "enum": ["sequential", "linear", "2d-grid"], "default": "sequential" },
        "commitPolicy": { "type": "string", "const": "explicit", "default": "explicit" },
        "wrap": { "type": "boolean" },
        "memory": { "type": "boolean" },
        "members": { "type": "array", "items": { "$ref": "#/$defs/MemberRef" } }
      }
    },
    "InlineSurface": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "id", "scopes"],
      "properties": {
        "kind": { "type": "string", "const": "inline" },
        "id": { "type": "string", "minLength": 1 },
        "entry": { "$ref": "#/$defs/EntryPolicy" },
        "returnPolicy": { "$ref": "#/$defs/ReturnPolicy" },
        "scopes": { "type": "array", "items": { "$ref": "#/$defs/InlineNavigationScope" } }
      }
    },
    "EphemeralSurface": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "id", "presenceRef", "entry", "returnPolicy", "closePolicy", "scopes"],
      "properties": {
        "kind": { "type": "string", "const": "ephemeral" },
        "id": { "type": "string", "minLength": 1 },
        "presenceRef": { "type": "string", "minLength": 1 },
        "entry": { "$ref": "#/$defs/EntryPolicy" },
        "returnPolicy": { "$ref": "#/$defs/ReturnPolicy" },
        "closePolicy": { "type": "string", "enum": ["closerequest", "explicit-only"] },
        "scopes": { "type": "array", "items": { "$ref": "#/$defs/OverlayNavigationScope" } }
      }
    },
    "ModalSurface": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "id", "presenceRef", "entry", "returnPolicy", "closePolicy", "scopes"],
      "properties": {
        "kind": { "type": "string", "const": "modal" },
        "id": { "type": "string", "minLength": 1 },
        "presenceRef": { "type": "string", "minLength": 1 },
        "entry": { "$ref": "#/$defs/EntryPolicy" },
        "returnPolicy": { "$ref": "#/$defs/ReturnPolicy" },
        "closePolicy": { "type": "string", "enum": ["closerequest", "explicit-only"] },
        "scopes": { "type": "array", "items": { "$ref": "#/$defs/OverlayNavigationScope" } }
      }
    },
    "HintSurface": {
      "type": "object",
      "additionalProperties": false,
      "required": ["kind", "id", "triggerId", "nonInteractiveSummary"],
      "properties": {
        "kind": { "type": "string", "const": "hint" },
        "id": { "type": "string", "minLength": 1 },
        "triggerId": { "type": "string", "minLength": 1 },
        "nonInteractiveSummary": { "type": "string", "minLength": 1 }
      },
      "not": {
        "anyOf": [
          { "required": ["scopes"] },
          { "required": ["members"] },
          { "required": ["commitPolicy"] }
        ]
      }
    }
  }
}
```

---

## 4. Independent Adoptability & Typed Cross-Pillar Seam Contracts

Mirroring [CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md) (Axiom 6: *primitive CSS and the coordinator must run on a bare page without importing the guide's editor, inspector, or resizer*), **Pillar 3 is independently adoptable** on plain semantic HTML and CSS without importing `@design-axioms/color` or `@design-axioms/layout`. When composed with Pillars 1 and 2, the composition passes through explicit, typed seam contracts rather than ad-hoc style/DOM coupling.

### 4.1 Pillar 1 (Color) ↔ Pillar 3 Seam (`ColorSeamContract`)

Grounded in [selection-vs-focus.md](../../../color/docs/design/specs/selection-vs-focus.md) and `I8`:
- **Interaction Attention (`focus`) vs. Inspection/Reference Attention (`highlight` / `selection`):**
  - `Focus` (`:focus-visible`, token `focus.ring`, default Brand hue `250`) is ephemeral and OS/browser-modality-mediated.
  - `Selection` (`--highlight-ring-color`, `--highlight-surface-color`, default Highlight hue `320`, solver-verified APCA contrast) is persistent and application-managed. Tabbing through controls must never erase or look identical to the currently selected item (`selection-vs-focus.md`), and on visionOS the OS-rendered gaze highlight must stay visually distinct from persistent selection surfaces.
  - `Interest` and `StatusChannel` must never impersonate `focus.ring` or `highlight.*`.
- **High Contrast / Forced Colors (`@media (forced-colors: active)`):**
  - Custom brand/highlight hues yield automatically to CSS system color keywords: `currentColor` / `Highlight` for focus outlines (`outline: 2px solid currentColor`), `SelectedItem` / `SelectedItemText` for selected state, and `ButtonText` / `CanvasText` for borders (as verified in `site/src/site.css` lines 345–353).

```typescript
// Abstract cross-pillar contract — Color's concrete CSS tokens (e.g. focus.ring hue 250,
// highlight hue 320, :focus-visible, forced-colors keywords) belong in Tier 1 lowering.
export interface ColorSeamContract {
  readonly pillar: "color";
  readonly focusChannel: "ua-ephemeral-focus";
  readonly selectionChannel: "persistent-selection-highlight";
  readonly forcedColorsSupported: true;
}
```

### 4.2 Pillar 2 (Layout) ↔ Pillar 3 Seam (`LayoutSeamContract`)

Grounded in [CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md), [FABLE-MODEL.md](../selection-platform-20261203/FABLE-MODEL.md), and [REVIEW.md](../selection-platform-20261203/REVIEW.md):
- **Reflow / Overflow Continuity:** Layout switches (`Switcher` row ↔ column, `More` inline ↔ overflow) preserve `Selection`, `Presence`, and active `Focus` using `ParentNode.moveBefore()` where supported or deterministic logical-ID focus handoff.
- **`More` / Picker Anchor Survival:** Ephemeral pickers anchor to a persistent container/row via CSS Anchor Positioning (`anchor-name`, `position-anchor`, `anchor()`, `anchor-scope`, `flip-block`) rather than anchoring to a disappearing trigger like `More` ([REVIEW.md](../selection-platform-20261203/REVIEW.md)).
- **Zero-Fit Value Readout:** When overflow leaves zero inline items visible, the layout seam keeps a visible current-value readout (and any attached `Open` link) present without opening the picker.
- **Reading-Order & Viewport Protection:** DOM order or CSS `reading-flow` aligns with `NavigationScope` traversal (`I9`), and `scroll-margin` / `scroll-padding` (plus `env(keyboard-inset-*)` where `VirtualKeyboard` overlays content) keeps focused controls unobscured (WCAG 2.4.11).

```typescript
export interface LayoutSeamContract {
  readonly pillar: "layout";
  readonly overflowMode?: "panel-layout-managed" | "parking-host-presence";
  readonly reflowContinuity: {
    readonly preservesDomainState: readonly (SelectionId | PresenceId | OrderId)[];
    readonly mechanism: "moveBefore-with-logical-id-fallback";
    readonly inlineZeroFitReadout: "visible-caption-and-action" | "inline-bounded-member";
  };
  readonly overlayAnchoring: {
    readonly anchorTargetKind: "persistent-container-or-row";
    readonly decoupledFromDisappearingTrigger: boolean;
  };
  readonly readingOrderFaithfulness: {
    readonly mode: "dom-order" | "css-reading-flow";
  };
  readonly targetSeparation?: {
    readonly hardFloor: "no-overlap-and-wcag-24px";
    readonly coarseAdvisory: "visionos-60pt-16pt";
  };
  readonly viewportProtection: {
    readonly preventsFocusObscuration: boolean;
    readonly handlesVirtualKeyboardInset: boolean;
  };
}
```

---

## 5. Tier 1 — Web-Native Kernel & Auditable Lossy Lowering Seams

### 5.1 What the 6-Projection Kernel Converges On ([MODALITY-STUDY.md](MODALITY-STUDY.md))

Across all six canonical projections in [MODALITY-STUDY.md](MODALITY-STUDY.md), the web's convergent **Tier 1 Web-Native Kernel** consists of six verified pillars:
1. **Universal Abstract Activation (`click` as `PointerEvent` + `command`/`commandfor`):** `<a href>`, `<button>`, `<input>`, `<summary>`, and `command`/`commandfor` (`[Baseline Newly]` `2025-12-12`) unify Mouse `click`, Keyboard `Enter`/`Space`, Xbox `A`, UIA `InvokePattern`, VoiceOver `AXPress`, Voice Control `"click"`, Touch tap, visionOS pinch, and AI AXTree invocation.
2. **Non-Nested Single-Stop Atomicity (`I1`):** Every projection—DOM activation targeting, Xbox D-pad cone search, Core-AAM one-pattern-per-node, Switch Control scanning, visionOS `60pt` gaze hit separation, and Playwright `ariaSnapshot()`—requires **one primary interactive stop per node**.
3. **Top-Layer Surfaces, `inert`, & Close Requests:** `<dialog>.showModal()` (`[Baseline Widely]`), `popover="auto"` (per-key `2024-04-16` → `[Baseline Widely]` `2026-10-16`; aggregate `2025-01-27` `[Baseline Newly]` via iOS 18.3 light-dismiss fix), `:open` (`[Baseline Newly]` `2026-05-11`), `inert` (`[Baseline Widely]`), and `CloseWatcher` / `<dialog closedby>` (`[Partial / Emerging]`, shipped Chrome/FF, Safari 27.3 Beta) project desktop `Escape`, Xbox `B`, Android Back, and iOS `accessibilityPerformEscape()`.
4. **Separated Attention, Exploration & Reflection Channels:** `:focus-visible` (`[Baseline Widely]`), `focus({ focusVisible })` (FF 104+, Safari 18.4+, Chrome 145+), `aria-selected` vs. `aria-current`, `<select>` explore-then-commit, `aria-live` (`StatusChannel`), and visionOS OS-isolated gaze highlighting keep ephemeral focus, persistent selection, and announcements distinct.
5. **Layout Continuity, Viewport Protection & Touch/IME Hygiene:** `scroll-margin`/`scroll-padding` (`[Baseline Widely]`), `touch-action`/`pointercancel`/`setPointerCapture()` (`[Baseline Widely]`), `isComposing` + `beforeinput` (`[Baseline Widely]`), and Anchor Positioning (`anchor()`, `anchor-scope`, `flip-block` `2026-01-13`, `position-anchor` `2026-09-14` `[Baseline Newly]`).
6. **Declarative Machine & Tool Surface:** CDP `Accessibility.getFullAXTree`, Playwright `ariaSnapshot()`, `hidden="until-found"` (`[Partial / Emerging]`), and experimental **WebMCP** (`document.modelContext` — noting Chrome `<=149` `navigator.modelContext` deprecation/removal in Chrome `150+` and `Promise`-returning `registerTool()` from Chrome `151+` — plus `<form toolname>`, `[Partial / Emerging]` behind `#enable-webmcp-testing`) project page intent to AI agents.

### 5.2 Core Lowering & Lossy Seam Matrix (12 Canonical Rows)

Every place where Tier 2 intent cannot lower losslessly to Baseline 2026 Tier 1 is surfaced below as an **explicit, auditable lossy seam** with its narrow shim (under [CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md) Axioms 3 & 7 and `I10`), retiring spec, 6-projection behavior, and auditor signal.

| # | Tier 2 IR Construct | Tier 1 Native Baseline Lowering (Dec 2026) | Explicit Lossy Seam / Fidelity Loss | Narrow Runtime Shim Today (Only Where Justified) | Spec That Retires the Shim | 6-Projection Notes (Incl. P4–P6) | Auditor Violation Signal |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **`Navigate` / `Invoke` / `Toggle`** | `<a href>`, `<button>`, `command`/`commandfor` **`[Baseline Newly]`** (`2025-12-12`; `request-close` Chrome 139+), `<input type="checkbox">`, `<button aria-pressed>` **`[Baseline Widely]`** | `click` (`PointerEvent`) overloads `Invoke`, `Toggle`, and `Choose`; mutating `textContent` on a `Toggle` button instead of `aria-pressed` breaks stable node identity in AXTree; macOS WebKit does not focus clicked buttons and skips `<a>`/`<button>` in default `Tab` mode. | None for core invocation; enforce `aria-pressed` / checkbox state over label mutation. | — *(Baseline; `aria-pressed` `[Baseline Widely]`)* | **P4:** Tap synthesizes `click`. **P5:** Pinch commits `click`. **P6:** `ariaSnapshot()` & CDP match stable `(role, name)` + `pressed` state. | Non-button clickable element, nested target (`I1`), `pointerdown`-only action (`I2`), or label-mutating toggle without `pressed`/`checked`. |
| **2** | **`Surface("modal")`** | `<dialog>.showModal()`, `inert`, `autofocus`, `:modal` **`[Baseline Widely]`**, `:open` **`[Baseline Newly]`** (`2026-05-11`) | `<dialog closedby>` (`any \| closerequest \| none`) is **`[Partial / Emerging]`** (Chrome 134+, FF 141+, Safari 27.3 Beta — unshipped in Safari 27.2 stable); `showModal()` default return-focus breaks if trigger unmounts during resize. | Optional backdrop-click shim where `closedby` is unsupported; `returnPolicy` fallback check + `hashchange` close when host view hides. | `<dialog closedby>` cross-browser Baseline | **P4:** `isComposing` guard avoids closing on IME `Escape`. **P5:** Spatial sheet presentation. **P6:** `inert` prunes background from AXTree. | Background nodes remain tabbable/in AXTree (`I6`), or closing drops focus to `<body>`. |
| **3** | **`Surface("ephemeral")`** | `popover="auto"`, `popovertarget` (per-key `2024-04-16` → **`[Baseline Widely]`** `2026-10-16`; aggregate **`[Baseline Newly]`** `2025-01-27` w/ iOS 18.3 light-dismiss fix), `:popover-open`, `:open` (`2026-05-11`) | Native popover focus return targets the pre-open `activeElement`, dropping focus to `<body>` if an adaptive trigger (`More`) disappears on resize; `popover` carries zero `Selection` state. | Explicit `returnPolicy` fallback hook (`invokerIfConnected` → `currentSelectionControl` → `stableContainerFallback`), yielding to app focus redirection. | App-informed `returnPolicy` remains an application seam (`I6`) | **P4:** Light-dismiss outside tap works reliably post-iOS 18.3. **P5:** Pinch outside dismisses (`[Unverified / Gap]` exact visionOS details). **P6:** Pruned when closed. | Close request drops focus to `<body>` after resize (`I6`), or selection mutates on mere open/focus (`I4`). |
| **4** | **Custom Close Request** | `<dialog>` / `popover="auto"` native dismissal; `CloseWatcher` **`[Partial / Emerging]`** (Chrome 126+, FF 149+, Safari 27.3 Beta) | Custom non-`<dialog>`/`non-popover` surfaces cannot intercept Xbox `B`, Android Back, or iOS Z-scrub without `CloseWatcher`; Safari 27.2 stable lacks `CloseWatcher`. | Feature-detect `window.CloseWatcher`; fall back to `Escape` listener (guarded by `!event.isComposing`) + visible explicit Close button. | `CloseWatcher` cross-browser Baseline | **P2:** Xbox `B`. **P3:** VoiceOver `accessibilityPerformEscape()`. **P4:** Android Back + IME `Escape` guard (`isComposing`). | Custom overlay ignores `CloseWatcher` / Xbox `B` / AT escape or cancels mid-IME (`I3`, `I7`). |
| **5** | **`NavigationScope`** (`sequential` default vs. `"linear"` / inline-only `follow-focus`) | Standard focusable controls + `aria-selected` / `aria-current` **`[Baseline Widely]`**; `focusgroup` **`[Partial / Emerging]`** (Chrome/Edge 150+ only) | Cross-browser HTML lacks declarative arrow traversal (`focusgroup` is Chromium-only), so `"linear"` scopes lose arrow/D-pad grouping without JS; `"follow-focus"` inside transient overlays causes accidental commits (`I4`), and mixing `AttachAction` siblings into a `focusgroup` splits the group into segments. | **Default (`"sequential"` + `"explicit"`): zero JS.** Roving `tabindex` + `Arrow` coordinator *only* when `"linear"` is explicitly opted into (e.g., inline tab rows or pure overlay menus/listboxes, guarded by `isComposing`). | `focusgroup` / `scoped focusgroup` (`[Partial / Emerging]`) | **P2:** D-pad may skip `tabindex="-1"` roving items in some XY focus heuristics. **P4/P5:** Touch & gaze treat each visible button as independent hit box (`60pt` spacing on visionOS). **P6:** AXTree lists all items. | Overlay uses `follow-focus` (`I4`), or `Tab` skips all items without arrow support. |
| **6** | **`AttachAction`** (`Open`, `Delete`, row actions) | Adjacent sibling `<a href>` / `<button>` in DOM + CSS layout grouping (`I1`) **`[Baseline Widely]`** | Without portable `aria-actions` (`w3c/aria#1805` open PR; Chromium 151+ `ariaActionsElements` only), auxiliary actions must sit as adjacent DOM siblings—adding extra linear `Tab`/swipe stops and separating them from `<option>`/`tab` containers. | None for sibling placement; keep DOM reading order faithful (`I9`) and ensure unambiguous AccName (e.g., `"Open index.ts"` or context association). | `aria-actions` (`w3c/aria#1805`, `[Partial / Emerging]`) | **P2/P4/P5:** Adjacent sibling guarantees independent D-pad box, touch tap target, and `60pt` gaze target. **P6:** Distinct `link`/`button` node in `ariaSnapshot()`. | Action nested inside `<button>`, `<a>`, or `<option>` (`I1`), or duplicate unlabeled `"Open"` links in AXTree. |
| **7** | **`Interest` & `Surface("hint")`** | Focusable trigger / explicit disclosure **`[Baseline Widely]`**; `popover="hint"` **`[Partial / Emerging]`** (Chrome 151+, FF 153+, Safari 27.3 Beta); `interestfor` **`[Partial / Emerging]`** (Chrome 142–149+ only) | `interestfor` is absent in Firefox and Safari (touch/device-independence concerns); **eye gaze on visionOS never exposes `:hover` or `pointermove` to web content**, and Touch has no hover channel (`hover: none`). | Non-critical hover/focus dwell timer with `CloseWatcher`/`Escape` dismissal; never gate required controls or `NavigationScope`s in `hint`. | `interestfor` + `popover="hint"` cross-browser Baseline | **P4 (`hover: none`):** Hover tooltips stick or fail. **P5 (visionOS):** `:hover` / continuous gaze hidden for privacy! **P6:** Hint text must not hold required workflow nodes. | Task-critical action gated behind `:hover` / `interestfor`, or interactive `NavigationScope` placed inside `"hint"` (`I4`, `I7`). |
| **8** | **Reflow Continuity** | Stable domain state + post-render focus check **`[Baseline Widely]`**; `ParentNode.moveBefore()` **`[Partial / Emerging]`** (Chrome 133+, FF 144+, Safari absent) | Without `moveBefore()` in Safari, moving DOM nodes between inline row and overflow container resets active focus, selection, and CSS transitions. | Feature-detect `parent.moveBefore`; fall back to tracking logical item ID + restoring focus with `focus({ preventScroll: true })` (plus `focusVisible` preservation). | `ParentNode.moveBefore()` cross-browser Baseline | **P1–P6:** Preserves focus ownership and open picker state across `Switcher` / `More` width jumps without dropping focus to `<body>`. | Width change resets open picker, drops focus, or desyncs `Selection` (`I5`, `I6`). |
| **9** | **Visual Order ↔ Focus Order** | Author DOM in true reading order **`[Baseline Widely]`** | CSS `order`, `flex-direction: row-reverse`, or `grid-auto-flow: dense` scrambles visual geometry vs. `Tab`/AT sequence when `reading-flow` (`[Partial / Emerging]`, Chrome 137+ only) is absent. | Author DOM in canonical reading order; avoid visual-reordering CSS transforms except where paired with `reading-flow` progressive enhancement. | CSS `reading-flow` / `reading-order` (`[Partial / Emerging]`) | **P2:** Xbox 2D geometry vs. `Tab` divergence. **P3:** Browse-mode order vs. visual layout. **P6:** `DOMSnapshot` spatial order vs. AXTree order. | Visual sequence diverges from `Tab`/AXTree order (`I9`). |
| **10** | **Collapsed Searchability** | Native `<details>` **`[Baseline Widely]`**; `hidden="until-found"` + `beforematch` **`[Partial / Emerging]`** (Chrome 102+, FF 148+, WebKit bug `#304174` / preview) | Collapsed `display: none` sections (e.g., `.destination` panels) are pruned from Find-in-Page and AXTree until targeted; `hidden="until-found"` still awaits stable Safari release. | Optional expand-on-`hashchange`/search hook where `until-found` is absent; keep `:target` CSS disclosure working even with JS disabled. | `hidden="until-found"` cross-browser Baseline | **P1:** Find-in-Page reveals collapsed sections. **P6:** `hidden="until-found"` nodes are visible to search/fragment reveal without fake clicks. | Collapsed content unreachable by Find-in-Page or fragment navigation (`I9`). |
| **11** | **Viewport & Color Contrast** | `:focus-visible`, `scroll-margin`, `scroll-padding`, `@media (forced-colors: active)`, `focus({ preventScroll })` **`[Baseline Widely]`**; `focus({ focusVisible })` (FF 104+, Safari 18.4+, Chrome 145+ — Baseline date `[Unverified / Gap]`) | `:focus-visible` heuristics diverge across engines on `:target` fragment jumps: on fresh keyboard/`focus()`+`Enter` navigation (`#session`), all 3 engines match `:focus-visible === true`, **but** after a prior mouse click (e.g., clicking `#follow`) Firefox `157` propagates pointer modality so `focus()`+`Enter` yields `:focus-visible === false`, and on mouse `click()` of `#actions a[href="#session"]` both Chromium `156` and Firefox `157` yield `:focus-visible === false` while WebKit `27.2` yields `:focus-visible === true`; `VirtualKeyboard` inset API (`overlaysContent`) is Chromium-only. | Use `:focus` fallback where programmatic/fragment focus needs guaranteed ring (like `.destination:focus` in `site.css`), `scroll-margin` for sticky chrome, and `@media (forced-colors: active)` overrides. | — *(Baseline; `VirtualKeyboard` `[Partial / Emerging]`)* | **P2:** `scroll-margin` clears sticky headers on D-pad focus. **P4:** Defensive `scrollIntoView` / `keyboard-inset` for soft keyboards. **P5:** `60pt` spacing + distinct selection vs. OS gaze highlight. | Focus ring suppressed on `:target` after prior mouse click (FF) or mouse-activated fragment link (Chromium/FF), focused stop obscured by sticky bar/keyboard (`I9`), or invisible state in `forced-colors` (`I8`). |
| **12** | **Overlay Anchoring** *(New from [REVIEW.md](../selection-platform-20261203/REVIEW.md))* | CSS Anchor Positioning per-key subset: `anchor-name`, `anchor()`, `anchor-scope`, `position-area`, `flip-block` **`[Baseline Newly]`** (`2026-01-13`), `position-anchor` **`[Baseline Newly]`** (`2026-09-14`) | Aggregate `anchor-positioning` family remains non-Baseline because **`position-visibility`** (`anchors-visible` / `no-overflow`) is `[Partial / Emerging]`; anchoring an ephemeral picker to a disappearing invoker (`More`) causes the picker to lose its anchor coordinate (`0,0` jump) when `More` unmounts/hides! | Anchor the overlay to the **persistent container/row** (`anchor-name: --row`) rather than the disappearing trigger (`More`), using `position-anchor`, `anchor()`, `anchor-scope`, and `flip-block` (`Baseline Newly` 2026); avoid relying on `position-visibility`. | `position-visibility` cross-browser Baseline | **P1–P6:** Keeps open picker stably positioned inside the viewport across responsive width transitions (`I5`, `I6`) and prevents overlap over inline selection readouts (`I9`). | Picker jumps to top-left `(0,0)` or clips off-viewport when `More` disappears on resize (`I6`, `I9`). |

### 5.3 Supplemental Subsystem Lowering Table (`COMPLETENESS-AUDIT.md` §3 & AI Agents)

| # | Tier 2 / Subsystem Concern | Tier 1 Native Baseline Lowering (Dec 2026) | Explicit Lossy Seam / Fidelity Loss | Narrow Shim / Policy Rule | Spec / Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **S1** | **`EditableText` / `Edit` (IME, VirtualKeyboard, Rich Text)** | `<input>`, `<textarea>`, `inputmode`, `enterkeyhint`, `autocapitalize`, `composition*`, `isComposing`, `beforeinput`, `Selection` **`[Baseline Widely]`**; `contenteditable="plaintext-only"` **`[Baseline Newly]`** (`2025-03`) | `VirtualKeyboard` (`overlaysContent`, `env(keyboard-inset-*)`) and `EditContext` are **Chromium-only** (`[Partial / Emerging]`); raw `keydown` handlers without `isComposing` break CJK/IME entry; rich editors have no portable `EditContext` in Firefox/Safari. | Always guard `keydown` shortcuts with `if (event.isComposing) return;` (`I7`); treat `VirtualKeyboard` insets as progressive enhancement over `scroll-margin`. | `VirtualKeyboard` & `EditContext` (`[Partial / Emerging]`) |
| **S2** | **`Adjust` & Reorder Modality Parity (Touch & WCAG 2.5.7)** | `<input type="range">` or `role="slider"` + `setPointerCapture()` + `touch-action: none` + `pointercancel`/`lostpointercapture` **`[Baseline Widely]`** | Native HTML Drag-and-Drop (`draggable`, `DataTransfer`) is pointer-centric and fails keyboard/touch/visionOS/AT parity (`aria-grabbed` / `aria-dropeffect` deprecated in ARIA 1.1). | Pair any pointer drag (`#grip`) with discrete `Arrow`/`Home`/`End` steps or explicit `Move Up`/`Move Down` `Invoke` buttons + `StatusChannel` announcements (`I7`). | WCAG 2.5.7 / `[Platform Gap]` for declarative DnD parity |
| **S3** | **Shadow DOM Encapsulation** | `delegatesFocus`, `ElementInternals` (`ARIAMixin`, `:state()`), `::part():focus-visible` **`[Baseline Widely]`** | `activeElement` retargeting hides internal stops; IDREF wiring (`for`, `aria-labelledby`, `aria-controls`, `commandfor`) cannot cross shadow boundaries without `referenceTarget` (**Chromium 152+ only**). | Keep host-level focusability via `delegatesFocus`, expose `::part()` focus rings, and avoid splitting `Selection`/`commandfor` IDREFs across shadow boundaries until `referenceTarget` is Baseline. | `referenceTarget` (`[Partial / Emerging]`) |
| **S4** | **Keyboard Shortcuts** | Documented single-key/chord handlers inside scoped widgets (never colliding with Browse Mode) | `accesskey` suffers conflicting UA modifiers (`Alt` vs `Alt+Shift` vs `Ctrl+Opt`) and layout breakage; `aria-keyshortcuts` is metadata-only and registers zero behavior. | Treat shortcuts strictly as progressive accelerators over visible `Invoke`/`Navigate` controls; never rely on `accesskey` alone (`[Platform Gap]`). | Declarative conflict-free command shortcuts (`[Platform Gap]`) |
| **S5** | **AI Agent Tool Exposure (`WebMCP` & `AXTree`)** | Semantic HTML + unique AccName + `aria-pressed`/`aria-current`/`aria-selected` + `inert` (`[Baseline Widely]`) | `document.modelContext` (Chrome `<=149` `navigator.modelContext` deprecated/removed in Chrome `150+`; `Promise`-returning `registerTool()` from Chrome `151+`) / `<form toolname>` (**WebMCP**) is experimental behind `#enable-webmcp-testing`; mutating AccName (`#follow` `textContent`) instead of `aria-pressed` breaks agent locator identity. | Ensure lossless AXTree/ARIA projection first (`I1`, `I2`, `I8`); layer declarative `<form toolname>` / `document.modelContext.registerTool()` purely as an additive projection over the same domain verbs. | WebMCP W3C WebML CG (`[Partial / Emerging]`) |

---

## 6. Dual-Use Contract & Strict 2-Layer Verification Boundary

The Tier 1 Web-Native Kernel is **dual-use**:

### 6.1 Forward Path (Authoring / Lowering) vs. Inverse Path (Observation / Auditing)

1. **Forward Path (Tier 2 → Tier 1):**
   - Takes Tier 2 declarations (`Selection`, `ToggleState`, `RangeValue`, `EditableText`, `Presence`, `Surface`, `NavigationScope`, `AttachAction`, `ColorSeamContract`, `LayoutSeamContract`) and compiles them to Baseline 2026 Tier 1 HTML/DOM/ARIA/CSS plus only the narrow, explicitly-retired shims in §5.2.
   - Statically rejects unsafe compositions (`"follow-focus"` or `"linear"` inside `"ephemeral"`/`"modal"`, interactive scopes inside `"hint"`, nested atomic targets `I1`).
2. **Inverse Path (Tier 1 → Tier 2 Reconstruction & Audit):**
   - Inspects a live rendered DOM + CSS + Accessibility Tree (e.g., `site/public/index.html` or an arbitrary semantic page) to recover latent Tier 1 structures and infer Tier 2 relationships (`Selection` owners via `aria-selected`/`aria-current`, `Presence` disclosures via `<dialog>`/`popover`/`aria-expanded`, `NavigationScope` boundaries via `tabindex`/top-layer/`inert`, `AttachAction` sibling links, `Toggle` state vs. AccName mutation), flagging violations of `I1`–`I10`.
   - **Observer Non-Interference Invariant ([CSS-FIRST-AXIOMS.md](../../layout/research/CSS-FIRST-AXIOMS.md) Axiom 6):** The inverse observer/auditor **MUST be strictly non-invasive** — it **must not** inject focus stops, mutate `tabindex` or ARIA attributes, alter DOM nodes, or modify layout geometry while inspecting. A page must behave identically with or without the observer attached.

### 6.2 Strict 2-Layer Verification Boundary ([REVIEW.md](../selection-platform-20261203/REVIEW.md))

As established in [REVIEW.md](../selection-platform-20261203/REVIEW.md) (*"Do not infer speech from browser trees"*) and [MODALITY-STUDY.md](MODALITY-STUDY.md), dual-use verification **must enforce a hard separation** between structural browser evidence and real-device/assistive-tech qualification:

| Verification Layer | What It Inspects | What It Establishes | What It **Cannot** Establish (Non-Substitution Rule) |
| :--- | :--- | :--- | :--- |
| **Layer 1 — Browser-Tree & Computed-Layout Evidence** | DOM hierarchy, `checkVisibility()`, `document.activeElement`, computed CSS (`:focus-visible`, `scroll-margin`, `touch-action`, `reading-flow`), bounding rects, CDP `Accessibility.getFullAXTree`, Playwright `ariaSnapshot()` & headless keyboard/resize probes. | Structural & AAM compilation conformance (`I1`–`I10` DOM/CSS/AXTree invariants), cross-engine de-facto behavior (Chromium/Firefox/WebKit), and absence of layout/focus regressions. | **Never** infers screen-reader speech phrasing, Browse-Mode heuristics, physical Xbox D-pad feel, physical mobile Touch+IME ergonomics, or visionOS eye-gaze comfort. |
| **Layer 2 — Real-Device & Assistive-Tech Qualification** | Physical VoiceOver (macOS/iOS), NVDA, JAWS, TalkBack, Switch Control, Voice Control, Edge on Xbox console firmware, Smart TV remotes, physical iOS/Android CJK/IME soft keyboards, and Apple Vision Pro / visionOS Safari. | Spoken announcements, Browse-vs-Focus mode switching, real Z-scrub/Xbox `B` interception, IME candidate composition, and eye-gaze `60pt` comfort. | Whenever unexecuted on physical hardware/AT, every Layer 2 claim **must** remain explicitly tagged **`[Unverified / Gap]`** — never silently passed via Layer 1 AXTree green checks. |

---

## 7. The Ten Interaction Invariants (`I1`–`I10`)

Every invariant below is falsifiable and splits verification cleanly into **Layer 1 (Browser-Tree / Static / Computed)** and **Layer 2 (Real-Device / AT Qualification)**:

| ID | Invariant Statement | Why It Holds Across All 6 Projections (Desktop / Xbox / AT / Touch+IME / visionOS / AI Agents) | Layer 1 Auditor Check (Static IR / DOM / CSS / AXTree) | Layer 2 Real-Device / AT Gate |
| :--- | :--- | :--- | :--- | :--- |
| **`I1`** | **Single Primary Target (No Interactive Nesting)**<br>No atomic agency node may contain another; auxiliary verbs attach via `AttachAction`; local `[tabindex="-1"]` destination landmarks are excluded from interactive nesting. | Xbox `A`, VoiceOver `AXPress`, UIA `InvokePattern`, Switch scanning, visionOS `60pt` gaze hit-testing, and AI AXTree locators expose one unambiguous verb per focus stop. | **Static/DOM/AXTree:** Fail if any interactive element (`<a>`, `<button>`, `<input>`, `<select>`, `[role=button\|link\|tab\|option]`, `[tabindex]:not([tabindex="-1"])`) contains an interactive descendant, or if sibling actions overlap hit boxes. | Verify Switch Control step-scan, Voice Control `"click <name>"`, and visionOS gaze highlight distinguish primary vs. `AttachAction` stops (`[Unverified / Gap]` until run). |
| **`I2`** | **Abstract Activation Channel**<br>Every primary action lowers to native semantics or `click` (`PointerEvent`) / `commandfor`, never `pointerdown`/`mousedown`/`keydown`-only handlers; `Toggle` keeps stable AccName + `aria-pressed`/checkbox (no double negatives). | Guarantees equivalence across Mouse `click`, Keyboard `Enter`/`Space`, Xbox `A`, Voice Control `"click"`, AT `AXPress`/`InvokePattern`, Touch tap, visionOS pinch, and AI AXTree identity stability. | **Runtime/AXTree:** `FAIL` on clickable `<div>`/`<span>` without role/focus, `pointerdown`-only triggers lacking `click`, or double negatives (`"Unfollow"` + `aria-pressed="true"`); advisory `WARN` when label-swapping `Invoke` omits `aria-pressed` (`Q7`). | Verify AT `AXPress`/double-tap, Xbox `A`, and Voice Control `"click <name>"` invoke every action cleanly. |
| **`I3`** | **Modality-Agnostic Dismissal**<br>Dismissible surfaces (`"ephemeral"`, `"modal"`) bind the platform close-request channel (`<dialog>`, `popover="auto"`, `CloseWatcher`), never raw `keydown === "Escape"` alone. | Desktop `Escape`, Xbox `B`, Android Back, and VoiceOver two-finger Z-scrub (`accessibilityPerformEscape()`) dispatch close requests rather than synthetic `KeyboardEvent("Escape")`. | **Static/Runtime:** Verify `"ephemeral"`/`"modal"` surfaces close via `CloseWatcher` / native close request in addition to explicit Close buttons. | Verify physical Xbox `B` button, Android Back gesture, and VoiceOver Z-scrub dismiss without popping browser history. |
| **`I4`** | **Exploration ≠ Commitment & Static Overlay Prohibitions**<br>`NavigationScope` defaults to `"sequential"` + `"explicit"`; `"follow-focus"` is statically forbidden in `"ephemeral"`/`"modal"` overlays (`"linear"` + `"explicit"` is allowed for menus/listboxes); `"hint"` surfaces hold no interactive scopes or required controls. | Moving D-pad focus, swiping a screen-reader cursor, or inspecting via AI agent / gaze must not commit `Selection` or dismiss an overlay before explicit activation. | **Static Schema/TS + Runtime:** Reject `"follow-focus"` in overlays and scopes in `"hint"` at compile/schema time (`§3.4`–`§3.5`); traverse items via `Arrow`/focus and assert `Selection` + `Presence` stay unchanged until activation. | Verify AT browse/focus cursor and Xbox D-pad traversal inside pickers/dialogs do not prematurely commit or close. |
| **`I5`** | **Domain State Outlives Presentation**<br>`Selection` and `Presence` survive container resizing (`Switcher` / `More` adaptation) and stay synchronized across all simultaneous views of the same state. | Prevents viewport changes, dynamic font scaling, split-screen, or soft-keyboard resize from resetting an open picker or active value. | **Runtime:** Resize across all-fit / partial-fit / zero-fit boundaries while picker is open; assert `Selection`, `Presence`, anchor attachment, and zero-fit value readout remain intact. | Verify live mobile orientation/keyboard resize and screen-reader state announcement after commit (`REVIEW.md` / `FABLE-MODEL.md` Q1–Q4). |
| **`I6`** | **Deterministic Scope Containment & `returnPolicy`**<br>Modal surfaces mark background `inert`; closing an overlay follows an ordered `returnPolicy` fallback chain while yielding to deliberate app focus redirection. | If an invoker (`More`) unmounted or hid during resize/hash change, naive focus return drops focus to `<body>`, stranding keyboard, Xbox, and AT users. | **Runtime:** Open overlay, trigger width/`hashchange` removing/hiding invoker (`checkVisibility() === false`), fire close request; assert focus lands on connected visible fallback (never `document.body`). | Verify VoiceOver / NVDA cursor focus restoration when `More` is absent on close (`FABLE-MODEL.md` Q6). |
| **`I7`** | **Modality-Clean Input Boundaries**<br>Text stops guard shortcuts on `isComposing`; document UI avoids `role="application"` and `navigator.getGamepads()`; no core verb relies solely on `:hover`, `interestfor`, or pointer drag (`WCAG 2.5.7`). | Protects CJK/IME entry (Touch+IME), Browse Mode (AT), Xbox Edge spatial nav, visionOS gaze privacy (no `:hover` exposed!), and non-pointer drag parity (`Adjust` steps). | **Static/Runtime:** Flag `role="application"`, `getGamepads()` in document UI, unguarded `keydown` during `compositionstart`, `:hover`-only controls, and drag-only handlers lacking discrete steps. | Verify physical CJK/IME composition on iOS/Android, NVDA Browse Mode keys, Xbox `☰` non-Gamepad nav, and visionOS no-hover reachability. |
| **`I8`** | **Attention Channel Separation & `forced-colors`**<br>`Focus` (`:focus-visible`, `focus.ring`), `Selection` (`--highlight-ring-color`/`--highlight-surface-color`), `Interest`, and `StatusChannel` never impersonate one another and remain legible in `forced-colors: active`; in-page `#hash` destinations (`[tabindex="-1"]`) declare explicit `:focus` styling (`Q2`). | Moving focus never erases which item is selected (and vice versa); visionOS OS gaze highlight stays distinct from `Selection`; live status never steals focus; pointer-propagating browsers keep `#hash` landing outlines visible. | **Static/CSS/AXTree:** Verify `StatusChannel` uses `role="status"`/`aria-live` (no `.focus()`), `Selection` uses `aria-selected`/`aria-current` + highlight tokens, `forced-colors: active` preserves outlines, and `[tabindex="-1"]` `#hash` targets have `:focus` rules. | Verify visual separation under real macOS/Windows High Contrast and visionOS OS gaze highlight, plus live AT speech timing. |
| **`I9`** | **Reading-Order, Viewport, Two-Tier Target-Spacing & Shadow Faithfulness**<br>Visual order matches focus/reading order (`DOM` or `reading-flow`); focused stops clear sticky chrome and `VirtualKeyboard` insets; Shadow DOM preserves host focus (`delegatesFocus`); target separation splits hard floor (`FAIL`) from coarse advisory (`WARN`). | Aligns D-pad spatial ray-casting, `Tab` sequence, AT linear reading, visionOS `60pt` eye-gaze margins, and AI `DOMSnapshot` spatial order without obscured focus (WCAG 2.4.11 / 2.5.8). | **Runtime/CSS:** Hard `FAIL` on overlapping interactive boxes or WCAG 2.5.8 (`< 24px`) violations; modality-scoped `WARN` for visionOS/coarse-touch (`60pt`/`16pt` gap, including `data-axm-attachment="tight"` on interactive siblings); verify viewport & `delegatesFocus`. | Verify physical Touch soft-keyboard non-obscurement, visionOS `16pt`/`60pt` eye-gaze comfort, and Xbox D-pad directional flow. |
| **`I10`** | **Native-First Lowering, Narrow Shims & Observer Non-Interference**<br>Lower to Baseline 2026 primitives first; every JS shim maps 1:1 to a §5.2 gap & retiring spec; inverse observers never mutate DOM/ARIA/`tabindex`/layout. | Keeps runtime minimal (`CSS-FIRST-AXIOMS.md` Axioms 3/6/7) and ensures primitives run bare without auditing/teaching tools attached. | **Build/Review/Runtime:** Audit every JS interaction module against §5.2; verify DOM/AXTree/geometry snapshot equivalence with vs. without observer attached. | Verify bare-page runtime on target devices without dev/auditor tooling loaded. |

---

## 8. Three Worked 6-Projection Stress Tests

### Case 1: Source Explorer (`Row + More + Picker + Open`)

Grounded in [FABLE-MODEL.md](../selection-platform-20261203/FABLE-MODEL.md), [REVIEW.md](../selection-platform-20261203/REVIEW.md), and [MODALITY-STUDY.md](MODALITY-STUDY.md).

**Tier 2 Declaration (Provisional Framing):**
- **State:** `Selection("currentFile", single, required: true, zeroFitReadout: "visible-caption-and-action")`, `Presence("pickerOpen", false)`, `StatusChannel("explorerStatus", "polite")`.
- **`SourceRow` (`Surface(kind: "inline")`)**:
  - `NavigationScope(topology: "linear", commitPolicy: "follow-focus" | "explicit")` *(explicit opt-in permitted ONLY because `SourceRow` is `"inline"`; default recommendation is `"sequential"` + `"explicit"`)* containing `Choose("currentFile", file)` (`aria-selected`) and `AttachAction(file, Navigate("Open " + file.name, file.url))`.
  - When overflow/zero-fit occurs: `Invoke(toggle("pickerOpen"), "More files")` plus visible zero-fit current-file readout & `Open` sibling (`REVIEW.md`).
- **`Picker` (`Surface(kind: "ephemeral")`)**:
  - Anchored via `LayoutSeamContract` (`anchor-name` on persistent `SourceRow`, `position-anchor`, `anchor()`, `anchor-scope`, `flip-block`) — **never** anchored to disappearing `More`.
  - `NavigationScope(topology: "sequential", commitPolicy: "explicit")` *(the `More` picker chooses `"sequential"` over `"linear"` because sibling `AttachAction` `Open` links split a `focusgroup` into segments per `FABLE-MODEL.md`; pure menus/listboxes inside overlays may use `"linear"` + `"explicit"`, while `"follow-focus"` remains statically forbidden by `OverlayNavigationScope`!)* containing `Choose("currentFile", file)` (`aria-current`) + sibling `AttachAction(file, Navigate("Open " + file.url))`.
  - `returnPolicy`: `[invokerIfConnected("More"), currentSelectionControl("currentFile", "SourceRow"), stableContainerFallback("SourceRow")]` (always yielding to application focus redirection).

**6-Projection Realization & Lossy Seams:**

| Projection | Exploring Picker Without Choosing (`I4`) | Committing Choice & Closing | Dismissing After Widening (`More` Gone, `I6`) | Activating `Open` (`I1`, `I2`) & Lossy Seams |
| :--- | :--- | :--- | :--- | :--- |
| **1. Desktop (Mouse + Keyboard)** | `Tab`/`Shift+Tab` or hover/scroll in picker leaves `currentFile` unchanged; `SourceRow` remains anchored and stable. | Click or `Enter`/`Space` on file button → `choose(file)` updates row, picker, code, `Open` → picker closes, focus moves to chosen tab (unless app redirects). | `Escape` or outside click fires `popover="auto"` close request → `currentFile` unchanged; `returnPolicy` skips disconnected `More`, lands on chosen tab. | Separate `<a href>` sibling (`AttachAction`) preserves link menu/Cmd+Click (`I1`). *Seam:* `focusgroup` unavailable in FF/Safari; `More` return requires JS `returnPolicy`. |
| **2. Xbox / TV (D-pad + A/B)** | D-pad Up/Down steps geometrically across visible picker rows and `Open` siblings; `currentFile` unchanged. | `A` on focused file button synthesizes `click` → commits `currentFile`, closes picker, focuses row tab. | **`B`** fires browser close request (`I3`) → picker closes unchanged, focus lands on row tab instead of `<body>` or Back navigation. | D-pad Right moves from file row to adjacent `Open` sibling (`A` navigates). *Seam:* `tabindex="-1"` roving tabs in row can be skipped by spatial cone search unless `"sequential"`. |
| **3. Screen Readers & AT** | Swipe/Browse visits each file button (exposed via `aria-current`) and each `Open <file>` link separately. | Double-tap / `AXPress` / `InvokePattern` triggers `click` → commits and announces via `StatusChannel`/focus move. | Z-scrub (`accessibilityPerformEscape()`) / `CloseWatcher` closes unchanged; `returnPolicy` targets connected row tab. | Sibling `<a href>` is unambiguously reachable in Browse Mode & Voice Control (`"click Open index.ts"`). *Layer 2 `[Unverified / Gap]`* per `REVIEW.md` / `FABLE-MODEL.md` Q1–Q6. |
| **4. Touch + IME** | Touch scroll inside picker does not trigger selection; no `:hover` gating. | Tap file button → `click` commits choice and light-dismisses cleanly (post-iOS 18.3 Baseline fix). | Outside tap light-dismisses picker; `returnPolicy` avoids dropping focus; zero-fit readout keeps filename visible in narrow view. | Adjacent `Open` sibling gives distinct touch target (`touch-action: manipulation`). *Seam:* `aria-actions` unavailable, so sibling adds extra touch/scan stop. |
| **5. visionOS (Gaze + Pinch)** | Eye gaze highlights each row/button solely in OS compositor (zero `:hover` tracking leak); `currentFile` unchanged until pinch. | Look + pinch on file button commits `choose(file)` and closes picker; OS gaze highlight clears. | Pinch outside or Dwell/Voice dismiss closes picker; zero-fit readout and row anchor stay unobstructed. | Separate sibling `Open` avoids nested hit-box ambiguity (`I1`) and obeys `16pt`/`60pt` target spacing. *Layer 2 `[Unverified / Gap]`* on visionOS hardware. |
| **6. AI Browser Agents** | `ariaSnapshot()` / CDP `Accessibility.getFullAXTree` inspects `button "index.ts"` (`aria-current`) and `link "Open index.ts"` without mutating state. | Agent invokes `button` node via AXTree/Playwright or WebMCP `select_file` tool; both `aria-selected` & `aria-current` stay synced. | Agent dispatches `Escape` / `Close` button; `popover` top-layer closure leaves consistent AXTree with no disconnected focus trap. | Unique AccName (`"Open index.ts"` vs duplicate `"Open"`) eliminates locator guessing (`I1`, `I2`). *Seam:* `aria-actions` pruning is Chromium-only. |

---

### Case 2: Axiomatic Homepage Investigation Card ([site/public/index.html](../../site/public/index.html))

Grounded directly in [site/public/index.html](../../site/public/index.html), [site/src/site.ts](../../site/src/site.ts), [site/src/site.css](../../site/src/site.css), and the cross-engine Playwright/CDP probes in [MODALITY-STUDY.md](MODALITY-STUDY.md).

**Concrete Specimen Mechanics & Tier 2 → Tier 1 Mapping:**

| Concrete Element in `site/public/index.html` / `site.ts` / `site.css` | Tier 2 Intent | Tier 1 Realization & Empirical Findings ([MODALITY-STUDY.md](MODALITY-STUDY.md)) | Identified Lossy Seam / Invariant Check |
| :--- | :--- | :--- | :--- |
| **Progressive Enhancement Gate:** `.toolbar[hidden]`, `#grip[hidden]`, `#follow[disabled]`, `#open-notes[disabled]`, `<noscript>` | `Presence` & progressive capability gating | Verified with `javaScriptEnabled: false` across Chromium `156`, Firefox `157`, WebKit `27.2`: `.toolbar` & `#grip` stay `display: none`; `#follow`/`#open-notes` stay `disabled`; `:target` destinations (`#runs`) still reveal & focus purely via HTML + CSS! | Exemplary `I10` baseline independence: core reading & destination navigation survive zero-JS. |
| **`.toolbar` (`#mode`, `#atmosphere`):** `<label>Mode <select id="mode">...</select></label>` | Two `Selection(single, required)` controls (`"system"\|"light"\|"dark"`, `"hue-brand"\|"hue-accent"\|""`) | Exposed cleanly across all 3 engines as `combobox "Mode"` (`"System" [selected]`) and `combobox "Atmosphere"` (`"Violet" [selected]`); updates `specimen.style.colorScheme` and hue classes synchronously (`ColorSeamContract`). | Native `<select>` gives free explore-without-commit (`I4`) and `forced-colors` resilience (`I8`). |
| **`#actions` Nested `Switcher`s:** `<nav id="actions" data-axiomatic="Switcher">` (`#session` + inner `<div data-axiomatic="Switcher">` holding `#runs`, `#alert`, `#follow`) | `Surface(kind: "inline")` + `NavigationScope("sequential", "explicit")` | `Switcher` adapts row ↔ column without altering DOM order (`I9`) or interactive semantics (`I2`). Three `Navigate` (`<a href>`) links + one `Toggle`/`Invoke` (`#follow`). | Preserves reading order across nested `LayoutSeamContract` switches without `reading-flow`. |
| **`#follow` (`<button id="follow">`):** mutates `textContent` (`"Follow investigation"` ↔ `"Unfollow investigation"`) without `aria-pressed` | `Toggle(stateRef: "following")` | **Empirical Seam (`I2`/`I8`):** Both Playwright `ariaSnapshot()` and Chromium CDP AXTree report `button "Follow investigation"` → `button "Unfollow investigation"` with **no** `pressed` state. | **Lossy Seam:** Changing `textContent` mutates the node's AXTree identity (`AccName`), breaking AI agent locators (`getByRole("button", { name: "Follow investigation" })`) and obscuring toggle state. Tier 2 `Toggle` recommends stable AccName + `aria-pressed`. |
| **`#grip` (`<button role="slider">`):** `aria-valuemin`/`max`/`now`/`valuetext`, `aria-controls="frame"`, `aria-describedby="grip-help"`, `touch-action: none`, `setPointerCapture` + `Arrow`/`Shift`/`Home`/`End`, `#grip:focus-visible::before` ring | `Adjust(rangeRef: "cardWidth")` | Exposed in CDP AXTree as `slider "Investigation card width"` (`valuemin=160`, `valuemax=880`, `settable=true`). `touch-action: none` arbitrates touch scroll vs. drag; `1.75rem` hit area wraps `6px` `::before` thumb; `@media (forced-colors: active)` sets `border-color: ButtonText`. | Satisfies `I7` (WCAG 2.5.7 drag + discrete keyboard/AT parity) and `I8`. *Minor observed detail:* CDP returned `valuetext: ""` initially despite `aria-valuetext` attribute mutation; discrete `Arrow` keys work universally. |
| **`.destination` (`#session`, `#runs`, `#alert`):** `display: none` → `:target { display: block }`, `tabindex="-1"`, `.destination:focus { outline-offset: -3px }` | `Navigate(relation: "in-page-destination")` | **Cross-Engine Probe Finding (`MODALITY-STUDY.md`):** Navigating to `#session` reveals `display: block` and sets `activeElement = session` in all 3 engines, **but**: (a) on a fresh page, `focus()`+`Enter` (and `Tab`+`Enter` in Chromium/Firefox) yields `:focus-visible = true` across all 3 engines, whereas **after a prior mouse click** (e.g., `#follow.click()`), Firefox `157` propagates pointer modality so `focus()`+`Enter` yields `:focus-visible = false` (Chromium `156` and WebKit `27.2` switch back to `true`), and mouse `click()` on `#actions a[href="#session"]` yields `:focus-visible = false` in both Chromium `156` and Firefox `157` (while WebKit `27.2` yields `true`) — making `site.css`'s `.destination:focus` rule load-bearing; (b) in headless WebKit `27.2`, next `Tab` from `#session` **skipped `#open-notes` button** and jumped to `#mode` `<select>` unless Full Keyboard Access is enabled. | Surfaces `Q2`: `:target` + `tabindex="-1"` requires explicit `:focus` styling across pointer-propagating / mouse-activated paths and exposes WebKit's form-only default `Tab` policy. |
| **`#notes-dialog` (`<dialog><form method="dialog"><textarea autofocus>...Done`):** `hashchange` close + `openNotes.checkVisibility() ? openNotes : sessionLink` | `Surface(kind: "modal", entry: autofocus("#notes"), returnPolicy: [openNotes, sessionLink], closePolicy: "closerequest")` | Verified in all 3 engines: opening focuses `#notes` (`autofocus`); `Escape` returns to `#open-notes`; triggering `location.hash = "#runs"` closes `#notes-dialog` via `hashchange` (`openNotes.checkVisibility() === false`) and returns focus to `#session` link (`I6`)! | Proves `I3`, `I6`, and `I7` (`Enter` inside `<textarea>` inserts newline without closing dialog). |

**6-Projection Summary for Case 2:**
- **P1 Desktop:** Full keyboard/mouse parity; `.destination:focus` covers Firefox's post-click `:focus-visible = false` propagation and Chromium/Firefox mouse-click `:focus-visible = false` on `:target`.
- **P2 Xbox / TV:** `<a>` and `<button>` stops have clear rects; `#grip` supports directional `ArrowLeft`/`ArrowRight` once focused, and `<dialog>` intercepts `B` via close request (`I3`).
- **P3 Screen Readers & AT:** `<select>`, `role="slider"`, `aria-labelledby`, and `<dialog>` compile cleanly to Core-AAM; `#follow` without `aria-pressed` relies on label text change; Layer 2 speech remains `[Unverified / Gap]`.
- **P4 Touch + IME:** `touch-action: none` on `#grip` prevents browser pan stealing drag; `<textarea>` in `<dialog>` respects `isComposing`.
- **P5 visionOS:** `#grip` `1.75rem` hit box aids gaze+pinch over thin `6px` visual handle; no controls depend on `:hover`; `<dialog>` and `select` adapt natively. *Layer 2 `[Unverified / Gap]`.*
- **P6 AI Agents:** `ariaSnapshot()` and CDP AXTree expose clean roles/names and prune hidden `.destination` panels; `#follow` highlights the AccName-stability advantage of `aria-pressed`.

---

### Case 3: Clickable Card with Secondary Actions (Anti-Pattern vs. Conforming IR)

**Anti-pattern (violates `I1`, `I2`, `I7`, `I9`):**
```html
<div class="card" onclick="openItem()">
  <h3>Report Q4</h3>
  <button onclick="event.stopPropagation(); deleteItem()">Delete</button>
</div>
```
- **Why it breaks across all 6 projections:**
  - *Desktop:* `<div onclick>` has no sequential focus or `Enter`/`Space` activation; `stopPropagation()` is a fragile bubble hack.
  - *Xbox/TV:* Non-focusable `<div>` is invisible to spatial ray-casting; even with `tabindex="0"`, overlapping rects cause D-pad traps.
  - *Screen Readers / Switch / Voice:* `<div role="button">` wrapping `<button>` breaks Core-AAM single-action-per-node (`I1`); Switch Control and Voice Control cannot disambiguate nested stops.
  - *Touch + IME:* Ambiguous hit testing and accidental deletions on swipe/tap.
  - *visionOS:* OS gaze highlight collides around nested bounding boxes and violates `60pt`/`16pt` target separation.
  - *AI Browser Agents:* `ariaSnapshot()` / CDP AXTree surfaces conflicting nested controls (`I1`), forcing brittle coordinate clicks.

**Conforming Tier 2 IR & Tier 1 Lowering (`I1`, `I2`, `I9`):**
- Declare primary verb as `Navigate(item.url, "Report Q4")` on the card's title `<a href>` (stretched visually over the card surface via CSS `::after` hit area) + `AttachAction("Report Q4", Invoke(deleteItem, "Delete Report Q4"), "adjacent-sibling")` positioned as a **DOM sibling** with higher `z-index` and a distinct, non-overlapping visual/focus bounding box (respecting `16pt`/`60pt` visionOS/touch clearance when in coarse pointer contexts).
- **Result across all 6 projections:** Unambiguous single-verb stops (`"Report Q4, link"` and `"Delete Report Q4, button"`), zero `stopPropagation()`, clean Xbox D-pad stepping, clean Switch/Voice Control targeting, isolated visionOS gaze highlights, and deterministic Playwright/CDP AXTree locators.

---

## 9. Reconciled Decisions (`Q1`–`Q7` Locked)

| # | Prior Question (`INTERACTION-IR.md` §6) | Locked Resolution |
| :--- | :--- | :--- |
| **`Q1`** | *Authoring & Auditing Surface: Diagnostic/auditor layer vs. declarative IR compiler?* | **Locked via Dual-Use + HTML-First Adoption:** Pillar 3 is HTML-first (plain semantic HTML/Popover/Dialog) + zero-config inverse auditor + minimal composable TS shims (`createReturnPolicy`, `watchCloseRequest`, `installAdjust`, `installReorder`). `@design-axioms/layout` stays dependency-free (`panel` mode owns press pause, Rule 3 focus retention, and continuation; Pillar 3 audits both `panel` and `parking` modes and provides host `parking` `returnPolicy`). |
| **`Q2`** | *In-Page Destination Focus Transfer (`<a href="#session">` → `<section id="session" tabindex="-1">`)* | **Locked (`Navigate(relation: "in-page-destination")` + Tier 1 `:focus` Audit):** Modeled as `Navigate` rather than a separate verb, plus a Layer 1 auditor check ensuring local `[tabindex="-1"]` `#hash` targets are excluded from `I1` interactive nesting and declare explicit `:focus` styling (covering Firefox post-click pointer propagation and Chromium/Firefox `:focus-visible = false` on mouse `#hash` jumps). `hidden="until-found"` stays progressive enhancement until Baseline support lands. |
| **`Q3`** | *Composite Keyboard Policy Ownership (`"linear"` arrows vs. `"sequential"` Tab stops on `SourceRow`)* | **Locked via Bounded Policy Rules (§3.3):** **`topology: "sequential"` and `commitPolicy: "explicit"` are the safe defaults.** `"follow-focus"` is an explicit opt-in permitted **only** on `"inline"` persistent surfaces and **statically forbidden** inside `"ephemeral"` / `"modal"` overlays (`I4`), while `"linear"` + `"explicit"` is permitted in both inline rows and pure overlay menus/listboxes. |
| **`Q4`** | *Continuous Direct Manipulation (`Adjust` + `Reorder` / WCAG 2.5.7)* | **Locked (`Adjust` & `Reorder` First-Class Tier 2 Primitives):** Both `Adjust` (`#grip`) and `Reorder` (`Move Up` / `Move Down` `<button>`s + optional pointer-capture drag + `moveBefore` + boundary focus preservation + polite `StatusChannel`) are first-class Tier 2 primitives in v0 with mandatory discrete step parity (`I7`) and boundary focus survival (`I6`). |
| **`Q5`** | *First Falsifiable Proof-of-Concept & Package Home* | **Locked (Prototype `interaction-kit/` + Real-Page Audits + 4-Specimen Workbench -> RFC):** Prototyped as `@design-axioms/interaction-prototype` under `interaction-kit/` (browser-injectable auditor + Playwright CLI `audit-url` + narrow shims), validated live against real Axiomatic pages (`source-tabs`, `phase6`, `growth`, `site`) and all 4 workbench specimens before promotion to `/Axiomatic/interaction/`. |
| **`Q6`** | *Coarse `Region` / `ScanGroup` Boundaries & Spatial Target Separation* | **Locked (`Region` in Tier 2 + Two-Tier `I9`):** `Region` is promoted into Tier 2 (auto-inferred from landmarks by the inverse auditor). `I9` splits cleanly into hard `FAIL` (overlapping interactive boxes or WCAG 2.5.8 `< 24px` target/spacing violations) and modality-scoped `WARN` (visionOS / coarse-touch `60pt`/`16pt`, including `data-axm-attachment="tight"` on interactive siblings). |
| **`Q7`** | *`Toggle` Stable-Name + `aria-pressed` vs. Label-Swapping `Invoke` (`#follow` seam)* | **Locked (`Toggle` Stable Name + `Invoke` Churn `WARN`):** `Toggle` requires a stable AccName + semantic pressed/checked state; WAI-ARIA double negatives (`"Unfollow"` + `aria-pressed="true"`) are an `I2` **`FAIL`**. Binary buttons that swap labels without `aria-pressed` (`"Follow"` ↔ `"Unfollow"`) are valid `Invoke` controls with an advisory **`WARN`** for AI/AT locator churn. |
