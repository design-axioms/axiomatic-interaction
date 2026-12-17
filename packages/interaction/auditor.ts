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

import { computeAccessibleName, getRole } from "dom-accessibility-api";

export const INTERACTIVE_SELECTOR = [
  "a[href]",
  "button",
  "summary",
  "input:not([type='hidden'])",
  "select",
  "textarea",
  "[role='button']",
  "[role='link']",
  "[role='tab']",
  "[role='option']",
  "[role='slider']",
  "[role='checkbox']",
  "[role='switch']",
  "[role='menuitem']",
  "[role='menuitemcheckbox']",
  "[role='menuitemradio']",
  "[role='radio']",
  "[role='combobox']",
  "[role='textbox']",
  "[role='spinbutton']",
  "[role='searchbox']",
  "[role='treeitem']",
  "[role='separator'][tabindex]",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

const NATIVE_INTERACTIVE_TAGS = new Set([
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
]);

const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "tab",
  "option",
  "slider",
  "checkbox",
  "switch",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "radio",
  "combobox",
  "textbox",
  "spinbutton",
  "searchbox",
  "treeitem",
  "separator",
]);

const CONTAINER_NON_INTERACTIVE_ROLES = new Set([
  "region",
  "tabpanel",
  "navigation",
  "main",
  "complementary",
  "dialog",
  "alertdialog",
  "document",
  "application",
  "article",
  "banner",
  "contentinfo",
  "search",
]);

const RESIZE_CURSORS = new Set([
  "ew-resize",
  "col-resize",
  "ns-resize",
  "row-resize",
  "nwse-resize",
  "nesw-resize",
]);

export type AuditStatus = "pass" | "warn" | "fail" | "not-probed";
export type AuditCategory =
  "normative-spec" | "axiomatic-policy" | "model-advisory";
export type AuditScope = "static" | "behavioral";

export type AuditRuleId =
  | "no-nested-interactive"
  | "semantic-controls-and-toggles"
  | "native-close-request"
  | "explore-without-commit"
  | "state-survives-resize"
  | "focus-survives-close"
  | "pointer-drag-parity"
  | "hash-target-visible"
  | "target-size-minimum"
  | "read-only-audit";

export interface AuditRuleMeta {
  readonly id: AuditRuleId;
  readonly title: string;
  readonly category: AuditCategory;
  readonly scope: AuditScope;
}

export const AUDIT_RULES: readonly AuditRuleMeta[] = [
  {
    id: "no-nested-interactive",
    title: "No nested interactive controls",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "semantic-controls-and-toggles",
    title: "Semantic controls and stable toggles",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "native-close-request",
    title: "Native CloseRequest dismissal",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "explore-without-commit",
    title: "Focus exploration does not commit via script",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "state-survives-resize",
    title: "Controls and state survive viewport resize",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "focus-survives-close",
    title: "Modal containment and focus recovery",
    category: "normative-spec",
    scope: "behavioral",
  },
  {
    id: "pointer-drag-parity",
    title: "Pointer, drag, and hover parity (static)",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "hash-target-visible",
    title: "Hash destination reachability and visible arrival",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "target-size-minimum",
    title: "Non-overlapping targets and WCAG 2.5.8 spacing",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "read-only-audit",
    title: "Audit leaves inspected DOM untouched",
    category: "axiomatic-policy",
    scope: "static",
  },
] as const;

export interface BoxRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  readonly cx: number;
  readonly cy: number;
}

export interface RecoveredStop {
  readonly el: HTMLElement;
  readonly id: string | null;
  readonly tag: string;
  readonly role: string;
  readonly accName: string;
  readonly tabindex: string | null;
  readonly sequentiallyFocusable: boolean;
  readonly disabled: boolean;
  readonly nativelyDisabled: boolean;
  readonly ariaDisabled: boolean;
  readonly pressed: string | null;
  readonly selected: string | null;
  readonly checked: string | null;
  readonly current: string | null;
  readonly nonSemantic: boolean;
  readonly nonSemanticReason: string | null;
  readonly rect: BoxRect;
}

export interface SerializedStop {
  readonly id: string | null;
  readonly tag: string;
  readonly role: string;
  readonly accName: string;
  readonly tabindex: string | null;
  readonly sequentiallyFocusable: boolean;
  readonly disabled: boolean;
  readonly nativelyDisabled: boolean;
  readonly ariaDisabled: boolean;
  readonly pressed: string | null;
  readonly selected: string | null;
  readonly checked: string | null;
  readonly current: string | null;
  readonly nonSemantic: boolean;
  readonly nonSemanticReason: string | null;
  readonly rect: BoxRect;
}

export interface RecoveredOverlay {
  readonly el: HTMLElement;
  readonly id: string | null;
  readonly tag: string;
  readonly open: boolean;
  readonly modal: boolean;
  readonly contained: boolean;
  readonly closeChannel:
    | "native-dialog"
    | "native-popover-auto"
    | "native-popover-hint"
    | "custom-non-native";
}

export interface SerializedOverlay {
  readonly id: string | null;
  readonly tag: string;
  readonly open: boolean;
  readonly modal: boolean;
  readonly contained: boolean;
  readonly closeChannel: RecoveredOverlay["closeChannel"];
}

export interface RecoveredRegion {
  readonly el: HTMLElement;
  readonly role: string;
  readonly name: string;
  readonly rect: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

export interface SerializedRegion {
  readonly role: string;
  readonly name: string;
  readonly rect: RecoveredRegion["rect"];
}

export interface AuditSurface {
  readonly stops: RecoveredStop[];
  readonly overlays: RecoveredOverlay[];
  readonly regions: RecoveredRegion[];
  readonly pointerCursorSuspects: readonly HTMLElement[];
}

export interface SpacingIssue {
  readonly tier: "hard-fail" | "coarse-warn";
  readonly category: "normative-spec" | "model-advisory";
  readonly type: "overlap" | "wcag-258" | "small-target" | "crowded-pair";
  readonly el: HTMLElement;
  readonly label: string;
  readonly detail: string;
}

export interface SerializedSpacingIssue {
  readonly tier: SpacingIssue["tier"];
  readonly category: SpacingIssue["category"];
  readonly type: SpacingIssue["type"];
  readonly label: string;
  readonly detail: string;
}

export interface TargetSeparationResult {
  readonly totalStops: number;
  readonly hardFailures: SpacingIssue[];
  readonly coarseWarnings: SpacingIssue[];
  readonly issues: SpacingIssue[];
}

export interface HashDestinationAudit {
  readonly linksChecked: number;
  readonly malformedFragments: string[];
  readonly missingTargets: string[];
  readonly nonFocusableTargets: string[];
  /** Targets lacking any visible :target, :target:focus, :focus-visible, or :focus rule. */
  readonly missingArrivalStyle: string[];
  /**
   * Advisory: tabindex="-1" targets whose only visible indicator is :focus-visible
   * (without :target or :focus), which Chromium/Firefox may suppress on mouse hash jumps.
   */
  readonly focusVisibleOnlyAdvisories: string[];
  /** Advisory (WCAG 2.4.11): targets without scroll-margin-block-start under a fixed/sticky header. */
  readonly missingScrollMargin: string[];
  readonly unverifiedDueToCors?: boolean;
}

export interface SwitchScanStats {
  readonly hasGroups: boolean;
  readonly groupCount: number;
  readonly stopCount: number;
  readonly flatStepsWorst: number;
  readonly flatStepsAvg: string;
  readonly groupStepsWorst: number;
  readonly groupStepsAvg: string;
}

export interface AuditResultItem {
  readonly id: AuditRuleId;
  readonly title: string;
  readonly category: AuditCategory;
  readonly scope: AuditScope;
  status: AuditStatus;
  detail: string;
}

export interface ObservedRuntimeEvidence {
  readonly labelSwapInvokes?: readonly string[] | undefined;
  readonly closeRequestFailed?: boolean | undefined;
  readonly closeRequestVerified?: boolean | undefined;
  readonly committedOnExplore?: boolean | undefined;
  readonly exploreWithoutCommitVerified?: boolean | undefined;
  readonly stateSurvivalFailed?: string | undefined;
  readonly stateSurvivalVerified?: boolean | undefined;
  readonly focusDroppedToBody?: boolean | undefined;
  readonly focusReturnVerified?: boolean | undefined;
  readonly observerMutatedDom?: boolean | undefined;
}

export interface AuditSnapshotResult {
  readonly surface: AuditSurface;
  readonly results: AuditResultItem[];
  readonly spacing: TargetSeparationResult;
  readonly hashAudit: HashDestinationAudit;
  readonly switchStats: SwitchScanStats;
}

export interface SerializedAuditSnapshot {
  readonly passed: boolean;
  readonly domUnchanged: boolean | null;
  readonly counts: {
    readonly stops: number;
    readonly nonSemanticStops: number;
    readonly overlays: number;
    readonly regions: number;
    readonly pass: number;
    readonly warn: number;
    readonly fail: number;
    readonly notProbed: number;
  };
  readonly results: AuditResultItem[];
  readonly hardFailures: SerializedSpacingIssue[];
  readonly coarseWarnings: SerializedSpacingIssue[];
  readonly hashAudit: HashDestinationAudit;
  readonly switchStats: SwitchScanStats;
  readonly stops: SerializedStop[];
  readonly overlays: SerializedOverlay[];
  readonly regions: SerializedRegion[];
}

function parseTabIndex(attr: string | null): number | null {
  if (attr === null) return null;
  const trimmed = attr.trim();
  if (!/^[+-]?\d+$/.test(trimmed)) return null;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function isFormControlTag(tag: string): boolean {
  return (
    tag === "button" ||
    tag === "input" ||
    tag === "select" ||
    tag === "textarea" ||
    tag === "fieldset"
  );
}

function isInsideDisabledFieldset(el: Element): boolean {
  let cur: Element | null = el.parentElement;
  while (cur) {
    if (
      cur.tagName.toLowerCase() === "fieldset" &&
      cur.hasAttribute("disabled")
    ) {
      let firstLegend: Element | null = null;
      for (const child of cur.children) {
        if (child.tagName.toLowerCase() === "legend") {
          firstLegend = child;
          break;
        }
      }
      if (!(firstLegend && (el === firstLegend || firstLegend.contains(el)))) {
        return true;
      }
    }
    cur = cur.parentElement;
  }
  return false;
}

/** True when HTML natively disables the control (removed from focus order). */
export function isNativelyDisabled(el: Element): boolean {
  if (el.hasAttribute("disabled")) return true;
  if (
    isFormControlTag(el.tagName.toLowerCase()) &&
    isInsideDisabledFieldset(el)
  ) {
    return true;
  }
  return false;
}

/** True when ARIA marks the control unavailable while keeping it focusable. */
export function isAriaDisabled(el: Element): boolean {
  return el.getAttribute("aria-disabled") === "true";
}

/** True when either natively disabled or `aria-disabled="true"`. */
export function isElementDisabled(el: Element): boolean {
  return isNativelyDisabled(el) || isAriaDisabled(el);
}

export function isElementVisible(
  el: Element | null | undefined,
): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  const view = el.ownerDocument?.defaultView;
  const HtmlCtor = view?.HTMLElement ?? HTMLElement;
  if (!(el instanceof HtmlCtor)) return false;
  if (el.closest("[inert]")) return false;
  if (typeof el.checkVisibility === "function") {
    return el.checkVisibility({
      checkOpacity: false,
      checkVisibilityCSS: true,
    });
  }
  if (view) {
    const st = view.getComputedStyle(el);
    if (st.display === "none" || st.visibility === "hidden") return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function getEffectiveRole(el: Element): string {
  try {
    const mapped = getRole(el);
    if (mapped) return mapped;
  } catch {
    // Fall back for synthetic nodes
  }
  // HTML-AAM maps generic [popover] containers to minimum role "group".
  if (el.hasAttribute("popover")) return "group";
  const tag = el.tagName.toLowerCase();
  if (tag === "summary") return "button";
  if (tag === "dialog") return "dialog";
  return "generic";
}

export function getAccessibleName(el: Element): string {
  try {
    return computeAccessibleName(el).replace(/\s+/g, " ").trim();
  } catch {
    return (
      el.getAttribute("aria-label")?.trim() ||
      (el.textContent ?? "").replace(/\s+/g, " ").trim()
    );
  }
}

function getAllStyleSheets(stageEl: Element): CSSStyleSheet[] {
  const doc = stageEl.ownerDocument;
  const sheets: CSSStyleSheet[] = [];
  const seen = new Set<CSSStyleSheet>();
  const add = (sheet: CSSStyleSheet) => {
    if (!seen.has(sheet)) {
      seen.add(sheet);
      sheets.push(sheet);
    }
  };
  for (const sheet of doc.styleSheets) add(sheet);
  if (Array.isArray(doc.adoptedStyleSheets)) {
    for (const sheet of doc.adoptedStyleSheets) add(sheet);
  }
  const rootNode = stageEl.getRootNode();
  if (
    rootNode !== doc &&
    "adoptedStyleSheets" in rootNode &&
    Array.isArray((rootNode as ShadowRoot).adoptedStyleSheets)
  ) {
    for (const sheet of (rootNode as ShadowRoot).adoptedStyleSheets) add(sheet);
  }
  return sheets;
}

function toBoxRect(rect: DOMRect): BoxRect {
  return {
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    width: rect.width,
    height: rect.height,
    cx: rect.left + rect.width / 2,
    cy: rect.top + rect.height / 2,
  };
}

function fmtPx(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/**
 * Pure geometry test: returns true iff a circle centered at `(cx, cy)` with `radius`
 * intersects the axis-aligned rectangle `rect` (strict intersection; tangent does not intersect).
 */
export function circleIntersectsRect(
  cx: number,
  cy: number,
  radius: number,
  rect: Pick<BoxRect, "left" | "top" | "right" | "bottom">,
): boolean {
  const nearestX = Math.max(rect.left, Math.min(cx, rect.right));
  const nearestY = Math.max(rect.top, Math.min(cy, rect.bottom));
  return Math.hypot(cx - nearestX, cy - nearestY) < radius - 1e-6;
}

/**
 * WCAG 2.5.8 spacing exception collision test for an undersized target `a` (`< 24px` width or height)
 * against another target `b`. Checks:
 * 1. Circle(a, r=12) intersecting Rect(b)
 * 2. When `bIsUndersized` is true, Circle(a, r=12) intersecting Circle(b, r=12) (center distance < 24)
 */
export function wcag258CircleCollides(
  a: BoxRect,
  b: BoxRect,
  bIsUndersized: boolean,
): boolean {
  if (circleIntersectsRect(a.cx, a.cy, 12, b)) {
    return true;
  }
  if (bIsUndersized && Math.hypot(a.cx - b.cx, a.cy - b.cy) < 24 - 1e-6) {
    return true;
  }
  return false;
}

function isScrollableContainer(el: HTMLElement): boolean {
  const view = el.ownerDocument.defaultView;
  if (!view) return false;
  const style = view.getComputedStyle(el);
  const ox = style.overflowX;
  const oy = style.overflowY;
  const allowsScroll =
    ox === "auto" || ox === "scroll" || oy === "auto" || oy === "scroll";
  if (!allowsScroll) return false;
  return (
    el.scrollHeight > el.clientHeight + 2 || el.scrollWidth > el.clientWidth + 2
  );
}

function detectNonSemanticReason(
  el: HTMLElement,
  role: string,
  tabIndexAttr: string | null,
): string | null {
  const tag = el.tagName.toLowerCase();
  const parsedTi = parseTabIndex(tabIndexAttr);
  if (tag === "a" && !el.hasAttribute("href")) {
    if (INTERACTIVE_ROLES.has(role) && parsedTi !== null && parsedTi >= 0) {
      return null;
    }
    return "<a> without href behaves non-semantically unless given an interactive role and tabindex >= 0";
  }
  if (NATIVE_INTERACTIVE_TAGS.has(tag)) return null;
  if (INTERACTIVE_ROLES.has(role)) return null;
  if (el.hasAttribute("onclick")) {
    return `<${tag}> uses onclick without semantic control element or interactive ARIA role`;
  }
  if (CONTAINER_NON_INTERACTIVE_ROLES.has(role)) return null;
  if (parsedTi !== null && parsedTi >= 0 && !isScrollableContainer(el)) {
    return `<${tag} tabindex="${tabIndexAttr}"> is focusable without an interactive ARIA role or scroll container`;
  }
  return null;
}

function isModalContained(dlg: HTMLElement, stageEl: Element): boolean {
  if (dlg.tagName.toLowerCase() === "dialog") {
    try {
      if (dlg.matches(":modal")) return true;
    } catch {
      // Ignore environments without :modal
    }
  }
  for (const el of stageEl.querySelectorAll(INTERACTIVE_SELECTOR)) {
    if (!dlg.contains(el) && isElementVisible(el)) {
      return false;
    }
  }
  return true;
}

function findPointerCursorSuspects(
  stageEl: Element,
  alreadyTracked: ReadonlySet<Element>,
): HTMLElement[] {
  const view = stageEl.ownerDocument.defaultView;
  if (!view) return [];
  const suspects: HTMLElement[] = [];
  for (const el of stageEl.querySelectorAll("div, span")) {
    if (!(el instanceof HTMLElement)) continue;
    if (alreadyTracked.has(el) || !isElementVisible(el)) continue;
    if (el.getAttribute("aria-hidden") === "true") continue;
    if (el.closest(`label, summary, ${INTERACTIVE_SELECTOR}`)) continue;
    if (el.querySelector(INTERACTIVE_SELECTOR)) continue;
    const text = (el.textContent || "").replace(/\s+/g, " ").trim();
    if (!text || text.length > 48) continue;
    const cursor = view.getComputedStyle(el).cursor;
    if (cursor === "pointer") {
      suspects.push(el);
    }
  }
  return suspects;
}

function readCheckedState(el: HTMLElement): string | null {
  const ariaChecked = el.getAttribute("aria-checked");
  if (ariaChecked !== null) return ariaChecked;
  if (el.tagName.toLowerCase() === "input") {
    const type = (el.getAttribute("type") || "").toLowerCase();
    if (type === "radio" || type === "checkbox") {
      return (el as HTMLInputElement).checked ? "true" : "false";
    }
  }
  return null;
}

export function recoverAuditSurface(stageEl: Element): AuditSurface {
  const stops: RecoveredStop[] = [];
  const trackedEls = new Set<Element>();

  const candidateSet = new Set<Element>([
    ...stageEl.querySelectorAll(INTERACTIVE_SELECTOR),
    ...stageEl.querySelectorAll(
      "div[onclick], span[onclick], li[onclick], p[onclick], section[onclick], article[onclick]",
    ),
  ]);

  for (const el of candidateSet) {
    if (!isElementVisible(el)) continue;
    const role = getEffectiveRole(el);
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const tabIndexAttr = el.getAttribute("tabindex");
    const parsedTi = parseTabIndex(tabIndexAttr);
    const tag = el.tagName.toLowerCase();
    const isNativeControl =
      (tag === "a" && el.hasAttribute("href")) ||
      tag === "button" ||
      tag === "input" ||
      tag === "select" ||
      tag === "textarea" ||
      tag === "summary";

    if (
      !isNativeControl &&
      !INTERACTIVE_ROLES.has(role) &&
      !el.hasAttribute("onclick") &&
      parsedTi !== null &&
      parsedTi < 0
    ) {
      continue;
    }

    const nativelyDisabled = isNativelyDisabled(el);
    const ariaDisabled = isAriaDisabled(el);
    const disabled = nativelyDisabled || ariaDisabled;
    // aria-disabled="true" keeps focusability (used for boundary buttons / Reset);
    // only native disabled removes an element from sequential focus order.
    const isNativeFocusable = isNativeControl && !nativelyDisabled;
    const isSequentiallyFocusable =
      !nativelyDisabled &&
      ((isNativeFocusable && (parsedTi === null || parsedTi >= 0)) ||
        (parsedTi !== null && parsedTi >= 0));

    const nonSemanticReason = detectNonSemanticReason(el, role, tabIndexAttr);
    trackedEls.add(el);

    stops.push({
      el,
      id: el.id || null,
      tag,
      role,
      accName: getAccessibleName(el),
      tabindex: tabIndexAttr,
      sequentiallyFocusable: isSequentiallyFocusable,
      disabled,
      nativelyDisabled,
      ariaDisabled,
      pressed: el.getAttribute("aria-pressed"),
      selected: el.getAttribute("aria-selected"),
      checked: readCheckedState(el),
      current: el.getAttribute("aria-current"),
      nonSemantic: nonSemanticReason !== null,
      nonSemanticReason,
      rect: toBoxRect(rect),
    });
  }

  const pointerCursorSuspects = findPointerCursorSuspects(stageEl, trackedEls);

  const overlays: RecoveredOverlay[] = [];
  const seenOverlays = new Set<Element>();
  for (const dlg of stageEl.querySelectorAll(
    "dialog, [popover], [role='dialog'], [role='alertdialog'], [aria-modal='true']",
  )) {
    if (!(dlg instanceof HTMLElement) || seenOverlays.has(dlg)) continue;
    seenOverlays.add(dlg);
    const tag = dlg.tagName.toLowerCase();
    const popoverAttr = dlg.hasAttribute("popover")
      ? (dlg.getAttribute("popover") ?? "").toLowerCase()
      : null;
    const isPopoverOpen =
      popoverAttr !== null &&
      (() => {
        try {
          return dlg.matches(":popover-open");
        } catch {
          return false;
        }
      })();
    // <dialog popover="auto"> opens via :popover-open without setting [open].
    const isOpen =
      tag === "dialog"
        ? dlg.hasAttribute("open") || isPopoverOpen
        : popoverAttr !== null
          ? isPopoverOpen
          : isElementVisible(dlg);

    let closeChannel: RecoveredOverlay["closeChannel"] = "custom-non-native";
    if (popoverAttr === "" || popoverAttr === "auto") {
      closeChannel = "native-popover-auto";
    } else if (popoverAttr === "hint") {
      closeChannel = "native-popover-hint";
    } else if (tag === "dialog") {
      closeChannel =
        dlg.getAttribute("closedby")?.toLowerCase() === "none"
          ? "custom-non-native"
          : "native-dialog";
    }

    const isNativeModalDialog =
      tag === "dialog" &&
      (() => {
        try {
          return dlg.matches(":modal");
        } catch {
          return false;
        }
      })();
    const modal =
      isNativeModalDialog || dlg.getAttribute("aria-modal") === "true";

    overlays.push({
      el: dlg,
      id: dlg.id || null,
      tag,
      open: isOpen,
      modal,
      contained: isOpen && modal ? isModalContained(dlg, stageEl) : true,
      closeChannel,
    });
  }

  const regions: RecoveredRegion[] = [
    ...stageEl.querySelectorAll(
      "nav, article[aria-labelledby], section[aria-labelledby], [role='region'], [role='tablist'], fieldset",
    ),
  ]
    .filter((el): el is HTMLElement => isElementVisible(el))
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        el,
        role: getEffectiveRole(el),
        name: getAccessibleName(el),
        rect: {
          left: Math.round(r.left),
          top: Math.round(r.top),
          width: Math.round(r.width),
          height: Math.round(r.height),
        },
      };
    });

  return { stops, overlays, regions, pointerCursorSuspects };
}

export function computeSpatialNavNext(
  stageEl: Element,
  currentEl: Element | null,
  direction: "up" | "down" | "left" | "right",
): HTMLElement | null {
  const { stops } = recoverAuditSurface(stageEl);
  const candidates = stops.filter(
    (s) =>
      !s.nonSemantic &&
      !s.nativelyDisabled &&
      (s.sequentiallyFocusable || s.el === currentEl),
  );
  const first = candidates[0];
  if (!first) return null;
  const curMatch = currentEl
    ? candidates.find((c) => c.el === currentEl)
    : undefined;
  if (!curMatch) {
    return first.el;
  }
  const cur = curMatch.rect;
  const dirVec: readonly [number, number] =
    direction === "right"
      ? [1, 0]
      : direction === "left"
        ? [-1, 0]
        : direction === "down"
          ? [0, 1]
          : [0, -1];

  let best: HTMLElement | null = null;
  let bestScore = Infinity;
  for (const cand of candidates) {
    if (cand.el === currentEl) continue;
    const dx = cand.rect.cx - cur.cx;
    const dy = cand.rect.cy - cur.cy;
    const primary = dx * dirVec[0] + dy * dirVec[1];
    if (primary <= 4) continue;
    const perp = Math.abs(dx * dirVec[1] + dy * dirVec[0]);
    const score = primary + perp * 2.4;
    if (score < bestScore) {
      bestScore = score;
      best = cand.el;
    }
  }
  return best || (currentEl as HTMLElement);
}

/**
 * WCAG 2.5.8 Inline Exception: ONLY exempt inline `<a>` links constrained by
 * the line-height of surrounding non-link prose text (paragraphs, blockquotes,
 * figcaptions, definition descriptions). Do NOT exempt navigation links inside
 * `<li>` or data-table action links inside `<td>`/`<th>`.
 */
function isProseInlineAnchor(el: HTMLElement): boolean {
  if (el.tagName.toLowerCase() !== "a") return false;
  const view = el.ownerDocument.defaultView;
  if (view) {
    const display = view.getComputedStyle(el).display;
    if (display !== "inline") return false;
  }
  const proseHost = el.closest("p, blockquote, figcaption, dd");
  if (!proseHost) return false;
  const hostText = (proseHost.textContent ?? "").replace(/\s+/g, " ").trim();
  let linkTextLen = 0;
  for (const anchor of proseHost.querySelectorAll("a[href]")) {
    linkTextLen += (anchor.textContent ?? "")
      .replace(/\s+/g, " ")
      .trim().length;
  }
  return hostText.length - linkTextLen >= 12;
}

function isRectContained(inner: BoxRect, outer: BoxRect): boolean {
  return (
    inner.left >= outer.left - 2 &&
    inner.right <= outer.right + 2 &&
    inner.top >= outer.top - 2 &&
    inner.bottom <= outer.bottom + 2
  );
}

const CLIPPING_OVERFLOW_VALUES = new Set(["hidden", "clip", "scroll", "auto"]);

function generatesTransformableBox(style: CSSStyleDeclaration): boolean {
  // CSS Transforms Level 1: non-replaced inline boxes, `display: contents`,
  // and internal table column/column-group boxes are not transformable.
  const d = style.display;
  return (
    d !== "contents" &&
    d !== "inline" &&
    d !== "table-column" &&
    d !== "table-column-group"
  );
}

function hasIndependentTransform(style: CSSStyleDeclaration): boolean {
  const translate = style.getPropertyValue("translate").trim();
  const scale = style.getPropertyValue("scale").trim();
  const rotate = style.getPropertyValue("rotate").trim();
  return (
    (translate !== "" && translate !== "none") ||
    (scale !== "" && scale !== "none") ||
    (rotate !== "" && rotate !== "none")
  );
}

function establishesFixedContainingBlock(
  el: Element,
  style: CSSStyleDeclaration,
): boolean {
  if (el === el.ownerDocument.documentElement) return true;
  if (style.display === "contents") return false;
  if (
    generatesTransformableBox(style) &&
    (style.transform !== "none" ||
      style.perspective !== "none" ||
      hasIndependentTransform(style))
  ) {
    return true;
  }
  if (style.filter !== "none" || style.backdropFilter !== "none") return true;
  const willChange = style.willChange;
  if (
    willChange &&
    willChange !== "auto" &&
    ((generatesTransformableBox(style) &&
      /(?:^|,\s*)(?:transform|translate|scale|rotate|perspective)(?:\s*,|$)/.test(
        willChange,
      )) ||
      /(?:^|,\s*)(?:filter|backdrop-filter)(?:\s*,|$)/.test(willChange))
  ) {
    return true;
  }
  const contain = style.contain;
  if (
    contain &&
    contain !== "none" &&
    /\b(?:layout|paint|strict|content)\b/.test(contain)
  ) {
    return true;
  }
  const contentVisibility = style.getPropertyValue("content-visibility").trim();
  if (contentVisibility === "auto" || contentVisibility === "hidden") {
    return true;
  }
  return false;
}

function establishesAbsoluteContainingBlock(
  el: Element,
  style: CSSStyleDeclaration,
): boolean {
  if (el === el.ownerDocument.documentElement) return true;
  if (style.display === "contents") return false;
  if (style.position !== "static") return true;
  return establishesFixedContainingBlock(el, style);
}

function isInTopLayer(el: Element): boolean {
  try {
    return el.matches(":modal, :popover-open");
  } catch {
    return false;
  }
}

const NON_CLIPPING_DISPLAY_VALUES = new Set([
  "contents",
  "inline",
  "ruby",
  "ruby-text",
  "table-row-group",
  "table-header-group",
  "table-footer-group",
  "table-row",
  "table-column-group",
  "table-column",
]);

function generatesOverflowClipBox(style: CSSStyleDeclaration): boolean {
  return !NON_CLIPPING_DISPLAY_VALUES.has(style.display);
}

function hasNonAxisAlignedTransform(style: CSSStyleDeclaration): boolean {
  if (!generatesTransformableBox(style)) return false;
  const rotate = style.getPropertyValue("rotate").trim();
  if (rotate && rotate !== "none") {
    const angleMatch = /^(-?\d+(?:\.\d+)?)(deg|rad|grad|turn)$/.exec(rotate);
    if (!angleMatch) {
      // 3D axis rotation (`x 45deg`, `1 1 0 30deg`, etc.)
      return true;
    }
    const val = Number(angleMatch[1]);
    const unit = angleMatch[2];
    const deg =
      unit === "deg"
        ? val
        : unit === "rad"
          ? (val * 180) / Math.PI
          : unit === "grad"
            ? val * 0.9
            : val * 360;
    const mod180 = Math.abs(((deg % 180) + 180) % 180);
    if (mod180 > 1e-3 && Math.abs(mod180 - 180) > 1e-3) {
      return true;
    }
  }
  const t = style.transform;
  if (!t || t === "none") return false;
  const m2d = /^matrix\(\s*([^,]+),\s*([^,]+),\s*([^,]+),\s*([^,]+),/.exec(t);
  if (m2d) {
    const b = Number(m2d[2]);
    const c = Number(m2d[3]);
    return Math.abs(b) > 1e-4 || Math.abs(c) > 1e-4;
  }
  // 3D transforms (`matrix3d(...)`) generally rotate/project off-axis.
  return t.startsWith("matrix3d(");
}

function hasTransformedOrRotatedAncestor(
  el: Element,
  view: Window,
  docEl: Element,
): boolean {
  let node: Element | null = el;
  while (node && node !== docEl) {
    if (hasNonAxisAlignedTransform(view.getComputedStyle(node))) {
      return true;
    }
    node = node.parentElement;
  }
  return false;
}

interface OverflowClipMargin {
  readonly box: "content-box" | "padding-box" | "border-box";
  readonly px: number;
}

function parseOverflowClipMargin(
  style: CSSStyleDeclaration,
): OverflowClipMargin {
  const raw = style.getPropertyValue("overflow-clip-margin").trim();
  if (!raw) return { box: "padding-box", px: 0 };
  const box: OverflowClipMargin["box"] = raw.includes("content-box")
    ? "content-box"
    : raw.includes("border-box")
      ? "border-box"
      : "padding-box";
  const pxMatch = /(-?\d+(?:\.\d+)?)px/.exec(raw);
  const parsed = pxMatch ? Number(pxMatch[1]) : 0;
  return {
    box,
    px: Number.isFinite(parsed) && parsed > 0 ? parsed : 0,
  };
}

interface AncestorClipBox {
  readonly el: Element;
  readonly clipsX: boolean;
  readonly clipsY: boolean;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

function collectClippingAncestors(el: HTMLElement): readonly AncestorClipBox[] {
  const view = el.ownerDocument.defaultView;
  if (!view) return [];

  const clippers: AncestorClipBox[] = [];
  let cur: Element | null = el;
  let pendingPos: "fixed" | "absolute" | null = null;
  const docEl = el.ownerDocument.documentElement;

  while (cur && cur !== docEl) {
    const curStyle = view.getComputedStyle(cur);
    if (isInTopLayer(cur)) {
      // Top-layer elements escape ancestor overflow clipping.
      break;
    }
    if (pendingPos === null) {
      if (curStyle.position === "fixed") {
        pendingPos = "fixed";
      } else if (curStyle.position === "absolute") {
        pendingPos = "absolute";
      }
    }

    const parent: Element | null = cur.parentElement;
    if (!parent || parent === docEl || parent === el.ownerDocument.body) break;
    const pStyle = view.getComputedStyle(parent);

    let clipsThisAncestor = true;
    if (pendingPos === "fixed") {
      if (establishesFixedContainingBlock(parent, pStyle)) {
        pendingPos = null;
      } else {
        clipsThisAncestor = false;
      }
    } else if (pendingPos === "absolute") {
      if (establishesAbsoluteContainingBlock(parent, pStyle)) {
        pendingPos = null;
      } else {
        clipsThisAncestor = false;
      }
    }

    if (clipsThisAncestor && generatesOverflowClipBox(pStyle)) {
      const clipsX = CLIPPING_OVERFLOW_VALUES.has(pStyle.overflowX);
      const clipsY = CLIPPING_OVERFLOW_VALUES.has(pStyle.overflowY);
      if (clipsX || clipsY) {
        const pr = parent.getBoundingClientRect();
        const rotated = hasTransformedOrRotatedAncestor(parent, view, docEl);
        let padLeft = pr.left;
        let padTop = pr.top;
        let padRight = pr.right;
        let padBottom = pr.bottom;

        // Under rotation/skew/3D transforms, layout axes no longer map to
        // viewport X/Y, so `pr` (the transformed bounding box) is the safest
        // conservative clip envelope; avoid shrinking or applying single-axis
        // clips on the wrong screen axis.
        if (!rotated && parent instanceof HTMLElement) {
          const layoutWidth = parent.offsetWidth;
          const layoutHeight = parent.offsetHeight;
          const scaleX = layoutWidth > 0 ? pr.width / layoutWidth : 1;
          const scaleY = layoutHeight > 0 ? pr.height / layoutHeight : 1;

          const borderRight = parseFloat(pStyle.borderRightWidth) || 0;
          const borderBottom = parseFloat(pStyle.borderBottomWidth) || 0;
          const basePadLeft = pr.left + parent.clientLeft * scaleX;
          const basePadTop = pr.top + parent.clientTop * scaleY;
          const innerRight = Math.max(
            basePadLeft,
            pr.right - borderRight * scaleX,
          );
          const innerBottom = Math.max(
            basePadTop,
            pr.bottom - borderBottom * scaleY,
          );
          // Scale layout clientWidth/clientHeight into viewport coordinates so
          // scaled ancestors clip accurately while still excluding classic
          // scrollbars and collapsing to 0 when the padding box is 0px.
          const basePadRight = Math.min(
            basePadLeft + parent.clientWidth * scaleX,
            innerRight,
          );
          const basePadBottom = Math.min(
            basePadTop + parent.clientHeight * scaleY,
            innerBottom,
          );

          padLeft = basePadLeft;
          padTop = basePadTop;
          padRight = basePadRight;
          padBottom = basePadBottom;

          if (pStyle.overflowX === "clip" || pStyle.overflowY === "clip") {
            const clipMargin = parseOverflowClipMargin(pStyle);
            let refLeft = basePadLeft;
            let refTop = basePadTop;
            let refRight = basePadRight;
            let refBottom = basePadBottom;
            if (clipMargin.box === "border-box") {
              refLeft = pr.left;
              refTop = pr.top;
              refRight = pr.right;
              refBottom = pr.bottom;
            } else if (clipMargin.box === "content-box") {
              const pLeft = (parseFloat(pStyle.paddingLeft) || 0) * scaleX;
              const pTop = (parseFloat(pStyle.paddingTop) || 0) * scaleY;
              const pRight = (parseFloat(pStyle.paddingRight) || 0) * scaleX;
              const pBottom = (parseFloat(pStyle.paddingBottom) || 0) * scaleY;
              refLeft = basePadLeft + pLeft;
              refTop = basePadTop + pTop;
              refRight = Math.max(refLeft, basePadRight - pRight);
              refBottom = Math.max(refTop, basePadBottom - pBottom);
            }
            if (pStyle.overflowX === "clip") {
              padLeft = refLeft - clipMargin.px * scaleX;
              padRight = refRight + clipMargin.px * scaleX;
            }
            if (pStyle.overflowY === "clip") {
              padTop = refTop - clipMargin.px * scaleY;
              padBottom = refBottom + clipMargin.px * scaleY;
            }
          }
        }

        if (!rotated || (clipsX && clipsY)) {
          clippers.push({
            el: parent,
            clipsX,
            clipsY,
            left: padLeft,
            top: padTop,
            right: padRight,
            bottom: padBottom,
          });
        }
      }
    }

    cur = parent;
  }

  return clippers;
}

function shareClippingChain(
  a: readonly AncestorClipBox[],
  b: readonly AncestorClipBox[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.el !== b[i]?.el) return false;
  }
  return true;
}

function clipRectByExclusiveAncestors(
  rect: BoxRect,
  ownClippers: readonly AncestorClipBox[],
  otherClippers: readonly AncestorClipBox[],
): BoxRect | null {
  if (ownClippers.length === 0) return rect;
  const shared = new Set(otherClippers.map((c) => c.el));

  let left = rect.left;
  let top = rect.top;
  let right = rect.right;
  let bottom = rect.bottom;

  for (const clip of ownClippers) {
    if (shared.has(clip.el)) continue;
    if (clip.clipsX) {
      left = Math.max(left, clip.left);
      right = Math.min(right, clip.right);
    }
    if (clip.clipsY) {
      top = Math.max(top, clip.top);
      bottom = Math.min(bottom, clip.bottom);
    }
    if (right <= left || bottom <= top) return null;
  }

  const width = right - left;
  const height = bottom - top;
  if (width <= 0 || height <= 0) return null;
  return {
    left,
    top,
    right,
    bottom,
    width,
    height,
    cx: left + width / 2,
    cy: top + height / 2,
  };
}

/**
 * Two-tier target separation (`target-size-minimum`):
 * - `hardFailures` (`normative-spec`): overlapping sibling interactive rects
 *   (>1.5px on both axes, clipped against non-shared overflow/scroll ancestors)
 *   or WCAG 2.5.8 (<24px without 24px circle clearance).
 * - `coarseWarnings` (`model-advisory`): compact targets (<28px on either axis)
 *   and crowded pairs (center distance <56px and edge gap <12px).
 */
export function computeTargetSeparation(
  stageEl: Element,
): TargetSeparationResult {
  const { stops } = recoverAuditSurface(stageEl);
  const focusable = stops.filter((s) => !s.nonSemantic && !s.nativelyDisabled);
  const clipChains = focusable.map((s) => collectClippingAncestors(s.el));
  const hardFailures: SpacingIssue[] = [];
  const coarseWarnings: SpacingIssue[] = [];

  for (let i = 0; i < focusable.length; i++) {
    const a = focusable[i];
    const aClippers = clipChains[i];
    if (!a || !aClippers) continue;
    const aProse = isProseInlineAnchor(a.el);
    const aSmall24 = !aProse && (a.rect.width < 24 || a.rect.height < 24);
    let aHas24SpacingException = !aSmall24;

    if (aSmall24) {
      let collides24Circle = false;
      for (let j = 0; j < focusable.length; j++) {
        if (i === j) continue;
        const b = focusable[j];
        const bClippers = clipChains[j];
        if (!b || !bClippers) continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const sameClipChain = shareClippingChain(aClippers, bClippers);
        const aEffective = sameClipChain
          ? a.rect
          : clipRectByExclusiveAncestors(a.rect, aClippers, bClippers);
        const bEffective = sameClipChain
          ? b.rect
          : clipRectByExclusiveAncestors(b.rect, bClippers, aClippers);
        if (!aEffective || !bEffective) continue;
        const bProse = isProseInlineAnchor(b.el);
        const bUndersized =
          !bProse && (b.rect.width < 24 || b.rect.height < 24);
        if (wcag258CircleCollides(aEffective, bEffective, bUndersized)) {
          collides24Circle = true;
          break;
        }
      }
      if (collides24Circle) {
        aHas24SpacingException = false;
        hardFailures.push({
          tier: "hard-fail",
          category: "normative-spec",
          type: "wcag-258",
          el: a.el,
          label: a.accName || a.tag,
          detail: `${fmtPx(a.rect.width)}x${fmtPx(a.rect.height)}px violates WCAG 2.5.8 (24x24px floor without 24px circle spacing clearance)`,
        });
      } else {
        aHas24SpacingException = true;
      }
    }

    if (
      aHas24SpacingException &&
      !aProse &&
      (a.rect.height < 28 || a.rect.width < 28)
    ) {
      coarseWarnings.push({
        tier: "coarse-warn",
        category: "model-advisory",
        type: "small-target",
        el: a.el,
        label: a.accName || a.tag,
        detail: `${fmtPx(a.rect.width)}x${fmtPx(a.rect.height)}px (< 28px compact comfort; consider >= 44px for coarse touch / 60pt for visionOS)`,
      });
    }

    for (let j = i + 1; j < focusable.length; j++) {
      const b = focusable[j];
      const bClippers = clipChains[j];
      if (!b || !bClippers) continue;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;

      const sameClipChain = shareClippingChain(aClippers, bClippers);
      // Clip each target only against overflow/scroll ancestors that do NOT
      // contain the other target. That prevents off-screen items inside one
      // scrollport (e.g. a horizontally scrolled filmstrip) from falsely
      // colliding with adjacent panes, while still catching overlapping
      // siblings inside the same scrollport (even scrolled out of view).
      const aRect = sameClipChain
        ? a.rect
        : clipRectByExclusiveAncestors(a.rect, aClippers, bClippers);
      const bRect = sameClipChain
        ? b.rect
        : clipRectByExclusiveAncestors(b.rect, bClippers, aClippers);
      if (!aRect || !bRect) continue;

      const xOverlap =
        Math.min(aRect.right, bRect.right) - Math.max(aRect.left, bRect.left);
      const yOverlap =
        Math.min(aRect.bottom, bRect.bottom) - Math.max(aRect.top, bRect.top);
      if (xOverlap > 1.5 && yOverlap > 1.5) {
        const insetOverlap =
          isRectContained(aRect, bRect) || isRectContained(bRect, aRect);
        hardFailures.push({
          tier: "hard-fail",
          category: "normative-spec",
          type: "overlap",
          el: b.el,
          label: `${a.accName || a.tag} \u2194 ${b.accName || b.tag}`,
          detail: insetOverlap
            ? `Interactive hit boxes overlap by ${Math.round(xOverlap)}x${Math.round(yOverlap)}px (inset border-box overlap inside host padding/box; render auxiliary action as an adjacent non-overlapping sibling)`
            : `Interactive hit boxes overlap by ${Math.round(xOverlap)}x${Math.round(yOverlap)}px`,
        });
        continue;
      }

      const dist = Math.hypot(aRect.cx - bRect.cx, aRect.cy - bRect.cy);
      const horizGap = Math.max(
        0,
        Math.max(aRect.left - bRect.right, bRect.left - aRect.right),
      );
      const vertGap = Math.max(
        0,
        Math.max(aRect.top - bRect.bottom, bRect.top - aRect.bottom),
      );
      const edgeGap = Math.hypot(horizGap, vertGap);
      // Two adjacent, non-overlapping, vertically stacked single-action rows whose
      // actual clickable targets each span >= 44x44 CSS px meet both WCAG 2.5.8
      // and 2.5.5 at 0px gap (e.g., divided list rows / menu items).
      const isFullRowPair =
        horizGap === 0 &&
        aRect.width >= 44 &&
        aRect.height >= 44 &&
        bRect.width >= 44 &&
        bRect.height >= 44 &&
        Math.abs(aRect.left - bRect.left) <= 2 &&
        Math.abs(aRect.right - bRect.right) <= 2;
      if (
        !aProse &&
        !isProseInlineAnchor(b.el) &&
        !isFullRowPair &&
        dist < 56 &&
        edgeGap < 12
      ) {
        coarseWarnings.push({
          tier: "coarse-warn",
          category: "model-advisory",
          type: "crowded-pair",
          el: b.el,
          label: `${a.accName || a.tag} \u2194 ${b.accName || b.tag}`,
          detail: `center distance ${Math.round(dist)}px (< 56px), edge gap ${Math.round(edgeGap)}px (< 12px); visionOS HIG recommends 60pt / 16pt separation`,
        });
      }
    }
  }

  return {
    totalStops: focusable.length,
    hardFailures,
    coarseWarnings,
    issues: [...hardFailures, ...coarseWarnings],
  };
}

function declaresVisibleIndicator(style: CSSStyleDeclaration): boolean {
  const outline = style.getPropertyValue("outline").trim().toLowerCase();
  const outlineStyle = style
    .getPropertyValue("outline-style")
    .trim()
    .toLowerCase();
  const outlineWidth = style
    .getPropertyValue("outline-width")
    .trim()
    .toLowerCase();
  const outlineColor = style
    .getPropertyValue("outline-color")
    .trim()
    .toLowerCase();

  const explicitlyRemovesOutline =
    outline === "none" ||
    outline === "0" ||
    outline === "0px" ||
    outlineStyle === "none" ||
    outlineWidth === "0" ||
    outlineWidth === "0px";

  const hasVisibleOutline =
    !explicitlyRemovesOutline &&
    ((outline !== "" &&
      outline !== "none" &&
      outline !== "0" &&
      outline !== "0px") ||
      (outlineStyle !== "" && outlineStyle !== "none") ||
      (outlineWidth !== "" && outlineWidth !== "0" && outlineWidth !== "0px") ||
      (outlineColor !== "" && outlineColor !== "transparent"));

  if (hasVisibleOutline) return true;

  const boxShadow = style.getPropertyValue("box-shadow").trim().toLowerCase();
  if (boxShadow !== "" && boxShadow !== "none") return true;

  const borderColor = style
    .getPropertyValue("border-color")
    .trim()
    .toLowerCase();
  const border = style.getPropertyValue("border").trim().toLowerCase();
  if (
    (borderColor !== "" && borderColor !== "transparent") ||
    (border !== "" && border !== "none" && border !== "0" && border !== "0px")
  ) {
    return true;
  }

  const bgColor = style
    .getPropertyValue("background-color")
    .trim()
    .toLowerCase();
  const bg = style.getPropertyValue("background").trim().toLowerCase();
  if (
    (bgColor !== "" && bgColor !== "transparent") ||
    (bg !== "" && bg !== "none" && bg !== "transparent")
  ) {
    return true;
  }

  return false;
}

function hasTopStickyOrFixedHeader(doc: Document): boolean {
  const view = doc.defaultView;
  if (!view) return false;
  for (const el of doc.querySelectorAll("header, nav, [role='banner']")) {
    if (!isElementVisible(el)) continue;
    const style = view.getComputedStyle(el);
    if (style.position === "fixed" || style.position === "sticky") {
      const r = el.getBoundingClientRect();
      if (r.top <= 4 && r.height >= 24) return true;
    }
  }
  return false;
}

/**
 * Audits local `#hash` destination links (`<a href="#id">`) across both
 * `document.styleSheets` and `adoptedStyleSheets`:
 * 1) fragment decodes cleanly, 2) target exists, 3) target is focusable,
 * 4) target declares visible arrival styling via `:target`, `:target:focus`,
 *    `:focus-visible`, or `:focus`, and
 * 5) target declares `scroll-margin-block-start` when a fixed/sticky top header
 *    is present (WCAG 2.4.11).
 */
export function computeHashDestinationAudit(
  stageEl: Element,
): HashDestinationAudit {
  const doc = stageEl.ownerDocument;
  const view = doc.defaultView;
  const hashLinks = [...stageEl.querySelectorAll("a[href^='#']")].filter(
    (a): a is HTMLAnchorElement =>
      isElementVisible(a) && (a.getAttribute("href")?.length ?? 0) > 1,
  );
  const malformedFragments: string[] = [];
  const missingTargets: string[] = [];
  const nonFocusableTargets: string[] = [];
  const missingArrivalStyle: string[] = [];
  const focusVisibleOnlyAdvisories: string[] = [];
  const missingScrollMargin: string[] = [];
  const checkedIds = new Set<string>();

  const sheets = getAllStyleSheets(stageEl);
  let blockedSheets = 0;
  for (const sheet of sheets) {
    try {
      void sheet.cssRules;
    } catch {
      blockedSheets++;
    }
  }
  const unverifiedDueToCors = blockedSheets > 0;
  const stickyHeader = hasTopStickyOrFixedHeader(doc);

  const inspectArrivalRules = (
    target: HTMLElement,
  ): {
    hasTargetOrFocus: boolean;
    hasFocusVisible: boolean;
  } => {
    let hasTargetOrFocus = false;
    let hasFocusVisible = false;
    try {
      for (const sheet of sheets) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        const scanRules = (ruleList: CSSRuleList): void => {
          for (const r of ruleList) {
            if (
              typeof CSSMediaRule !== "undefined" &&
              r instanceof CSSMediaRule
            ) {
              if (view && typeof view.matchMedia === "function") {
                try {
                  if (!view.matchMedia(r.conditionText).matches) continue;
                } catch {
                  // Continue if conditionText isn't evaluable
                }
              }
              scanRules(r.cssRules);
            } else if (r instanceof CSSStyleRule) {
              if (!declaresVisibleIndicator(r.style)) continue;
              for (const rawPart of r.selectorText.split(",")) {
                const part = rawPart.trim();
                if (!part) continue;
                const subject = part.split(/[\s>+~]+/).pop() ?? "";
                const matchesTarget = /:target\b/.test(subject);
                const matchesBareFocus = /:focus\b(?!-within|-visible)/.test(
                  subject,
                );
                const matchesFocusVisible = /:focus-visible\b/.test(subject);
                if (
                  !matchesTarget &&
                  !matchesBareFocus &&
                  !matchesFocusVisible
                ) {
                  continue;
                }
                const base = part
                  .replace(/:target\b/g, "")
                  .replace(/:focus-visible\b/g, "")
                  .replace(/:focus\b(?!-within|-visible)/g, "")
                  .replace(/::[\w-]+/g, "")
                  .trim();
                try {
                  if (!base || target.matches(base)) {
                    if (matchesTarget || matchesBareFocus) {
                      hasTargetOrFocus = true;
                    }
                    if (matchesFocusVisible) {
                      hasFocusVisible = true;
                    }
                  }
                } catch {
                  // Ignore complex selectors unsupported by matches()
                }
              }
            } else if ("cssRules" in r && r.cssRules) {
              scanRules(r.cssRules as CSSRuleList);
            }
          }
        };
        scanRules(rules);
      }
    } catch {
      // Ignore stylesheet traversal errors
    }
    return { hasTargetOrFocus, hasFocusVisible };
  };

  for (const link of hashLinks) {
    const href = link.getAttribute("href") ?? "";
    const rawFragment = href.slice(1);
    if (!rawFragment) continue;
    let id: string;
    try {
      id = decodeURIComponent(rawFragment);
    } catch {
      if (!malformedFragments.includes(rawFragment)) {
        malformedFragments.push(rawFragment);
      }
      continue;
    }
    if (!id || checkedIds.has(id)) continue;
    checkedIds.add(id);

    const target = doc.getElementById(id);
    if (!target) {
      missingTargets.push(id);
      continue;
    }
    const ti = target.getAttribute("tabindex");
    const parsedTi = parseTabIndex(ti);
    const targetTag = target.tagName.toLowerCase();
    const isNativeFocusableTarget =
      (targetTag === "a" && target.hasAttribute("href")) ||
      targetTag === "button" ||
      targetTag === "input" ||
      targetTag === "select" ||
      targetTag === "textarea" ||
      targetTag === "summary";
    const isTargetFocusable =
      !isNativelyDisabled(target) &&
      !target.closest("[inert]") &&
      (parsedTi !== null || isNativeFocusableTarget);

    if (!isTargetFocusable) {
      nonFocusableTargets.push(id);
      continue;
    }

    if (stickyHeader && view) {
      const scrollMargin = Number.parseFloat(
        view.getComputedStyle(target).scrollMarginBlockStart || "0",
      );
      if (!Number.isFinite(scrollMargin) || scrollMargin <= 0) {
        missingScrollMargin.push(id);
      }
    }

    if (parsedTi !== null && parsedTi < 0 && !unverifiedDueToCors) {
      const arrival = inspectArrivalRules(target);
      if (!arrival.hasTargetOrFocus && !arrival.hasFocusVisible) {
        missingArrivalStyle.push(id);
      } else if (!arrival.hasTargetOrFocus && arrival.hasFocusVisible) {
        focusVisibleOnlyAdvisories.push(id);
      }
    }
  }

  return {
    linksChecked: checkedIds.size + malformedFragments.length,
    malformedFragments,
    missingTargets,
    nonFocusableTargets,
    missingArrivalStyle,
    focusVisibleOnlyAdvisories,
    missingScrollMargin,
    ...(unverifiedDueToCors ? { unverifiedDueToCors: true } : {}),
  };
}

export function computeSwitchScanStats(stageEl: Element): SwitchScanStats {
  const { stops, regions } = recoverAuditSurface(stageEl);
  const focusable = stops.filter(
    (s) => !s.nonSemantic && !s.nativelyDisabled && s.sequentiallyFocusable,
  );
  const flatStepsWorst = focusable.length;
  const flatStepsAvg = focusable.length
    ? ((focusable.length + 1) / 2).toFixed(1)
    : "0";

  if (!regions.length) {
    return {
      hasGroups: false,
      groupCount: 0,
      stopCount: focusable.length,
      flatStepsWorst,
      flatStepsAvg,
      groupStepsWorst: flatStepsWorst,
      groupStepsAvg: flatStepsAvg,
    };
  }

  const leafGroups = regions.filter(
    (r) =>
      !regions.some(
        (other) =>
          other !== r &&
          r.el.contains(other.el) &&
          other.el.querySelector(INTERACTIVE_SELECTOR),
      ),
  );
  let maxGroupSize = 0;
  let assigned = 0;
  for (const g of leafGroups) {
    const inside = focusable.filter((s) => g.el.contains(s.el)).length;
    if (inside > 0) {
      assigned += inside;
      if (inside > maxGroupSize) maxGroupSize = inside;
    }
  }
  const ungrouped = Math.max(0, focusable.length - assigned);
  const topStops = leafGroups.length + ungrouped;
  const groupStepsWorst = topStops + maxGroupSize;
  const groupStepsAvg = topStops
    ? (topStops / 2 + maxGroupSize / 2).toFixed(1)
    : flatStepsAvg;

  return {
    hasGroups: leafGroups.length > 0,
    groupCount: leafGroups.length,
    stopCount: focusable.length,
    flatStepsWorst,
    flatStepsAvg,
    groupStepsWorst,
    groupStepsAvg,
  };
}

export function buildAgentYaml(
  stageEl: Element,
  trackedTargetName: string | null = null,
): {
  readonly yaml: string;
  readonly trackedLocatorOk: boolean | null;
} {
  const lines: string[] = [];
  function walk(node: Element, depth: number) {
    if (!isElementVisible(node)) return;
    if (
      node.getAttribute("aria-hidden") === "true" ||
      node.hasAttribute("inert")
    )
      return;
    const role = getEffectiveRole(node);
    const name = getAccessibleName(node);
    const indent = "  ".repeat(depth);
    const interesting = [
      "navigation",
      "region",
      "article",
      "group",
      "tablist",
      "tab",
      "button",
      "link",
      "radio",
      "checkbox",
      "combobox",
      "slider",
      "textbox",
      "dialog",
    ].includes(role);

    let nextDepth = depth;
    if (interesting) {
      const attrs: string[] = [];
      if (node.getAttribute("aria-selected") === "true") attrs.push("selected");
      if (node.getAttribute("aria-current") === "true") attrs.push("current");
      if (node.getAttribute("aria-pressed"))
        attrs.push(`pressed=${node.getAttribute("aria-pressed")}`);
      if (readCheckedState(node as HTMLElement) === "true")
        attrs.push("checked");
      if (isElementDisabled(node)) attrs.push("disabled");
      if (role === "slider") {
        const val =
          node.tagName.toLowerCase() === "input"
            ? (node as HTMLInputElement).value
            : node.getAttribute("aria-valuenow");
        attrs.push(`valuenow=${val}`);
      }
      const attrStr = attrs.length ? ` [${attrs.join(", ")}]` : "";
      const labelStr = name ? ` "${name}"` : "";
      lines.push(`${indent}- ${role}${labelStr}${attrStr}`);
      nextDepth = depth + 1;
    }

    for (const child of node.children) {
      walk(child, nextDepth);
    }
  }
  walk(stageEl, 0);

  let trackedLocatorOk: boolean | null = null;
  if (trackedTargetName) {
    const { stops } = recoverAuditSurface(stageEl);
    trackedLocatorOk = stops.some(
      (s) => s.role === "button" && s.accName === trackedTargetName,
    );
  }
  return { yaml: lines.join("\n"), trackedLocatorOk };
}

interface DirectManipulationScan {
  readonly structuralFailures: string[];
  readonly hoverOnlyWarnings: string[];
}

function scanDirectManipulationAndHover(
  stageEl: Element,
): DirectManipulationScan {
  const structuralFailures: string[] = [];
  const hoverOnlyWarnings: string[] = [];
  const doc = stageEl.ownerDocument;
  const view = doc.defaultView;
  const moveLabelRe =
    /\b(move|reorder|earlier|later|swap|up|down|left|right|previous|next)\b/i;

  // 1. role="application" in document UI
  for (const appEl of stageEl.querySelectorAll("[role='application']")) {
    if (isElementVisible(appEl)) {
      structuralFailures.push(
        "role='application' hijacks assistive-technology navigation",
      );
    }
  }

  // 2. [draggable="true"] items without discrete move/reorder button parity
  const checkedDraggableContainers = new Set<Element>();
  for (const item of stageEl.querySelectorAll("[draggable='true']")) {
    if (!isElementVisible(item)) continue;
    const tag = item.tagName.toLowerCase();
    if (tag === "img" || tag === "a") continue;
    const listContainer = item.closest(
      "ul, ol, nav, [role='list'], [role='listbox']",
    );
    const container =
      listContainer && stageEl.contains(listContainer)
        ? listContainer
        : item.parentElement && stageEl.contains(item.parentElement)
          ? item.parentElement
          : stageEl;
    if (checkedDraggableContainers.has(container)) continue;
    checkedDraggableContainers.add(container);

    const siblingButtons = [
      ...container.querySelectorAll("button, [role='button']"),
    ].filter((b) => isElementVisible(b) && !isNativelyDisabled(b));
    const hasMoveButtons = siblingButtons.some(
      (b) =>
        b.hasAttribute("data-reorder-up") ||
        b.hasAttribute("data-reorder-down") ||
        b.hasAttribute("data-reorder-left") ||
        b.hasAttribute("data-reorder-right") ||
        moveLabelRe.test(getAccessibleName(b)),
    );
    if (!hasMoveButtons) {
      structuralFailures.push(
        `[draggable="true"] item ("${getAccessibleName(item) || tag}") lacks discrete move/reorder buttons (WCAG 2.5.7)`,
      );
    }
  }

  // 3. Broken [role="slider"] controls
  for (const slider of stageEl.querySelectorAll("[role='slider']")) {
    if (!isElementVisible(slider)) continue;
    const ti = slider.getAttribute("tabindex");
    const parsedTi = parseTabIndex(ti);
    const tag = slider.tagName.toLowerCase();
    const disabled = isNativelyDisabled(slider);
    const isNativeFocusable =
      (tag === "button" ||
        tag === "input" ||
        tag === "select" ||
        tag === "textarea" ||
        tag === "summary" ||
        (tag === "a" && slider.hasAttribute("href"))) &&
      !disabled &&
      (parsedTi === null || parsedTi >= 0);
    const isFocusable =
      !disabled && (isNativeFocusable || (parsedTi !== null && parsedTi >= 0));
    const rawNow = slider.getAttribute("aria-valuenow")?.trim() ?? "";
    const hasValidValueNow = rawNow !== "" && Number.isFinite(Number(rawNow));
    const rawMin = slider.getAttribute("aria-valuemin");
    const rawMax = slider.getAttribute("aria-valuemax");
    const hasValidMin =
      rawMin === null ||
      (rawMin.trim() !== "" && Number.isFinite(Number(rawMin)));
    const hasValidMax =
      rawMax === null ||
      (rawMax.trim() !== "" && Number.isFinite(Number(rawMax)));
    if (!isFocusable || !(hasValidValueNow && hasValidMin && hasValidMax)) {
      structuralFailures.push(
        `role="slider" ("${getAccessibleName(slider) || "slider"}") is ${!isFocusable ? "not keyboard-focusable" : "missing numeric aria-valuenow or has invalid aria-valuemin/max"}`,
      );
    }
  }

  // 4. Non-interactive elements using resize cursors or pointer-capture drag handles
  if (view) {
    const isKeyboardReachable = (el: Element): boolean => {
      if (isNativelyDisabled(el)) return false;
      const parsedTi = parseTabIndex(el.getAttribute("tabindex"));
      const elTag = el.tagName.toLowerCase();
      if (elTag === "input" || elTag === "button") {
        return parsedTi === null || parsedTi >= 0;
      }
      return parsedTi !== null && parsedTi >= 0;
    };

    const hasVisibleRangeOrSliderParity = (root: Element): boolean =>
      [
        ...root.querySelectorAll(
          "input[type='range'], [role='slider'], [role='separator'][tabindex]",
        ),
      ].some((c) => isElementVisible(c) && isKeyboardReachable(c));

    // Track resize-cursor origins that have actually been evaluated so
    // descendants inheriting `cursor: ew-resize` from an audited origin are
    // deduplicated without suppressing unhandled origins (e.g. `<section>` or `stageEl`).
    const auditedResizeOrigins = new Set<Element>();

    const hasAuditedResizeOriginAncestor = (
      el: Element,
      cursor: string,
    ): boolean => {
      let anc = el.parentElement;
      while (anc && stageEl.contains(anc)) {
        const ancCursor = view.getComputedStyle(anc).cursor;
        if (ancCursor === cursor) {
          if (auditedResizeOrigins.has(anc)) return true;
        } else if (ancCursor !== "auto") {
          break;
        }
        anc = anc.parentElement;
      }
      return false;
    };

    const candidates: Element[] = [
      stageEl,
      ...stageEl.querySelectorAll(
        "div, span, section, aside, article, main, nav, [data-drag-handle]",
      ),
    ];

    for (const el of candidates) {
      if (!isElementVisible(el)) continue;
      const tag = el.tagName.toLowerCase();
      if (tag === "canvas" || tag === "input" || tag === "svg") continue;
      const role = getEffectiveRole(el);
      const isFocusableSplitter =
        role === "separator" && isKeyboardReachable(el);
      if (
        (INTERACTIVE_ROLES.has(role) && role !== "separator") ||
        isFocusableSplitter ||
        el.closest(INTERACTIVE_SELECTOR)
      ) {
        continue;
      }
      const style = view.getComputedStyle(el);
      if (RESIZE_CURSORS.has(style.cursor)) {
        if (hasAuditedResizeOriginAncestor(el, style.cursor)) {
          continue;
        }
        auditedResizeOrigins.add(el);
        // A composite scrub/resize rail (e.g. a timeline with a keyboard-
        // reachable native `<input type="range">` scrub control inside it)
        // already supplies slider parity — don't flag it as pointer-only.
        if (hasVisibleRangeOrSliderParity(el)) {
          continue;
        }
        structuralFailures.push(
          `Pointer-only resize handle (<${tag} style="cursor: ${style.cursor}">) without native <input type="range"> or role="slider" keyboard parity`,
        );
        continue;
      }
      // Pointer-capture drag handle (touch-action: none or [data-drag-handle]) without sibling move/reorder parity
      if (style.touchAction === "none" || el.hasAttribute("data-drag-handle")) {
        const container =
          el.closest("li, [role='listitem'], article, section") ??
          el.parentElement ??
          stageEl;
        const hasParity = [
          ...container.querySelectorAll(
            "button, [role='button'], input[type='range'], [role='slider']",
          ),
        ].some(
          (b) =>
            isElementVisible(b) &&
            !isNativelyDisabled(b) &&
            (b.tagName.toLowerCase() === "input" ||
              b.getAttribute("role") === "slider" ||
              b.hasAttribute("data-reorder-up") ||
              b.hasAttribute("data-reorder-down") ||
              b.hasAttribute("data-reorder-left") ||
              b.hasAttribute("data-reorder-right") ||
              moveLabelRe.test(getAccessibleName(b))),
        );
        if (!hasParity) {
          structuralFailures.push(
            `Pointer-capture drag surface (<${tag}> with ${el.hasAttribute("data-drag-handle") ? "data-drag-handle" : "touch-action: none"}) lacks visible discrete button or slider parity (WCAG 2.5.7)`,
          );
        }
      }
    }
  }

  // 5. Readable stylesheet scan (including adoptedStyleSheets) for :hover-only interactive reveals
  const hoverRevealBases = new Set<string>();
  const focusRevealSelectors: string[] = [];
  const collectRules = (ruleList: CSSRuleList) => {
    for (const rule of ruleList) {
      if (rule instanceof CSSStyleRule) {
        const sel = rule.selectorText;
        const st = rule.style;
        const showsContent =
          (st.display && st.display !== "none") ||
          st.visibility === "visible" ||
          (st.opacity !== "" && Number(st.opacity) > 0);
        if (!showsContent) continue;

        const parts = sel
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const allHover =
          parts.length > 0 &&
          parts.every((p) => p.includes(":hover") && !/:focus/.test(p));
        if (allHover) {
          for (const p of parts) hoverRevealBases.add(p);
        } else if (parts.some((p) => /:focus/.test(p))) {
          focusRevealSelectors.push(...parts);
        }
      } else if ("cssRules" in rule && rule.cssRules) {
        collectRules(rule.cssRules as CSSRuleList);
      }
    }
  };
  try {
    for (const sheet of getAllStyleSheets(stageEl)) {
      try {
        collectRules(sheet.cssRules);
      } catch {
        // Ignore CORS/unreadable sheets
      }
    }
    const focusBaseSet = new Set(
      focusRevealSelectors.map((s) =>
        s.replace(/:focus(-within|-visible)?/g, "").trim(),
      ),
    );
    for (const hoverSel of hoverRevealBases) {
      const stripped = hoverSel.replace(/:hover/g, "").trim();
      if (!stripped || focusBaseSet.has(stripped)) continue;
      try {
        const matches = [...stageEl.querySelectorAll(stripped)];
        const revealsInteractive = matches.some(
          (m) =>
            m.matches(INTERACTIVE_SELECTOR) ||
            Boolean(m.querySelector(INTERACTIVE_SELECTOR)),
        );
        if (revealsInteractive) {
          hoverOnlyWarnings.push(
            `CSS rule "${hoverSel}" reveals interactive control(s) on :hover without companion :focus/:focus-within`,
          );
        }
      } catch {
        // Ignore complex pseudo selectors unsupported by querySelectorAll
      }
    }
  } catch {
    // Ignore stylesheet inspection errors
  }

  return { structuralFailures, hoverOnlyWarnings };
}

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
    surface = recoverAuditSurface(stageEl);
    dmScan = scanDirectManipulationAndHover(stageEl);
    hashAudit = computeHashDestinationAudit(stageEl);
    spacing = computeTargetSeparation(stageEl);
    switchStats = computeSwitchScanStats(stageEl);
  } finally {
    if (mutationObserver) {
      observedMutations = mutationObserver.takeRecords().length;
      mutationObserver.disconnect();
    }
  }

  const results: AuditResultItem[] = [];

  // 1. no-nested-interactive (normative-spec)
  const isInteractiveNestingAncestor = (el: HTMLElement): boolean => {
    const tag = el.tagName.toLowerCase();
    const role = getEffectiveRole(el);
    if (
      (tag === "a" && el.hasAttribute("href")) ||
      tag === "button" ||
      tag === "summary" ||
      tag === "select" ||
      tag === "textarea" ||
      (tag === "input" &&
        (el.getAttribute("type") || "").toLowerCase() !== "hidden")
    ) {
      return true;
    }
    if (INTERACTIVE_ROLES.has(role)) {
      if (role === "separator") return el.hasAttribute("tabindex");
      return true;
    }
    if (el.hasAttribute("onclick")) return true;
    if (CONTAINER_NON_INTERACTIVE_ROLES.has(role)) return false;
    if (isScrollableContainer(el)) return false;
    const ti = parseTabIndex(el.getAttribute("tabindex"));
    return ti !== null && ti >= 0;
  };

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
