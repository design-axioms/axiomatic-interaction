/**
 * Non-invasive Web-Native Interaction Auditor.
 * Reads DOM, computed CSS, stylesheets (including `adoptedStyleSheets`), and
 * bounding rects ONLY — never mutates DOM/ARIA/tabindex.
 *
 * Epistemic split:
 * - Static snapshot (`auditSnapshot(root)`): structural & geometric checks only;
 *   behavioral rules always report `"not-probed"` unless observed runtime
 *   evidence is supplied.
 * - Live behavioral audit (`audit(page, { probe: true })` via `@design-axioms/interaction`):
 *   drives real Playwright probes and passes observed evidence into `auditSnapshot`.
 */

import {
  CONTAINER_NON_INTERACTIVE_ROLES,
  INTERACTIVE_SELECTOR,
  attachElementHandle,
  describeElement,
  getAccessibleName,
  getEffectiveRole,
  isAriaDisabled,
  isElementDisabled,
  isElementVisible,
  isInteractiveNestingAncestor,
  isNativelyDisabled,
} from "./internal/dom.ts";
import {
  scanDirectManipulationAndHover,
  type DirectManipulationScan,
} from "./internal/direct-manipulation.ts";
import { computeHashDestinationAudit } from "./internal/hash-audit.ts";
import {
  buildAgentYaml,
  computeSpatialNavNext,
  computeSwitchScanStats,
  recoverAuditSurface,
} from "./internal/surface.ts";
import {
  circleIntersectsRect,
  computeTargetSeparation,
  wcag258CircleCollides,
  type TargetSeparationOptions,
} from "./internal/target-separation.ts";
import {
  AUDIT_RULES,
  type AuditCategory,
  type AuditFinding,
  type AuditResultItem,
  type AuditRuleId,
  type AuditRuleMeta,
  type AuditScope,
  type AuditSnapshotResult,
  type AuditStatus,
  type AuditSurface,
  type BoxRect,
  type HashDestinationAudit,
  type ObservedRuntimeEvidence,
  type RecoveredOverlay,
  type RecoveredRegion,
  type RecoveredScrollRegion,
  type RecoveredStop,
  type SerializedAuditFinding,
  type SerializedAuditSnapshot,
  type SerializedOverlay,
  type SerializedRegion,
  type SerializedSpacingIssue,
  type SerializedStop,
  type SpacingIssue,
  type SwitchScanStats,
  type TargetSeparationResult,
} from "./internal/types.ts";

export { getScrollProbeOrder } from "./internal/scroll-regions.ts";

export {
  AUDIT_RULES,
  INTERACTIVE_SELECTOR,
  buildAgentYaml,
  circleIntersectsRect,
  computeHashDestinationAudit,
  computeSpatialNavNext,
  computeSwitchScanStats,
  computeTargetSeparation,
  describeElement,
  getAccessibleName,
  getEffectiveRole,
  isAriaDisabled,
  isElementDisabled,
  isElementVisible,
  isNativelyDisabled,
  recoverAuditSurface,
  wcag258CircleCollides,
};

export type {
  AuditCategory,
  AuditFinding,
  AuditResultItem,
  AuditRuleId,
  AuditRuleMeta,
  AuditScope,
  AuditSnapshotResult,
  AuditStatus,
  AuditSurface,
  BoxRect,
  HashDestinationAudit,
  ObservedRuntimeEvidence,
  RecoveredOverlay,
  RecoveredRegion,
  RecoveredScrollRegion,
  RecoveredStop,
  SerializedAuditFinding,
  SerializedAuditSnapshot,
  SerializedOverlay,
  SerializedRegion,
  SerializedSpacingIssue,
  SerializedStop,
  SpacingIssue,
  SwitchScanStats,
  TargetSeparationOptions,
  TargetSeparationResult,
};

export interface AuditSnapshotOptions {
  /**
   * Include non-normative coarse-input ergonomic advisories (`< 28px` / `56px`
   * center spacing) in `target-size-minimum`. Defaults to `false`.
   */
  readonly includeAdvisories?: boolean;
}

/**
 * Audits `stageEl` for web-native interaction rules.
 * Never mutates DOM/ARIA/tabindex (verified via `MutationObserver.takeRecords()`).
 * Behavioral rules ALWAYS report `"not-probed"` unless observed evidence is provided.
 */
export function auditSnapshot(
  stageEl: Element,
  observed: ObservedRuntimeEvidence = {},
  options: AuditSnapshotOptions = {},
): AuditSnapshotResult {
  const observerSupported = typeof MutationObserver === "function";
  let mutationObserver: MutationObserver | null = null;
  if (observerSupported) {
    mutationObserver = new MutationObserver(() => {
      // Inspected synchronously via takeRecords() before disconnecting.
    });
    mutationObserver.observe(stageEl, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
  }

  let surface: AuditSurface;
  let spacing: TargetSeparationResult;
  let hashAudit: HashDestinationAudit;
  let switchStats: SwitchScanStats;
  let dmScan: DirectManipulationScan;
  let observedMutations = 0;

  try {
    // Recover the DOM surface once and pass it into every downstream projection
    // instead of repeating DOM + AccName walks three times per snapshot.
    surface = recoverAuditSurface(stageEl);
    dmScan = scanDirectManipulationAndHover(stageEl);
    hashAudit = computeHashDestinationAudit(stageEl);
    spacing = computeTargetSeparation(stageEl, surface, {
      includeAdvisories: options.includeAdvisories === true,
    });
    switchStats = computeSwitchScanStats(stageEl, surface);
  } finally {
    if (mutationObserver) {
      observedMutations = mutationObserver.takeRecords().length;
      mutationObserver.disconnect();
    }
  }

  const results: AuditResultItem[] = [];
  const findings: AuditFinding[] = [];
  const doc = stageEl.ownerDocument;
  const stageSelector = describeElement(stageEl);

  const pushFinding = (
    finding: Omit<AuditFinding, "el">,
    el?: Element,
  ): void => {
    findings.push(attachElementHandle({ ...finding }, el));
  };

  // 1. no-nested-interactive (normative-spec)
  const nestedViolations: string[] = [];
  for (const stop of surface.stops) {
    if (
      CONTAINER_NON_INTERACTIVE_ROLES.has(stop.role) &&
      !stop.el.hasAttribute("onclick")
    ) {
      continue;
    }
    let anc: HTMLElement | null = stop.el.parentElement;
    while (anc && stageEl.contains(anc) && anc !== stageEl) {
      if (isElementVisible(anc) && isInteractiveNestingAncestor(anc)) {
        const childLabel = stop.accName || stop.tag;
        const ancLabel = getAccessibleName(anc) || anc.tagName.toLowerCase();
        const desc = `${childLabel} inside ${ancLabel}`;
        nestedViolations.push(desc);
        pushFinding(
          {
            rule: "no-nested-interactive",
            subrule: "nested-interactive",
            severity: "error",
            category: "normative-spec",
            scope: "static",
            selector: describeElement(stop.el),
            label: desc,
            message: `Nested interactive control: ${desc}. Move the inner action to a non-overlapping sibling so each control has one clear activation target.`,
            evidence: {
              ancestorSelector: describeElement(anc),
              ancestorLabel: ancLabel,
              childRole: stop.role,
            },
          },
          stop.el,
        );
        break;
      }
      anc = anc.parentElement;
    }
  }
  results.push({
    id: "no-nested-interactive",
    title: "No nested interactive controls",
    category: "normative-spec",
    scope: "static",
    status: nestedViolations.length ? "fail" : "pass",
    detail: nestedViolations.length
      ? `Nested interactive controls detected: ${nestedViolations.join("; ")}.`
      : `${surface.stops.length} non-nested interactive controls.`,
  });

  // 2. semantic-controls-and-toggles (normative-spec)
  const nonSemantic = surface.stops.filter((s) => s.nonSemantic);
  const doubleNeg = surface.stops.filter(
    (s) =>
      s.role === "button" &&
      s.pressed === "true" &&
      /\b(unfollow|disable|remove|unmute|unsubscribe)\b/i.test(s.accName),
  );
  const labelSwaps = observed.labelSwapInvokes ?? [];
  const pointerSuspects = surface.pointerCursorSuspects;
  for (const s of nonSemantic) {
    const label = s.accName || s.tag;
    pushFinding(
      {
        rule: "semantic-controls-and-toggles",
        subrule: "non-semantic-control",
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: describeElement(s.el),
        label,
        message:
          s.nonSemanticReason ??
          `Non-semantic interactive element (<${s.tag}>).`,
        evidence: { tag: s.tag, role: s.role },
      },
      s.el,
    );
  }
  for (const s of doubleNeg) {
    const label = s.accName || s.tag;
    pushFinding(
      {
        rule: "semantic-controls-and-toggles",
        subrule: "double-negative-toggle",
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: describeElement(s.el),
        label,
        message: `Double-negative toggle ("${s.accName}" + aria-pressed="true"). Keep the toggle label positive and invariant, letting aria-pressed convey state.`,
        evidence: { accName: s.accName, pressed: s.pressed },
      },
      s.el,
    );
  }
  for (const swap of labelSwaps) {
    pushFinding(
      {
        rule: "semantic-controls-and-toggles",
        subrule: "label-swap-toggle",
        severity: "warning",
        category: "normative-spec",
        scope: "behavioral",
        selector: stageSelector,
        label: swap,
        message: `Label-swapping button without aria-pressed (${swap}): mutates accessible name on activation. Keep the button label stable and reflect toggle state via aria-pressed.`,
      },
      stageEl,
    );
  }
  for (const suspect of pointerSuspects) {
    const label = getAccessibleName(suspect) || suspect.tagName.toLowerCase();
    pushFinding(
      {
        rule: "semantic-controls-and-toggles",
        subrule: "pointer-cursor-suspect",
        severity: "warning",
        category: "normative-spec",
        scope: "static",
        selector: describeElement(suspect),
        label,
        message: `Leaf non-interactive element with cursor: pointer ("${label}"). Use a native <button> or <a href> if interactive, or remove cursor: pointer if decorative.`,
      },
      suspect,
    );
  }
  let semanticStatus: AuditStatus = "pass";
  let semanticDetail =
    "Interactive controls use native HTML semantics and non-inverted toggle labels.";
  if (nonSemantic.length || doubleNeg.length) {
    semanticStatus = "fail";
    const firstNonSem = nonSemantic[0];
    const firstDoubleNeg = doubleNeg[0];
    semanticDetail = [
      firstNonSem
        ? (firstNonSem.nonSemanticReason ??
          `${nonSemantic.length} non-semantic interactive element(s)`)
        : "",
      firstDoubleNeg
        ? `Double-negative toggle ("${firstDoubleNeg.accName}" + aria-pressed="true")`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");
  } else if (labelSwaps.length || pointerSuspects.length) {
    semanticStatus = "warn";
    semanticDetail = [
      labelSwaps.length
        ? `Label-swapping button without aria-pressed (${labelSwaps.join(", ")}): mutates accessible name on activation.`
        : "",
      pointerSuspects.length
        ? `${pointerSuspects.length} leaf non-interactive element(s) with cursor: pointer ("${getAccessibleName(pointerSuspects[0]!) || pointerSuspects[0]!.tagName.toLowerCase()}") — verify native <button>/<a href> activation.`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }
  results.push({
    id: "semantic-controls-and-toggles",
    title: "Semantic controls and stable toggles",
    category: "normative-spec",
    scope: "static",
    status: semanticStatus,
    detail: semanticDetail,
  });

  // 3. native-close-request (axiomatic-policy — NO evidence-free PASS)
  const openOverlays = surface.overlays.filter((o) => o.open);
  const customOverlays = openOverlays.filter(
    (o) => o.closeChannel === "custom-non-native",
  );
  for (const ov of customOverlays) {
    const label = ov.id || ov.tag;
    pushFinding(
      {
        rule: "native-close-request",
        subrule: "custom-overlay",
        severity: "error",
        category: "axiomatic-policy",
        scope: "static",
        selector: describeElement(ov.el),
        label,
        message: `Open custom overlay (${label}) bypasses native <dialog> / [popover="auto"]. Use <dialog> or popover="auto" so light-dismiss, CloseRequest, and top-layer stacking come from the platform.`,
        evidence: { closeChannel: ov.closeChannel, modal: ov.modal },
      },
      ov.el,
    );
  }
  if (observed.closeRequestFailed) {
    const targetOverlay = openOverlays[openOverlays.length - 1];
    pushFinding(
      {
        rule: "native-close-request",
        subrule: "close-request-ignored",
        severity: "error",
        category: "axiomatic-policy",
        scope: "behavioral",
        selector: targetOverlay
          ? describeElement(targetOverlay.el)
          : stageSelector,
        label: targetOverlay?.id || targetOverlay?.tag || "overlay",
        message:
          'Overlay ignored modality-agnostic CloseRequest dismissal. Use native <dialog> or popover="auto" (or CloseWatcher) so Escape and platform back gestures dismiss reliably.',
      },
      targetOverlay?.el ?? stageEl,
    );
  }
  let closeStatus: AuditStatus;
  let closeDetail: string;
  if (customOverlays.length || observed.closeRequestFailed) {
    closeStatus = "fail";
    closeDetail = observed.closeRequestFailed
      ? "Overlay ignored modality-agnostic CloseRequest dismissal."
      : `Open custom overlay (${customOverlays.map((o) => o.id || o.tag).join(", ")}) bypasses native <dialog> / [popover="auto"].`;
  } else if (observed.closeRequestVerified) {
    closeStatus = "pass";
    closeDetail = "Verified modality-agnostic dismissal on live overlay.";
  } else if (openOverlays.length > 0) {
    closeStatus = "not-probed";
    closeDetail = `Open native overlay (${openOverlays.map((o) => o.closeChannel).join(", ")}) detected structurally; run behavioral probes to verify runtime dismissal.`;
  } else {
    closeStatus = "not-probed";
    closeDetail =
      "No open overlay probed (run with `{ probe: true }` to verify live dismissal).";
  }
  results.push({
    id: "native-close-request",
    title: "Native CloseRequest dismissal",
    category: "axiomatic-policy",
    scope: "behavioral",
    status: closeStatus,
    detail: closeDetail,
  });

  // 4. explore-without-commit (axiomatic-policy)
  let exploreStatus: AuditStatus;
  let exploreDetail: string;
  if (observed.committedOnExplore) {
    exploreStatus = "fail";
    exploreDetail =
      "Focus traversal mutated selection/toggle state via script without explicit activation.";
    pushFinding(
      {
        rule: "explore-without-commit",
        subrule: "committed-on-explore",
        severity: "error",
        category: "axiomatic-policy",
        scope: "behavioral",
        selector: stageSelector,
        label: "focus traversal",
        message: exploreDetail,
      },
      stageEl,
    );
  } else if (observed.exploreWithoutCommitVerified) {
    exploreStatus = "pass";
    exploreDetail =
      "Probed focus traversal preserved selection/state until explicit activation (native radio arrow selection exempt per WCAG 3.2.2).";
  } else {
    exploreStatus = "not-probed";
    exploreDetail =
      "Requires behavioral probing (`{ probe: true }`) to verify focus exploration does not commit.";
  }
  results.push({
    id: "explore-without-commit",
    title: "Focus exploration does not commit via script",
    category: "axiomatic-policy",
    scope: "behavioral",
    status: exploreStatus,
    detail: exploreDetail,
  });

  // 5. state-survives-resize (axiomatic-policy)
  let resizeStatus: AuditStatus;
  let resizeDetail: string;
  if (observed.stateSurvivalFailed) {
    resizeStatus = "fail";
    resizeDetail = observed.stateSurvivalFailed;
    pushFinding(
      {
        rule: "state-survives-resize",
        subrule: "state-drift-on-resize",
        severity: "error",
        category: "axiomatic-policy",
        scope: "behavioral",
        selector: stageSelector,
        label: "viewport resize",
        message: resizeDetail,
      },
      stageEl,
    );
  } else if (observed.stateSurvivalVerified) {
    resizeStatus = "pass";
    resizeDetail =
      "Interactive controls and selection/toggle/checked state survived viewport resize.";
  } else {
    resizeStatus = "not-probed";
    resizeDetail = "Requires behavioral resize probing (`{ probe: true }`).";
  }
  results.push({
    id: "state-survives-resize",
    title: "Controls and state survive viewport resize",
    category: "axiomatic-policy",
    scope: "behavioral",
    status: resizeStatus,
    detail: resizeDetail,
  });

  // 6. focus-survives-close (normative-spec — NO evidence-free PASS)
  const uncontainedModals = openOverlays.filter((o) => o.modal && !o.contained);
  for (const ov of uncontainedModals) {
    const label = ov.id || ov.tag;
    pushFinding(
      {
        rule: "focus-survives-close",
        subrule: "uncontained-modal",
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: describeElement(ov.el),
        label,
        message: `Open modal (${label}) lacks top-layer :modal or background [inert] containment. Open modals via dialog.showModal() (or mark background subtrees [inert]) so focus cannot leak behind the dialog.`,
      },
      ov.el,
    );
  }
  if (observed.focusDroppedToBody) {
    pushFinding(
      {
        rule: "focus-survives-close",
        subrule: "focus-dropped-to-body",
        severity: "error",
        category: "normative-spec",
        scope: "behavioral",
        selector: stageSelector,
        label: "focus recovery",
        message:
          'Dismissal or boundary operation dropped focus to document.body. Use native <dialog> / popover="auto" (or restore focus to the invoking trigger on close) so keyboard users keep their place.',
      },
      stageEl,
    );
  }
  let focusStatus: AuditStatus;
  let focusDetail: string;
  if (observed.focusDroppedToBody || uncontainedModals.length) {
    focusStatus = "fail";
    focusDetail = observed.focusDroppedToBody
      ? "Dismissal or boundary operation dropped focus to document.body."
      : `Open modal (${uncontainedModals.map((o) => o.id || o.tag).join(", ")}) lacks top-layer :modal or background [inert] containment.`;
  } else if (observed.focusReturnVerified) {
    focusStatus = "pass";
    focusDetail =
      "Probed close operation maintained containment and returned focus to a connected control.";
  } else if (openOverlays.some((o) => o.modal && o.contained)) {
    focusStatus = "not-probed";
    focusDetail =
      "Open modal isolates background via :modal / [inert]; runtime focus recovery was not probed.";
  } else {
    focusStatus = "not-probed";
    focusDetail =
      "Requires behavioral probing (`{ probe: true }`) to verify focus survival across close/boundary actions.";
  }
  results.push({
    id: "focus-survives-close",
    title: "Modal containment and focus recovery",
    category: "normative-spec",
    scope: "behavioral",
    status: focusStatus,
    detail: focusDetail,
  });

  // 7. pointer-drag-parity (normative-spec, static scope only)
  for (const item of dmScan.failureItems) {
    pushFinding(
      {
        rule: "pointer-drag-parity",
        subrule: item.subrule,
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: item.selector,
        label: item.label,
        message: item.detail,
      },
      item.el,
    );
  }
  for (const item of dmScan.warningItems) {
    pushFinding(
      {
        rule: "pointer-drag-parity",
        subrule: item.subrule,
        severity: "warning",
        category: "normative-spec",
        scope: "static",
        selector: item.selector,
        label: item.label,
        message: item.detail,
      },
      item.el,
    );
  }
  let parityStatus: AuditStatus = "pass";
  let parityDetail =
    "Static structural parity checks clean (no role='application', drag-only handles, or hover-only interactive reveals; IME composition requires live testing).";
  if (dmScan.structuralFailures.length) {
    parityStatus = "fail";
    parityDetail = dmScan.structuralFailures.join(" | ");
  } else if (dmScan.hoverOnlyWarnings.length) {
    parityStatus = "warn";
    parityDetail = dmScan.hoverOnlyWarnings.join(" | ");
  }
  results.push({
    id: "pointer-drag-parity",
    title: "Pointer, drag, and hover parity (static)",
    category: "normative-spec",
    scope: "static",
    status: parityStatus,
    detail: parityDetail,
  });

  // 8. hash-target-visible (normative-spec)
  const findHashLink = (fragment: string): Element | undefined => {
    for (const a of stageEl.querySelectorAll("a[href^='#']")) {
      const raw = (a.getAttribute("href") ?? "").slice(1);
      if (raw === fragment) return a;
      try {
        if (decodeURIComponent(raw) === fragment) return a;
      } catch {
        // Malformed fragment already handled by exact raw match above.
      }
    }
    return undefined;
  };
  for (const frag of hashAudit.malformedFragments) {
    const linkEl = findHashLink(frag);
    pushFinding(
      {
        rule: "hash-target-visible",
        subrule: "malformed-fragment",
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: linkEl ? describeElement(linkEl) : stageSelector,
        label: `#${frag}`,
        message: `Malformed #hash fragment: #${frag}.`,
        evidence: { fragment: frag },
      },
      linkEl ?? stageEl,
    );
  }
  for (const id of hashAudit.missingTargets) {
    const linkEl = findHashLink(id);
    pushFinding(
      {
        rule: "hash-target-visible",
        subrule: "missing-target",
        severity: "error",
        category: "normative-spec",
        scope: "static",
        selector: linkEl ? describeElement(linkEl) : stageSelector,
        label: `#${id}`,
        message: `Missing #hash target: #${id}.`,
        evidence: { targetId: id },
      },
      linkEl ?? stageEl,
    );
  }
  for (const id of hashAudit.nonFocusableTargets) {
    const targetEl = doc.getElementById(id) ?? undefined;
    pushFinding(
      {
        rule: "hash-target-visible",
        subrule: "non-focusable-target",
        severity: "warning",
        category: "normative-spec",
        scope: "static",
        selector: targetEl ? describeElement(targetEl) : `#${id}`,
        label: `#${id}`,
        message: `Non-focusable #hash target: #${id} (add tabindex="-1").`,
        evidence: { targetId: id },
      },
      targetEl,
    );
  }
  for (const id of hashAudit.missingArrivalStyle) {
    const targetEl = doc.getElementById(id) ?? undefined;
    pushFinding(
      {
        rule: "hash-target-visible",
        subrule: "missing-arrival-style",
        severity: "warning",
        category: "normative-spec",
        scope: "static",
        selector: targetEl ? describeElement(targetEl) : `#${id}`,
        label: `#${id}`,
        message: `Negative-tabindex #hash target (#${id}) lacks visible :target, :target:focus, :focus-visible, or :focus styling.`,
        evidence: { targetId: id },
      },
      targetEl,
    );
  }
  for (const id of hashAudit.missingScrollMargin) {
    const targetEl = doc.getElementById(id) ?? undefined;
    pushFinding(
      {
        rule: "hash-target-visible",
        subrule: "missing-scroll-margin",
        severity: "warning",
        category: "normative-spec",
        scope: "static",
        selector: targetEl ? describeElement(targetEl) : `#${id}`,
        label: `#${id}`,
        message: `WCAG 2.4.11 advisory: #hash target (#${id}) lacks sticky-header scroll clearance. Set html { scroll-padding-block-start } (or scroll-margin-block-start on targets, or use @design-axioms/layout Shell) so anchored headings clear the sticky bar.`,
        evidence: { targetId: id },
      },
      targetEl,
    );
  }
  const hashIssues: string[] = [];
  if (hashAudit.malformedFragments.length > 0) {
    hashIssues.push(
      `Malformed #hash fragment(s): #${hashAudit.malformedFragments.join(", #")}`,
    );
  }
  if (hashAudit.missingTargets.length > 0) {
    hashIssues.push(
      `Missing #hash target(s): #${hashAudit.missingTargets.join(", #")}`,
    );
  }
  if (hashAudit.nonFocusableTargets.length > 0) {
    hashIssues.push(
      `Non-focusable #hash target(s): #${hashAudit.nonFocusableTargets.join(", #")} (add tabindex="-1")`,
    );
  }
  if (hashAudit.missingArrivalStyle.length > 0) {
    hashIssues.push(
      `Negative-tabindex #hash target(s) (#${hashAudit.missingArrivalStyle.join(", #")}) lack visible :target, :target:focus, :focus-visible, or :focus styling`,
    );
  }
  if (hashAudit.missingScrollMargin.length > 0) {
    hashIssues.push(
      `WCAG 2.4.11 advisory: #hash target(s) (#${hashAudit.missingScrollMargin.join(", #")}) lack scroll-margin-block-start under a fixed/sticky header`,
    );
  }

  let hashStatus: AuditStatus = "pass";
  let hashDetail: string;
  if (
    hashAudit.malformedFragments.length > 0 ||
    hashAudit.missingTargets.length > 0
  ) {
    hashStatus = "fail";
    hashDetail = hashIssues.join(" | ");
  } else if (
    hashAudit.nonFocusableTargets.length > 0 ||
    hashAudit.missingArrivalStyle.length > 0 ||
    hashAudit.missingScrollMargin.length > 0
  ) {
    hashStatus = "warn";
    hashDetail = hashIssues.join(" | ");
  } else if (hashAudit.linksChecked > 0) {
    const gapNote =
      hashAudit.focusVisibleOnlyAdvisories.length > 0
        ? ` (engine-gap note: #${hashAudit.focusVisibleOnlyAdvisories.join(", #")} uses :focus-visible without :target/:focus; add :target for mouse hash arrival)`
        : "";
    hashDetail = hashAudit.unverifiedDueToCors
      ? `Checked ${hashAudit.linksChecked} local #hash destination(s) exist and are focusable; arrival CSS could not be fully read due to cross-origin stylesheets.`
      : `Verified ${hashAudit.linksChecked} local #hash destination(s) exist, are focusable, and declare visible arrival styling${gapNote}.`;
  } else {
    hashDetail = "No local #hash destination links present to check.";
  }
  results.push({
    id: "hash-target-visible",
    title: "Hash destination reachability and visible arrival",
    category: "normative-spec",
    scope: "static",
    status: hashStatus,
    detail: hashDetail,
  });

  // 9. target-size-minimum (normative-spec for hard fails, model-advisory for coarse warns)
  for (const issue of spacing.hardFailures) {
    pushFinding(
      {
        rule: "target-size-minimum",
        subrule: issue.type,
        severity: "error",
        category: issue.category,
        scope: "static",
        selector: describeElement(issue.el),
        label: issue.label,
        message: `${issue.label}: ${issue.detail}`,
        evidence: { tier: issue.tier, type: issue.type },
      },
      issue.el,
    );
  }
  for (const issue of spacing.coarseWarnings) {
    pushFinding(
      {
        rule: "target-size-minimum",
        subrule: issue.type,
        severity: "warning",
        category: issue.category,
        scope: "static",
        selector: describeElement(issue.el),
        label: issue.label,
        message: `${issue.label}: ${issue.detail}`,
        evidence: { tier: issue.tier, type: issue.type },
      },
      issue.el,
    );
  }
  let spacingStatus: AuditStatus = "pass";
  let spacingDetail = `Target separation clean across ${spacing.totalStops} interactive stop(s) (0 overlaps, 0 WCAG 2.5.8 failures, 0 coarse advisories).`;
  const firstHard = spacing.hardFailures[0];
  const firstWarn = spacing.coarseWarnings[0];
  if (firstHard) {
    spacingStatus = "fail";
    spacingDetail = `${spacing.hardFailures.length} normative target-separation violation(s): ${firstHard.label} (${firstHard.detail}).`;
  } else if (firstWarn) {
    spacingStatus = "warn";
    spacingDetail = `${spacing.coarseWarnings.length} coarse-input advisory warning(s): ${firstWarn.label} (${firstWarn.detail}).`;
  }
  results.push({
    id: "target-size-minimum",
    title: "Non-overlapping targets and WCAG 2.5.8 spacing",
    category: firstHard
      ? "normative-spec"
      : firstWarn
        ? "model-advisory"
        : "normative-spec",
    scope: "static",
    status: spacingStatus,
    detail: spacingDetail,
  });

  // 10. scrollable-region-focusable (normative-spec)
  let scrollStatus: AuditStatus = "pass";
  const scrollIssues: string[] = [];
  for (const [index, region] of surface.scrollRegions.entries()) {
    const { el, tabindex, hasSequentialFocusableDescendant } = region;
    if (hasSequentialFocusableDescendant) continue;
    if (
      tabindex === -1 &&
      (el.getRootNode() as Document | ShadowRoot).activeElement === el
    )
      continue;

    const selector = describeElement(el);
    const optedOut = tabindex !== null && tabindex < 0;
    const outcome = optedOut
      ? undefined
      : observed.scrollRegions?.find(
          (entry) => entry.index === index && entry.selector === selector,
        )?.outcome;
    const skipped = outcome === "skipped";
    const inconclusive =
      outcome === "inconclusive" || outcome === "positive-tabindex";
    // Native focus in one engine cannot establish portability to WebKit.
    if (tabindex !== null && tabindex >= 0 && !skipped && !inconclusive)
      continue;

    const messages: string[] = [];
    if (skipped) {
      messages.push(
        `Tab skipped overflowing scroll container ${selector}; its clipped content is unreachable by keyboard (WCAG 2.1.1).`,
      );
      scrollStatus = "fail";
    } else {
      if (scrollStatus === "pass") scrollStatus = "warn";
      if (tabindex === null || optedOut) {
        messages.push(
          `Overflowing scroll container ${selector} has no sequentially focusable descendant and ${optedOut ? `tabindex="${tabindex}" excludes it from Tab order` : "no valid tabindex"}. WebKit will not make it a Tab stop (WebKit #190870). Use <axiomatic-scroll> or a Layout Shelf, which add tabindex="0" only while overflowing.`,
        );
      }
      if (inconclusive) {
        messages.push(
          `Tab reachability of ${selector} was not verified${outcome === "positive-tabindex" ? " because the page uses positive tabindex" : " within the probe budget"}.`,
        );
      }
    }
    const message = messages.join(" ");
    scrollIssues.push(message);
    pushFinding(
      {
        rule: "scrollable-region-focusable",
        subrule: skipped
          ? "tab-skipped"
          : inconclusive
            ? "tab-unverified"
            : "missing-scroll-stop",
        severity: skipped ? "error" : "warning",
        category: "normative-spec",
        scope: skipped || inconclusive ? "behavioral" : "static",
        selector,
        label: selector,
        message,
        evidence: { tabindex, outcome },
      },
      el,
    );
  }
  results.push({
    id: "scrollable-region-focusable",
    title: "Scrollable regions are keyboard reachable",
    category: "normative-spec",
    scope: "static",
    status: scrollStatus,
    detail:
      scrollIssues.join(" | ") ||
      `No missing keyboard stops across ${surface.scrollRegions.length} overflowing scroll region(s).`,
  });

  // 11. read-only-audit (axiomatic-policy — verified via live MutationObserver.takeRecords())
  const mutated = observed.observerMutatedDom === true || observedMutations > 0;
  let readOnlyStatus: AuditStatus;
  let readOnlyDetail: string;
  if (mutated) {
    readOnlyStatus = "fail";
    readOnlyDetail = `Audit mutated inspected DOM (${observedMutations} MutationObserver record(s)).`;
    pushFinding(
      {
        rule: "read-only-audit",
        subrule: "dom-mutated",
        severity: "error",
        category: "axiomatic-policy",
        scope: "static",
        selector: stageSelector,
        label: "read-only audit",
        message: readOnlyDetail,
        evidence: { observedMutations },
      },
      stageEl,
    );
  } else if (observerSupported || observed.observerMutatedDom === false) {
    readOnlyStatus = "pass";
    readOnlyDetail =
      "Verified 0 DOM mutations via MutationObserver.takeRecords() during audit.";
  } else {
    readOnlyStatus = "not-probed";
    readOnlyDetail =
      "MutationObserver unavailable; non-mutation could not be verified.";
  }
  results.push({
    id: "read-only-audit",
    title: "Audit leaves inspected DOM untouched",
    category: "axiomatic-policy",
    scope: "static",
    status: readOnlyStatus,
    detail: readOnlyDetail,
  });

  return {
    surface,
    results,
    findings,
    spacing,
    hashAudit,
    switchStats,
  };
}

/** Convert an `AuditSnapshotResult` into pure JSON with zero DOM handles. */
export function serializeAuditSnapshot(
  snapshot: AuditSnapshotResult,
): SerializedAuditSnapshot {
  const readOnly = snapshot.results.find((r) => r.id === "read-only-audit");
  const domUnchanged =
    readOnly?.status === "pass"
      ? true
      : readOnly?.status === "fail"
        ? false
        : null;

  let pass = 0;
  let warn = 0;
  let fail = 0;
  let notProbed = 0;
  for (const r of snapshot.results) {
    if (r.status === "pass") pass++;
    else if (r.status === "warn") warn++;
    else if (r.status === "fail") fail++;
    else notProbed++;
  }

  return {
    passed: fail === 0,
    domUnchanged,
    counts: {
      stops: snapshot.surface.stops.length,
      nonSemanticStops: snapshot.surface.stops.filter((s) => s.nonSemantic)
        .length,
      overlays: snapshot.surface.overlays.length,
      regions: snapshot.surface.regions.length,
      pass,
      warn,
      fail,
      notProbed,
    },
    results: snapshot.results.map((r) => ({ ...r })),
    findings: snapshot.findings.map(({ el: _el, ...rest }) => ({ ...rest })),
    hardFailures: snapshot.spacing.hardFailures.map((issue) => ({
      tier: issue.tier,
      category: issue.category,
      type: issue.type,
      label: issue.label,
      detail: issue.detail,
    })),
    coarseWarnings: snapshot.spacing.coarseWarnings.map((issue) => ({
      tier: issue.tier,
      category: issue.category,
      type: issue.type,
      label: issue.label,
      detail: issue.detail,
    })),
    hashAudit: snapshot.hashAudit,
    switchStats: snapshot.switchStats,
    stops: snapshot.surface.stops.map(({ el: _el, ...rest }) => rest),
    overlays: snapshot.surface.overlays.map(({ el: _el, ...rest }) => rest),
    regions: snapshot.surface.regions.map(({ el: _el, ...rest }) => rest),
  };
}
