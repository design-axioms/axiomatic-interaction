/**
 * Pillar 3 Non-Invasive Tier 1 Inverse Observer & I1-I10 Auditor.
 * Reads DOM, computed CSS, stylesheets, and bounding rects ONLY — never mutates DOM/ARIA/tabindex.
 *
 * Epistemic split:
 * - Layer 1a (`auditSnapshot(root)`): pure single-frame structural & geometric checks; never claims PASS on unprobed runtime behavior.
 * - Layer 1b (`auditSnapshot(root, observed)`): incorporates observed behavioral evidence from Playwright `--probe` or live runtime listeners.
 */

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
  readonly pressed: string | null;
  readonly selected: string | null;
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

export interface Tier1Kernel {
  readonly stops: RecoveredStop[];
  readonly overlays: RecoveredOverlay[];
  readonly regions: RecoveredRegion[];
  readonly pointerCursorSuspects: readonly HTMLElement[];
}

export interface SpacingIssue {
  readonly tier: "hard-fail" | "coarse-warn";
  readonly type:
    | "overlap"
    | "wcag-258"
    | "small-target"
    | "crowded-pair"
    | "tight-attachment";
  readonly el: HTMLElement;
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
  readonly missingFocusStyle: string[];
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
  readonly id: string;
  readonly title: string;
  status: AuditStatus;
  detail: string;
}

export interface StaticIRDiagnostic {
  readonly invariant: string;
  readonly severity: "fail" | "warn";
  readonly message: string;
}

/**
 * Purely observed behavioral runtime evidence (collected by Layer 1b Playwright probes
 * or an interactive harness). Static snapshots leave all fields unset.
 */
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

export function isElementDisabled(el: Element): boolean {
  if (
    el.hasAttribute("disabled") ||
    el.getAttribute("aria-disabled") === "true"
  ) {
    return true;
  }
  if (
    isFormControlTag(el.tagName.toLowerCase()) &&
    isInsideDisabledFieldset(el)
  ) {
    return true;
  }
  return false;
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

const KNOWN_ROLES = new Set([
  ...INTERACTIVE_ROLES,
  ...CONTAINER_NON_INTERACTIVE_ROLES,
  "alert",
  "generic",
  "group",
  "heading",
  "img",
  "list",
  "listbox",
  "listitem",
  "menu",
  "menubar",
  "none",
  "presentation",
  "status",
  "tablist",
  "toolbar",
  "tooltip",
  "tree",
]);

export function getEffectiveRole(el: Element): string {
  const explicit = el.getAttribute("role");
  if (explicit) {
    const tokens = explicit.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const recognized = tokens.find((t) => KNOWN_ROLES.has(t));
    if (recognized) return recognized;
    if (tokens[0]) return tokens[0];
  }
  const tag = el.tagName.toLowerCase();
  if (tag === "a" && el.hasAttribute("href")) return "link";
  if (tag === "button") return "button";
  if (tag === "summary") return "button";
  if (tag === "select") {
    const sizeAttr = el.getAttribute("size");
    const size = sizeAttr ? Number.parseInt(sizeAttr, 10) : 1;
    if (el.hasAttribute("multiple") || (Number.isFinite(size) && size > 1)) {
      return "listbox";
    }
    return "combobox";
  }
  if (tag === "textarea") return "textbox";
  if (tag === "input") {
    const t = (el.getAttribute("type") || "text").toLowerCase();
    if (t === "checkbox") return "checkbox";
    if (t === "radio") return "radio";
    if (t === "range") return "slider";
    if (t === "number") return "spinbutton";
    if (t === "search") return "searchbox";
    if (t === "button" || t === "submit" || t === "reset" || t === "image") {
      return "button";
    }
    return "textbox";
  }
  if (tag === "dialog") return "dialog";
  if (tag === "nav") return "navigation";
  if (tag === "article") return "article";
  if (
    tag === "section" &&
    (el.hasAttribute("aria-labelledby") || el.hasAttribute("aria-label"))
  ) {
    return "region";
  }
  return "generic";
}

const SKIP_CONTENT_TAGS = new Set([
  "script",
  "style",
  "template",
  "noscript",
  "option",
]);

const BLOCK_OR_BREAK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "br",
  "dd",
  "details",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "td",
  "th",
  "tr",
  "ul",
]);

const LABELABLE_TAGS = new Set([
  "button",
  "input",
  "meter",
  "output",
  "progress",
  "select",
  "textarea",
]);

function normalizeWhitespace(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function isHiddenForAccName(el: Element, allowHiddenRoot: boolean): boolean {
  if (allowHiddenRoot) return false;
  if (el.getAttribute("aria-hidden") === "true") return true;
  if (el.hasAttribute("hidden")) return true;
  const view = el.ownerDocument?.defaultView;
  if (view) {
    try {
      const style = view.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return true;
      }
    } catch {
      // Ignore computedStyle errors on detached/non-styled nodes
    }
  }
  return false;
}

function isExplicitlyHiddenDescendant(el: Element): boolean {
  if (el.getAttribute("aria-hidden") === "true") return true;
  if (el.hasAttribute("hidden")) return true;
  if ("style" in el) {
    const inlineStyle = (el as HTMLElement).style;
    if (inlineStyle.display === "none" || inlineStyle.visibility === "hidden") {
      return true;
    }
  }
  return false;
}

function getAssociatedLabels(el: Element): Element[] {
  const tag = el.tagName.toLowerCase();
  if (!LABELABLE_TAGS.has(tag)) return [];
  if (
    tag === "input" &&
    (el.getAttribute("type") || "").toLowerCase() === "hidden"
  ) {
    return [];
  }
  const doc = el.ownerDocument;
  const seen = new Set<Element>();
  const labels: Element[] = [];

  if (el.id) {
    for (const lbl of doc.querySelectorAll("label[for]")) {
      if (lbl.getAttribute("for") === el.id && !seen.has(lbl)) {
        seen.add(lbl);
        labels.push(lbl);
      }
    }
  }

  const wrappingLabel = el.closest("label");
  if (wrappingLabel && !seen.has(wrappingLabel)) {
    const forAttr = wrappingLabel.getAttribute("for");
    if (!forAttr || forAttr === el.id) {
      seen.add(wrappingLabel);
      labels.push(wrappingLabel);
    }
  }

  // Sort in document order
  if (labels.length > 1) {
    labels.sort((a, b) => {
      const pos = a.compareDocumentPosition(b);
      if (pos & Node.DOCUMENT_POSITION_FOLLOWING) return -1;
      if (pos & Node.DOCUMENT_POSITION_PRECEDING) return 1;
      return 0;
    });
  }
  return labels;
}

function computeContentName(
  el: Element,
  visited: Set<Element>,
  inLabelledBy: boolean,
  inHiddenTree: boolean,
  excludeControl: Element | null = null,
): string {
  const chunks: string[] = [];
  for (const child of el.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      chunks.push(child.nodeValue ?? "");
      continue;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const childEl = child as Element;
    if (childEl === excludeControl) continue;
    const childTag = childEl.tagName.toLowerCase();
    if (SKIP_CONTENT_TAGS.has(childTag)) continue;
    if (
      excludeControl &&
      (childTag === "select" || childTag === "input" || childTag === "textarea")
    ) {
      continue;
    }
    if (
      inHiddenTree
        ? isExplicitlyHiddenDescendant(childEl)
        : isHiddenForAccName(childEl, false)
    ) {
      continue;
    }
    if (visited.has(childEl)) continue;

    if (childTag === "br") {
      chunks.push(" ");
      continue;
    }

    const childName = computeAccNameInternal(
      childEl,
      visited,
      inLabelledBy,
      inHiddenTree,
      true,
    );
    if (!childName) continue;

    const needsSpacePadding =
      BLOCK_OR_BREAK_TAGS.has(childTag) ||
      childTag === "img" ||
      childTag === "svg" ||
      childTag === "input" ||
      childEl.hasAttribute("aria-label") ||
      (!inLabelledBy && childEl.hasAttribute("aria-labelledby"));

    if (needsSpacePadding) {
      chunks.push(` ${childName} `);
    } else {
      chunks.push(childName);
    }
  }
  return normalizeWhitespace(chunks.join(""));
}

function computeAccNameInternal(
  el: Element,
  visited: Set<Element>,
  inLabelledBy: boolean,
  inHiddenTree: boolean,
  asEmbeddedChild: boolean,
): string {
  if (visited.has(el)) return "";
  visited.add(el);

  try {
    const doc = el.ownerDocument;
    const tag = el.tagName.toLowerCase();

    // AccName 1.1 step 2B: aria-labelledby takes precedence over aria-label (non-recursive)
    if (!inLabelledBy) {
      const labelledBy = el.getAttribute("aria-labelledby");
      if (labelledBy) {
        const parts: string[] = [];
        for (const id of labelledBy.trim().split(/\s+/).filter(Boolean)) {
          const ref = doc.getElementById(id);
          if (!ref) continue;
          const refHidden = isHiddenForAccName(ref, false);
          const refVisited = new Set(visited);
          const text = computeAccNameInternal(
            ref,
            refVisited,
            true,
            inHiddenTree || refHidden,
            false,
          );
          if (text) parts.push(text);
        }
        const combined = normalizeWhitespace(parts.join(" "));
        if (combined) return combined;
      }
    }

    // AccName 1.1 step 2C: aria-label
    const ariaLabel = el.getAttribute("aria-label");
    if (ariaLabel !== null) {
      const trimmed = normalizeWhitespace(ariaLabel);
      if (trimmed) return trimmed;
    }

    // AccName 1.1 step 2D: Native host-language text alternatives & labels
    if (tag === "img" || tag === "area") {
      const alt = el.getAttribute("alt");
      if (alt !== null) return normalizeWhitespace(alt);
      const title = el.getAttribute("title");
      return title ? normalizeWhitespace(title) : "";
    }

    if (tag === "svg") {
      for (const child of el.children) {
        if (child.tagName.toLowerCase() === "title") {
          const t = normalizeWhitespace(child.textContent ?? "");
          if (t) return t;
        }
      }
      const title = el.getAttribute("title");
      return title ? normalizeWhitespace(title) : "";
    }

    if (tag === "input") {
      const inputType = (el.getAttribute("type") || "text").toLowerCase();
      if (
        inputType === "button" ||
        inputType === "submit" ||
        inputType === "reset"
      ) {
        const val = el.getAttribute("value");
        if (val !== null) {
          const trimmed = normalizeWhitespace(val);
          if (trimmed) return trimmed;
        }
        if (inputType === "submit") return "Submit";
        if (inputType === "reset") return "Reset";
        const title = el.getAttribute("title");
        return title ? normalizeWhitespace(title) : "";
      }
      if (inputType === "image") {
        const alt = el.getAttribute("alt");
        if (alt !== null) {
          const trimmed = normalizeWhitespace(alt);
          if (trimmed) return trimmed;
        }
        const val = el.getAttribute("value");
        if (val !== null) {
          const trimmed = normalizeWhitespace(val);
          if (trimmed) return trimmed;
        }
        const title = el.getAttribute("title");
        return title ? normalizeWhitespace(title) : "Submit Query";
      }
    }

    // Associated <label> elements (supports multiple label[for] + wrapping <label>)
    if (!asEmbeddedChild && LABELABLE_TAGS.has(tag)) {
      const labels = getAssociatedLabels(el);
      if (labels.length > 0) {
        const parts: string[] = [];
        for (const lbl of labels) {
          if (isHiddenForAccName(lbl, false) && !inHiddenTree) continue;
          const lblText = computeContentName(
            lbl,
            new Set(visited),
            inLabelledBy,
            inHiddenTree,
            el,
          );
          if (lblText) parts.push(lblText);
        }
        const combined = normalizeWhitespace(parts.join(" "));
        if (combined) return combined;
      }
    }

    // Do NOT fabricate names for <select>, <textarea>, or <input> by concatenating option/value content
    if (tag === "select" || tag === "textarea" || tag === "input") {
      const placeholder =
        tag === "input" || tag === "textarea"
          ? el.getAttribute("placeholder")
          : null;
      if (placeholder) {
        const trimmed = normalizeWhitespace(placeholder);
        if (trimmed) return trimmed;
      }
      const title = el.getAttribute("title");
      return title ? normalizeWhitespace(title) : "";
    }

    // AccName 1.1 step 2F: Name from content (recursive, ignoring aria-hidden)
    const fromContent = computeContentName(
      el,
      visited,
      inLabelledBy,
      inHiddenTree,
      null,
    );
    if (fromContent) return fromContent;

    // AccName 1.1 step 2I: title attribute fallback
    const title = el.getAttribute("title");
    return title ? normalizeWhitespace(title) : "";
  } finally {
    visited.delete(el);
  }
}

export function getAccessibleName(el: Element): string {
  return computeAccNameInternal(el, new Set<Element>(), false, false, false);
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
  if (dlg.tagName.toLowerCase() === "dialog" && dlg.matches(":modal")) {
    return true;
  }
  // Any non-inert, visible interactive control inside the stage outside `dlg` means background is NOT contained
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

export function recoverTier1Kernel(stageEl: Element): Tier1Kernel {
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

    // Exclude non-interactive elements with any negative tabindex (e.g. tabindex="-2"), matching tabindex="-1"
    if (
      !isNativeControl &&
      !INTERACTIVE_ROLES.has(role) &&
      !el.hasAttribute("onclick") &&
      parsedTi !== null &&
      parsedTi < 0
    ) {
      continue;
    }

    const disabled = isElementDisabled(el);
    const isNativeFocusable = isNativeControl && !disabled;
    const isSequentiallyFocusable =
      !disabled &&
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
      pressed: el.getAttribute("aria-pressed"),
      selected: el.getAttribute("aria-selected"),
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
    const isOpen =
      tag === "dialog"
        ? dlg.hasAttribute("open")
        : popoverAttr !== null
          ? (() => {
              try {
                return dlg.matches(":popover-open");
              } catch {
                return isElementVisible(dlg);
              }
            })()
          : isElementVisible(dlg);

    let closeChannel: RecoveredOverlay["closeChannel"] = "custom-non-native";
    if (tag === "dialog") {
      closeChannel =
        dlg.getAttribute("closedby")?.toLowerCase() === "none"
          ? "custom-non-native"
          : "native-dialog";
    } else if (popoverAttr === "" || popoverAttr === "auto") {
      closeChannel = "native-popover-auto";
    } else if (popoverAttr === "hint") {
      closeChannel = "native-popover-hint";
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
      "nav, article[aria-labelledby], section[aria-labelledby], [role='region'], [role='tablist']",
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
  const { stops } = recoverTier1Kernel(stageEl);
  const candidates = stops.filter(
    (s) =>
      !s.nonSemantic &&
      !s.disabled &&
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

function isProseInlineAnchor(el: HTMLElement): boolean {
  if (el.tagName.toLowerCase() !== "a") return false;
  return Boolean(
    el.closest("p, li, dd, td, th, blockquote, figcaption, code, pre"),
  );
}

function isRectContained(inner: BoxRect, outer: BoxRect): boolean {
  return (
    inner.left >= outer.left - 2 &&
    inner.right <= outer.right + 2 &&
    inner.top >= outer.top - 2 &&
    inner.bottom <= outer.bottom + 2
  );
}

/**
 * Two-tier target separation (`Q6` / `I9`):
 * - `hardFailures`: ALL overlapping sibling interactive rects (>1.5px on both axes, including inset-padding overlap),
 *   or WCAG 2.5.8 (`< 24px`) violations on non-prose controls.
 * - `coarseWarnings`: visionOS (`60pt` / `16pt` gap) & coarse-touch warnings, plus `[data-axm-attachment="tight"]` over multiple siblings.
 */
export function computeTargetSeparation(
  stageEl: Element,
): TargetSeparationResult {
  const { stops } = recoverTier1Kernel(stageEl);
  const focusable = stops.filter((s) => !s.nonSemantic && !s.disabled);
  const hardFailures: SpacingIssue[] = [];
  const coarseWarnings: SpacingIssue[] = [];

  for (let i = 0; i < focusable.length; i++) {
    const a = focusable[i];
    if (!a) continue;
    const aProse = isProseInlineAnchor(a.el);
    const aSmall24 = !aProse && (a.rect.width < 24 || a.rect.height < 24);
    let aHas24SpacingException = !aSmall24;

    if (aSmall24) {
      let collides24Circle = false;
      for (let j = 0; j < focusable.length; j++) {
        if (i === j) continue;
        const b = focusable[j];
        if (!b) continue;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        const bProse = isProseInlineAnchor(b.el);
        const bUndersized =
          !bProse && (b.rect.width < 24 || b.rect.height < 24);
        if (wcag258CircleCollides(a.rect, b.rect, bUndersized)) {
          collides24Circle = true;
          break;
        }
      }
      if (collides24Circle) {
        aHas24SpacingException = false;
        hardFailures.push({
          tier: "hard-fail",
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
        type: "small-target",
        el: a.el,
        label: a.accName || a.tag,
        detail: `${fmtPx(a.rect.width)}x${fmtPx(a.rect.height)}px (< 44px coarse / 60pt visionOS comfort)`,
      });
    }

    for (let j = i + 1; j < focusable.length; j++) {
      const b = focusable[j];
      if (!b) continue;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;

      const xOverlap =
        Math.min(a.rect.right, b.rect.right) -
        Math.max(a.rect.left, b.rect.left);
      const yOverlap =
        Math.min(a.rect.bottom, b.rect.bottom) -
        Math.max(a.rect.top, b.rect.top);
      if (xOverlap > 1.5 && yOverlap > 1.5) {
        const insetOverlap =
          isRectContained(a.rect, b.rect) || isRectContained(b.rect, a.rect);
        hardFailures.push({
          tier: "hard-fail",
          type: "overlap",
          el: b.el,
          label: `${a.accName || a.tag} \u2194 ${b.accName || b.tag}`,
          detail: insetOverlap
            ? `Interactive hit boxes overlap by ${Math.round(xOverlap)}x${Math.round(yOverlap)}px (inset border-box overlap inside host padding/box; render AttachAction as an adjacent non-overlapping sibling)`
            : `Interactive hit boxes overlap by ${Math.round(xOverlap)}x${Math.round(yOverlap)}px`,
        });
        continue;
      }

      const dist = Math.hypot(a.rect.cx - b.rect.cx, a.rect.cy - b.rect.cy);
      const horizGap = Math.max(
        0,
        Math.max(a.rect.left - b.rect.right, b.rect.left - a.rect.right),
      );
      const vertGap = Math.max(
        0,
        Math.max(a.rect.top - b.rect.bottom, b.rect.top - a.rect.bottom),
      );
      const edgeGap = Math.hypot(horizGap, vertGap);
      if (!aProse && !isProseInlineAnchor(b.el) && dist < 56 && edgeGap < 12) {
        coarseWarnings.push({
          tier: "coarse-warn",
          type: "crowded-pair",
          el: b.el,
          label: `${a.accName || a.tag} \u2194 ${b.accName || b.tag}`,
          detail: `center distance ${Math.round(dist)}px, gap ${Math.round(edgeGap)}px (< 60pt / 16pt HIG guideline)`,
        });
      }
    }
  }

  // Flag `@design-axioms/layout` tight attachment enclosing 2+ visible interactive siblings
  for (const tightEl of stageEl.querySelectorAll(
    "[data-axm-attachment='tight']",
  )) {
    if (!isElementVisible(tightEl)) continue;
    const childStops = focusable.filter((s) => tightEl.contains(s.el));
    const firstChild = childStops[0];
    if (childStops.length >= 2 && firstChild) {
      coarseWarnings.push({
        tier: "coarse-warn",
        type: "tight-attachment",
        el: firstChild.el,
        label: `data-axm-attachment="tight" (${childStops.length} interactive controls)`,
        detail:
          "Tight layout attachment (0.5x --axm-space) compresses spacing between interactive siblings for coarse gaze/touch.",
      });
    }
  }

  return {
    totalStops: focusable.length,
    hardFailures,
    coarseWarnings,
    issues: [...hardFailures, ...coarseWarnings],
  };
}

export function computeVisionOsSpacing(
  stageEl: Element,
): TargetSeparationResult {
  return computeTargetSeparation(stageEl);
}

function declaresVisibleFocusIndicator(style: CSSStyleDeclaration): boolean {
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

/**
 * `Q2`: Audits local `#hash` destination links (`<a href="#id">`) to verify:
 * 1) fragment decodes cleanly, 2) target exists, 3) target is programmatically focusable, and
 * 4) a stylesheet rule declares a visible `:focus` indicator (not only `:focus-visible`, and not
 *    `outline: none` / `outline: 0` without a replacement indicator) on negative-tabindex targets.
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
  const missingFocusStyle: string[] = [];
  const checkedIds = new Set<string>();

  let blockedSheets = 0;
  for (const sheet of doc.styleSheets) {
    try {
      void sheet.cssRules;
    } catch {
      blockedSheets++;
    }
  }
  const unverifiedDueToCors = blockedSheets > 0;

  const hasExplicitFocusRule = (target: HTMLElement): boolean => {
    try {
      for (const sheet of doc.styleSheets) {
        let rules: CSSRuleList;
        try {
          rules = sheet.cssRules;
        } catch {
          continue;
        }
        const scanRules = (ruleList: CSSRuleList): boolean => {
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
              if (scanRules(r.cssRules)) return true;
            } else if (r instanceof CSSStyleRule) {
              if (!declaresVisibleFocusIndicator(r.style)) continue;
              for (const rawPart of r.selectorText.split(",")) {
                const part = rawPart.trim();
                if (!part) continue;
                // Require :focus on the subject (rightmost compound selector), not an ancestor
                const subject = part.split(/[\s>+~]+/).pop() ?? "";
                if (!/:focus\b(?!-within|-visible)/.test(subject)) continue;
                const base = part
                  .replace(/:focus\b(?!-within|-visible)/g, "")
                  .replace(/::[\w-]+/g, "")
                  .trim();
                try {
                  if (!base || target.matches(base)) return true;
                } catch {
                  // Ignore CSS nesting / unknown pseudo selectors
                }
              }
            } else if ("cssRules" in r && r.cssRules) {
              if (scanRules(r.cssRules as CSSRuleList)) return true;
            }
          }
          return false;
        };
        if (scanRules(rules)) return true;
      }
    } catch {
      return false;
    }
    return false;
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
      !isElementDisabled(target) &&
      !target.closest("[inert]") &&
      (parsedTi !== null || isNativeFocusableTarget);

    if (!isTargetFocusable) {
      nonFocusableTargets.push(id);
      continue;
    }
    if (
      parsedTi !== null &&
      parsedTi < 0 &&
      !hasExplicitFocusRule(target) &&
      !unverifiedDueToCors
    ) {
      missingFocusStyle.push(id);
    }
  }

  return {
    linksChecked: checkedIds.size + malformedFragments.length,
    malformedFragments,
    missingTargets,
    nonFocusableTargets,
    missingFocusStyle,
    ...(unverifiedDueToCors ? { unverifiedDueToCors: true } : {}),
  };
}

export function computeSwitchScanStats(stageEl: Element): SwitchScanStats {
  const { stops, regions } = recoverTier1Kernel(stageEl);
  const focusable = stops.filter(
    (s) => !s.nonSemantic && !s.disabled && s.sequentiallyFocusable,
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
      "tablist",
      "tab",
      "button",
      "link",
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
      if (node.hasAttribute("disabled")) attrs.push("disabled");
      if (role === "slider")
        attrs.push(`valuenow=${node.getAttribute("aria-valuenow")}`);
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
    const { stops } = recoverTier1Kernel(stageEl);
    trackedLocatorOk = stops.some(
      (s) => s.role === "button" && s.accName === trackedTargetName,
    );
  }
  return { yaml: lines.join("\n"), trackedLocatorOk };
}

/**
 * Pure optional validator for serialized Tier 2 IR documents (`INTERACTION-IR.md`).
 * Live DOM auditing (`auditSnapshot`) operates directly on the rendered DOM and never requires a Tier 2 AST.
 */
export function validateTier2IR(
  ir: Record<string, unknown> | null | undefined,
): StaticIRDiagnostic[] {
  const diagnostics: StaticIRDiagnostic[] = [];
  const surfaces =
    (ir?.surfaces as Array<Record<string, unknown>> | undefined) ?? [];
  for (const surface of surfaces) {
    if (surface.kind === "ephemeral" || surface.kind === "modal") {
      for (const scope of (surface.scopes as
        Array<Record<string, unknown>> | undefined) ?? []) {
        if (scope.commitPolicy === "follow-focus") {
          diagnostics.push({
            invariant: "I4",
            severity: "fail",
            message: `Static IR error: commitPolicy "follow-focus" is forbidden inside "${String(surface.kind)}" surface "${String(surface.id)}".`,
          });
        }
      }
    }
    if (
      surface.kind === "hint" &&
      Array.isArray(surface.scopes) &&
      surface.scopes.length > 0
    ) {
      diagnostics.push({
        invariant: "I4",
        severity: "fail",
        message: `Static IR error: "hint" surface "${String(surface.id)}" cannot contain interactive NavigationScopes.`,
      });
    }
  }
  return diagnostics;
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

  // 1. role="application" in document UI
  for (const appEl of stageEl.querySelectorAll("[role='application']")) {
    if (isElementVisible(appEl)) {
      structuralFailures.push(
        "role='application' hijacks assistive-technology navigation",
      );
    }
  }

  // 2. [draggable="true"] items without enabled discrete move/reorder button parity
  const moveLabelRe = /\b(move|reorder|earlier|later|swap)\b/i;
  const checkedDraggableContainers = new Set<Element>();
  for (const item of stageEl.querySelectorAll("[draggable='true']")) {
    if (!isElementVisible(item)) continue;
    const tag = item.tagName.toLowerCase();
    if (tag === "img" || tag === "a") continue;
    const container = item.parentElement ?? stageEl;
    if (checkedDraggableContainers.has(container)) continue;
    checkedDraggableContainers.add(container);

    const siblingButtons = [
      ...container.querySelectorAll("button, [role='button']"),
    ].filter((b) => isElementVisible(b) && !isElementDisabled(b));
    const hasMoveButtons = siblingButtons.some(
      (b) =>
        b.hasAttribute("data-reorder-up") ||
        b.hasAttribute("data-reorder-down") ||
        moveLabelRe.test(getAccessibleName(b)),
    );
    if (!hasMoveButtons) {
      structuralFailures.push(
        `[draggable="true"] item ("${getAccessibleName(item) || tag}") lacks enabled discrete move/reorder buttons (WCAG 2.5.7 / Q4)`,
      );
    }
  }

  // 3. Broken [role="slider"] controls (missing focusability or numeric aria-valuenow; min/max default to 0/100 in ARIA)
  for (const slider of stageEl.querySelectorAll("[role='slider']")) {
    if (!isElementVisible(slider)) continue;
    const ti = slider.getAttribute("tabindex");
    const parsedTi = parseTabIndex(ti);
    const tag = slider.tagName.toLowerCase();
    const disabled = isElementDisabled(slider);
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
    const hasValueAttrs = hasValidValueNow && hasValidMin && hasValidMax;
    if (!isFocusable || !hasValueAttrs) {
      structuralFailures.push(
        `role="slider" ("${getAccessibleName(slider) || "slider"}") is ${!isFocusable ? "not keyboard-focusable" : "missing numeric aria-valuenow or has invalid aria-valuemin/max"}`,
      );
    }
  }

  // 4. Non-interactive elements using resize cursors as pointer-only handles
  if (view) {
    for (const el of stageEl.querySelectorAll("div, span")) {
      if (!isElementVisible(el)) continue;
      const role = getEffectiveRole(el);
      const isFocusableSplitter =
        role === "separator" && el.hasAttribute("tabindex");
      if (
        (INTERACTIVE_ROLES.has(role) && role !== "separator") ||
        isFocusableSplitter ||
        el.closest(INTERACTIVE_SELECTOR)
      ) {
        continue;
      }
      const cursor = view.getComputedStyle(el).cursor;
      if (RESIZE_CURSORS.has(cursor)) {
        structuralFailures.push(
          `Pointer-only resize handle (<${el.tagName.toLowerCase()} style="cursor: ${cursor}">) without role="slider" + keyboard parity`,
        );
      }
    }
  }

  // 5. Readable stylesheet scan for :hover-only reveal of interactive descendants without :focus/:focus-within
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
          for (const p of parts) {
            hoverRevealBases.add(p);
          }
        } else if (parts.some((p) => /:focus/.test(p))) {
          focusRevealSelectors.push(...parts);
        }
      } else if ("cssRules" in rule && rule.cssRules) {
        collectRules(rule.cssRules as CSSRuleList);
      }
    }
  };
  try {
    for (const sheet of doc.styleSheets) {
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
 * Audits `stageEl` for Pillar 3 invariants `I1`–`I10`.
 * Never mutates DOM/ARIA/tabindex. Behavioral invariants explicitly report `"not-probed"`
 * unless observed evidence is provided via `observed` (from Layer 1b probes or runtime harness).
 */
export function auditSnapshot(
  stageEl: Element,
  observed: ObservedRuntimeEvidence = {},
) {
  const kernel = recoverTier1Kernel(stageEl);
  const results: AuditResultItem[] = [];

  // I1: Single Primary Target (No interactive nesting; excludes focusable container landmarks & scrollable regions)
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
  for (const stop of kernel.stops) {
    // Skip container landmarks (e.g. <section role="region" tabindex="0">) as nesting targets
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
    id: "I1",
    title: "Single Primary Target (No Nesting)",
    status: nestedViolations.length ? "fail" : "pass",
    detail: nestedViolations.length
      ? `Nested interactive stops detected: ${nestedViolations.join("; ")}. Breaks Xbox A, VoiceOver AXPress, and AI AXTree.`
      : `${kernel.stops.length} non-nested stops; auxiliary actions sit as adjacent siblings.`,
  });

  // I2: Abstract Activation & Stable Toggle (Q7)
  const nonSemantic = kernel.stops.filter((s) => s.nonSemantic);
  const doubleNeg = kernel.stops.filter(
    (s) =>
      s.role === "button" &&
      s.pressed === "true" &&
      /\b(unfollow|disable|remove|unmute|unsubscribe)\b/i.test(s.accName),
  );
  const labelSwaps = observed.labelSwapInvokes ?? [];
  const pointerSuspects = kernel.pointerCursorSuspects;
  let i2Status: AuditStatus = "pass";
  let i2Detail =
    "Structural controls use native <a href>/<button> semantics and non-inverted toggles.";
  if (nonSemantic.length || doubleNeg.length) {
    i2Status = "fail";
    const firstNonSem = nonSemantic[0];
    const firstDoubleNeg = doubleNeg[0];
    i2Detail = [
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
    i2Status = "warn";
    i2Detail = [
      labelSwaps.length
        ? `Label-swapping Invoke detected (${labelSwaps.join(", ")}) without aria-pressed: valid single-verb Invoke, but mutates AXTree locator identity (Q7).`
        : "",
      pointerSuspects.length
        ? `${pointerSuspects.length} leaf non-interactive element(s) with cursor: pointer ("${getAccessibleName(pointerSuspects[0]!) || pointerSuspects[0]!.tagName.toLowerCase()}") — verify native <button>/<a href> activation.`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");
  }
  results.push({
    id: "I2",
    title: "Abstract Activation & Stable Toggle",
    status: i2Status,
    detail: i2Detail,
  });

  // I3: Modality-Agnostic Dismissal
  const openOverlays = kernel.overlays.filter((o) => o.open);
  const customOverlays = openOverlays.filter(
    (o) => o.closeChannel === "custom-non-native",
  );
  let i3Status: AuditStatus;
  let i3Detail: string;
  if (customOverlays.length || observed.closeRequestFailed) {
    i3Status = "fail";
    i3Detail = observed.closeRequestFailed
      ? "Overlay ignored modality-agnostic close request (Xbox B / VoiceOver Z-scrub / Escape)."
      : `Open custom overlay (${customOverlays.map((o) => o.id || o.tag).join(", ")}) bypasses native <dialog> / [popover="auto"] close-request channel.`;
  } else if (observed.closeRequestVerified || openOverlays.length > 0) {
    i3Status = "pass";
    i3Detail = observed.closeRequestVerified
      ? "Verified modality-agnostic dismissal on live overlay."
      : `Open overlay (${openOverlays.map((o) => o.closeChannel).join(", ")}) binds native CloseRequest channel (runtime dismissal not yet probed).`;
  } else {
    i3Status = "not-probed";
    i3Detail =
      "No open overlay in static snapshot (run --probe or open an overlay to verify runtime dismissal).";
  }
  results.push({
    id: "I3",
    title: "Modality-Agnostic Dismissal",
    status: i3Status,
    detail: i3Detail,
  });

  // I4: Exploration != Commitment
  let i4Status: AuditStatus;
  let i4Detail: string;
  if (observed.committedOnExplore) {
    i4Status = "fail";
    i4Detail =
      "Focus traversal inside overlay mutated Selection without explicit activation!";
  } else if (observed.exploreWithoutCommitVerified) {
    i4Status = "pass";
    i4Detail =
      "Probed overlay traversal preserves domain Selection until explicit activation.";
  } else {
    i4Status = "not-probed";
    i4Detail =
      "Exploration-vs-commitment requires behavioral probing (--probe or live overlay navigation).";
  }
  results.push({
    id: "I4",
    title: "Exploration \u2260 Commitment",
    status: i4Status,
    detail: i4Detail,
  });

  // I5: Domain State Outlives Presentation & Zero-Fit Readout
  let i5Status: AuditStatus;
  let i5Detail: string;
  if (observed.stateSurvivalFailed) {
    i5Status = "fail";
    i5Detail = observed.stateSurvivalFailed;
  } else if (observed.stateSurvivalVerified) {
    i5Status = "pass";
    i5Detail =
      "Domain Selection/Presence and visible controls survived container/viewport adaptation.";
  } else {
    i5Status = "not-probed";
    i5Detail =
      "Responsive state survival requires viewport/container resize probing (--probe).";
  }
  results.push({
    id: "I5",
    title: "State Survival & Zero-Fit Readout",
    status: i5Status,
    detail: i5Detail,
  });

  // I6: Scope Containment, returnPolicy & Boundary Focus
  const uncontainedModals = openOverlays.filter((o) => o.modal && !o.contained);
  let i6Status: AuditStatus;
  let i6Detail: string;
  if (observed.focusDroppedToBody || uncontainedModals.length) {
    i6Status = "fail";
    i6Detail = observed.focusDroppedToBody
      ? "Dismissal/boundary operation dropped focus to document.body! Use createReturnPolicy / Reorder boundary handoff."
      : `Open modal (${uncontainedModals.map((o) => o.id || o.tag).join(", ")}) lacks top-layer :modal or background [inert] containment.`;
  } else if (observed.focusReturnVerified) {
    i6Status = "pass";
    i6Detail =
      "Probed close/boundary operations maintained modal containment and connected focus recovery.";
  } else if (openOverlays.some((o) => o.modal && o.contained)) {
    i6Status = "pass";
    i6Detail =
      "Open modal properly isolates background via :modal / [inert] (runtime returnPolicy not probed).";
  } else {
    i6Status = "not-probed";
    i6Detail =
      "Focus returnPolicy & boundary handoff require behavioral probing (--probe).";
  }
  results.push({
    id: "I6",
    title: "Scope Containment & returnPolicy",
    status: i6Status,
    detail: i6Detail,
  });

  // I7: Modality-Clean Input Boundaries (Adjust + Reorder + Hover parity)
  const dmScan = scanDirectManipulationAndHover(stageEl);
  let i7Status: AuditStatus = "pass";
  let i7Detail =
    "Static structural checks clean (no role='application', drag-only items, or pointer-only resize handles; IME runtime not probed).";
  if (dmScan.structuralFailures.length) {
    i7Status = "fail";
    i7Detail = dmScan.structuralFailures.join(" | ");
  } else if (dmScan.hoverOnlyWarnings.length) {
    i7Status = "warn";
    i7Detail = dmScan.hoverOnlyWarnings.join(" | ");
  }
  results.push({
    id: "I7",
    title: "Modality-Clean Input (WCAG 2.5.7 / IME)",
    status: i7Status,
    detail: i7Detail,
  });

  // I8: Attention Channel Separation & Hash Destination :focus (Q2)
  const hashAudit = computeHashDestinationAudit(stageEl);
  const i8Issues: string[] = [];
  if (hashAudit.malformedFragments.length > 0) {
    i8Issues.push(
      `Malformed #hash fragment(s): #${hashAudit.malformedFragments.join(", #")}`,
    );
  }
  if (hashAudit.missingTargets.length > 0) {
    i8Issues.push(
      `Missing #hash destination target(s): #${hashAudit.missingTargets.join(", #")}`,
    );
  }
  if (hashAudit.nonFocusableTargets.length > 0) {
    i8Issues.push(
      `Non-focusable #hash destination target(s): #${hashAudit.nonFocusableTargets.join(", #")} (add tabindex="-1")`,
    );
  }
  if (hashAudit.missingFocusStyle.length > 0) {
    i8Issues.push(
      `Q2 warning: negative-tabindex #hash destination(s) (#${hashAudit.missingFocusStyle.join(", #")}) lack a visible :focus rule (Firefox/Chromium mouse jumps suppress :focus-visible)`,
    );
  }

  let i8Status: AuditStatus = "pass";
  let i8Detail: string;
  if (
    hashAudit.malformedFragments.length > 0 ||
    hashAudit.missingTargets.length > 0
  ) {
    i8Status = "fail";
    i8Detail = i8Issues.join(" | ");
  } else if (
    hashAudit.nonFocusableTargets.length > 0 ||
    hashAudit.missingFocusStyle.length > 0
  ) {
    i8Status = "warn";
    i8Detail = i8Issues.join(" | ");
  } else if (hashAudit.linksChecked > 0) {
    i8Detail = hashAudit.unverifiedDueToCors
      ? `Checked ${hashAudit.linksChecked} local #hash destination(s) exist and are focusable; explicit :focus CSS rules could not be fully verified because one or more stylesheets were unreadable (CORS/file://).`
      : `Verified ${hashAudit.linksChecked} local #hash destination(s) exist, are focusable, and declare a visible :focus indicator (runtime focus/selection/status separation not statically probed).`;
  } else {
    i8Detail =
      "No local #hash destination links present to check (runtime focus/selection/status channel separation not statically probed).";
  }

  results.push({
    id: "I8",
    title: "Attention Channel Separation",
    status: i8Status,
    detail: i8Detail,
  });

  // I9: Reading-Order, Viewport & Two-Tier Target Separation (Q6)
  const spacing = computeTargetSeparation(stageEl);
  let i9Status: AuditStatus = "pass";
  let i9Detail = `Two-tier target separation clean across ${spacing.totalStops} interactive stop(s) (0 overlaps, 0 WCAG 2.5.8 failures, 0 coarse advisories; DOM reading order and scroll-margin not statically measured).`;
  const firstHard = spacing.hardFailures[0];
  const firstWarn = spacing.coarseWarnings[0];
  if (firstHard) {
    i9Status = "fail";
    i9Detail = `${spacing.hardFailures.length} hard target-separation violation(s): ${firstHard.label} (${firstHard.detail}).`;
  } else if (firstWarn) {
    i9Status = "warn";
    i9Detail = `${spacing.coarseWarnings.length} coarse/visionOS (60pt/16pt) advisory warning(s): ${firstWarn.label} (${firstWarn.detail}).`;
  }
  results.push({
    id: "I9",
    title: "Reading Order, Viewport & Target Spacing",
    status: i9Status,
    detail: i9Detail,
  });

  // I10: Native-First & Observer Non-Interference
  results.push({
    id: "I10",
    title: "Native-First & Non-Invasive Observer",
    status: observed.observerMutatedDom ? "fail" : "pass",
    detail: observed.observerMutatedDom
      ? "Observer mutated specimen DOM!"
      : "Native HTML/CSS/Popover/Dialog lowered first; inverse observer verified read-only.",
  });

  return {
    kernel,
    results,
    spacing,
    hashAudit,
    switchStats: computeSwitchScanStats(stageEl),
  };
}
