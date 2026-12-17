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
} from "./internal/target-separation.ts";
import {
  AUDIT_RULES,
  type AuditCategory,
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
  type RecoveredStop,
  type SerializedAuditSnapshot,
  type SerializedOverlay,
  type SerializedRegion,
  type SerializedSpacingIssue,
  type SerializedStop,
  type SpacingIssue,
  type SwitchScanStats,
  type TargetSeparationResult,
} from "./internal/types.ts";

export {
  AUDIT_RULES,
  INTERACTIVE_SELECTOR,
  buildAgentYaml,
  circleIntersectsRect,
  computeHashDestinationAudit,
  computeSpatialNavNext,
  computeSwitchScanStats,
  computeTargetSeparation,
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
  RecoveredStop,
  SerializedAuditSnapshot,
  SerializedOverlay,
  SerializedRegion,
  SerializedSpacingIssue,
  SerializedStop,
  SpacingIssue,
  SwitchScanStats,
  TargetSeparationResult,
};

/**
 * Audits `stageEl` for web-native interaction rules.
 * Never mutates DOM/ARIA/tabindex (verified via `MutationObserver.takeRecords()`).
 * Behavioral rules ALWAYS report `"not-probed"` unless observed evidence is provided.
 */
export function auditSnapshot(
  stageEl: Element,
  observed: ObservedRuntimeEvidence = {},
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
    spacing = computeTargetSeparation(stageEl, surface);
    switchStats = computeSwitchScanStats(stageEl, surface);
  } finally {
    if (mutationObserver) {
      observedMutations = mutationObserver.takeRecords().length;
      mutationObserver.disconnect();
    }
  }

  const results: AuditResultItem[] = [];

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
        nestedViolations.push(
          `${stop.accName || stop.tag} inside ${getAccessibleName(anc) || anc.tagName.toLowerCase()}`,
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

  // 10. read-only-audit (axiomatic-policy — verified via live MutationObserver.takeRecords())
  const mutated = observed.observerMutatedDom === true || observedMutations > 0;
  let readOnlyStatus: AuditStatus;
  let readOnlyDetail: string;
  if (mutated) {
    readOnlyStatus = "fail";
    readOnlyDetail = `Audit mutated inspected DOM (${observedMutations} MutationObserver record(s)).`;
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
