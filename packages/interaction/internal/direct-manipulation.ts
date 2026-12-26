/**
 * Static pointer, drag, resize, slider, and hover-reveal parity scan
 * (`pointer-drag-parity`, WCAG 2.5.7).
 */

import {
  INTERACTIVE_ROLES,
  INTERACTIVE_SELECTOR,
  describeElement,
  getAccessibleName,
  getAllStyleSheets,
  getEffectiveRole,
  isElementVisible,
  isNativelyDisabled,
  isSequentiallyFocusable,
} from "./dom.ts";

const RESIZE_CURSORS = new Set([
  "ew-resize",
  "col-resize",
  "ns-resize",
  "row-resize",
  "nwse-resize",
  "nesw-resize",
]);

const MOVE_LABEL_RE =
  /\b(move|reorder|earlier|later|swap|up|down|left|right|previous|next)\b/i;

export interface DirectManipulationItem {
  readonly subrule:
    | "role-application"
    | "draggable-without-reorder"
    | "broken-slider"
    | "pointer-only-resize"
    | "pointer-capture-drag"
    | "hover-only-reveal";
  readonly el?: Element;
  readonly selector: string;
  readonly label: string;
  readonly detail: string;
}

export interface DirectManipulationScan {
  readonly structuralFailures: string[];
  readonly hoverOnlyWarnings: string[];
  readonly failureItems: DirectManipulationItem[];
  readonly warningItems: DirectManipulationItem[];
}

function hasReorderButtonParity(btn: Element): boolean {
  return (
    btn.hasAttribute("data-reorder-up") ||
    btn.hasAttribute("data-reorder-down") ||
    btn.hasAttribute("data-reorder-left") ||
    btn.hasAttribute("data-reorder-right") ||
    MOVE_LABEL_RE.test(getAccessibleName(btn))
  );
}

export function scanDirectManipulationAndHover(
  stageEl: Element,
): DirectManipulationScan {
  const structuralFailures: string[] = [];
  const hoverOnlyWarnings: string[] = [];
  const failureItems: DirectManipulationItem[] = [];
  const warningItems: DirectManipulationItem[] = [];
  const doc = stageEl.ownerDocument;
  const view = doc.defaultView;

  const recordFailure = (
    subrule: DirectManipulationItem["subrule"],
    el: Element,
    label: string,
    detail: string,
  ) => {
    structuralFailures.push(detail);
    failureItems.push({
      subrule,
      el,
      selector: describeElement(el),
      label,
      detail,
    });
  };

  // 1. role="application" in document UI
  for (const appEl of stageEl.querySelectorAll("[role='application']")) {
    if (isElementVisible(appEl)) {
      recordFailure(
        "role-application",
        appEl,
        getAccessibleName(appEl) || appEl.tagName.toLowerCase(),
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
    if (!siblingButtons.some(hasReorderButtonParity)) {
      const label = getAccessibleName(item) || tag;
      recordFailure(
        "draggable-without-reorder",
        item,
        label,
        `[draggable="true"] item ("${label}") lacks discrete move/reorder buttons (WCAG 2.5.7)`,
      );
    }
  }

  // 3. Broken [role="slider"] controls
  for (const slider of stageEl.querySelectorAll("[role='slider']")) {
    if (!isElementVisible(slider)) continue;
    const focusable = isSequentiallyFocusable(slider);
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
    if (!focusable || !(hasValidValueNow && hasValidMin && hasValidMax)) {
      const label = getAccessibleName(slider) || "slider";
      recordFailure(
        "broken-slider",
        slider,
        label,
        `role="slider" ("${label}") is ${!focusable ? "not keyboard-focusable" : "missing numeric aria-valuenow or has invalid aria-valuemin/max"}`,
      );
    }
  }

  // 4. Non-interactive elements using resize cursors or pointer-capture drag handles
  if (view) {
    const hasVisibleRangeOrSliderParity = (root: Element): boolean =>
      [
        ...root.querySelectorAll(
          "input[type='range'], [role='slider'], [role='separator'][tabindex]",
        ),
      ].some((c) => isElementVisible(c) && isSequentiallyFocusable(c));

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
        role === "separator" && isSequentiallyFocusable(el);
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
        recordFailure(
          "pointer-only-resize",
          el,
          getAccessibleName(el) || tag,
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
              hasReorderButtonParity(b)),
        );
        if (!hasParity) {
          recordFailure(
            "pointer-capture-drag",
            el,
            getAccessibleName(el) || tag,
            `Pointer-capture drag surface (<${tag}> with ${el.hasAttribute("data-drag-handle") ? "data-drag-handle" : "touch-action: none"}) lacks visible discrete button or slider parity (WCAG 2.5.7)`,
          );
        }
      }
    }
  }

  // 5. Readable stylesheet scan (including adoptedStyleSheets) for :hover-only interactive reveals
  const hoverRevealBases = new Set<string>();
  const focusRevealSelectors: string[] = [];
  const hiddenAtRestSelectors = new Set<string>();
  const collectRules = (ruleList: CSSRuleList) => {
    for (const rule of ruleList) {
      if (rule instanceof CSSStyleRule) {
        const sel = rule.selectorText;
        const st = rule.style;
        const parts = sel
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

        const hidesContent =
          st.display === "none" ||
          st.visibility === "hidden" ||
          st.visibility === "collapse" ||
          (st.opacity !== "" && Number(st.opacity) < 0.05);
        if (hidesContent) {
          for (const p of parts) {
            if (!p.includes(":hover")) {
              hiddenAtRestSelectors.add(p);
            }
          }
        }

        const showsContent =
          (st.display && st.display !== "none") ||
          st.visibility === "visible" ||
          (st.opacity !== "" && Number(st.opacity) > 0);
        if (!showsContent) continue;

        const allHover =
          parts.length > 0 &&
          parts.every((p) => p.includes(":hover") && !/:focus/.test(p));
        if (allHover) {
          for (const p of parts) hoverRevealBases.add(p);
        } else if (parts.some((p) => /:focus/.test(p))) {
          focusRevealSelectors.push(...parts);
        }
      } else if (
        typeof CSSMediaRule !== "undefined" &&
        rule instanceof CSSMediaRule
      ) {
        if (view && typeof view.matchMedia === "function") {
          try {
            if (!view.matchMedia(rule.conditionText).matches) continue;
          } catch {
            // Continue if conditionText isn't evaluable
          }
        }
        collectRules(rule.cssRules);
      } else if ("cssRules" in rule && rule.cssRules) {
        collectRules(rule.cssRules as CSSRuleList);
      }
    }
  };
  const isHiddenAtRest = (el: Element, hoverSel: string): boolean => {
    if (el.hasAttribute("hidden")) return true;
    for (const hiddenSel of hiddenAtRestSelectors) {
      try {
        if (el.matches(hiddenSel)) return true;
      } catch {
        // Ignore selectors unsupported by matches()
      }
    }
    if (!view) return false;
    // If the hover rule is not currently active on this element, computed style
    // also reflects any inline/UA resting hidden state.
    let hoverActive = false;
    try {
      hoverActive = el.matches(hoverSel);
    } catch {
      hoverActive = false;
    }
    if (hoverActive) return false;
    const s = view.getComputedStyle(el);
    if (
      s.display === "none" ||
      s.visibility === "hidden" ||
      s.visibility === "collapse"
    ) {
      return true;
    }
    const opacity = Number.parseFloat(s.opacity || "1");
    return Number.isFinite(opacity) && opacity < 0.05;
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
        const revealingMatches = matches.filter(
          (m) =>
            isHiddenAtRest(m, hoverSel) &&
            (m.matches(INTERACTIVE_SELECTOR) ||
              Boolean(m.querySelector(INTERACTIVE_SELECTOR))),
        );
        if (revealingMatches.length > 0) {
          const detail = `CSS rule "${hoverSel}" reveals hidden interactive control(s) on :hover without companion :focus/:focus-within. Add :focus-within (or keep the action visible) so keyboard and touch users can reach it.`;
          hoverOnlyWarnings.push(detail);
          for (const revealingMatch of revealingMatches) {
            warningItems.push({
              subrule: "hover-only-reveal",
              el: revealingMatch,
              selector: describeElement(revealingMatch),
              label: hoverSel,
              detail,
            });
          }
        }
      } catch {
        // Ignore complex pseudo selectors unsupported by querySelectorAll
      }
    }
  } catch {
    // Ignore stylesheet inspection errors
  }

  return { structuralFailures, hoverOnlyWarnings, failureItems, warningItems };
}
