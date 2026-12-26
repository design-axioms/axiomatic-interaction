/**
 * Local `#hash` destination reachability, visible arrival styling (`:target` /
 * `:focus` / `:focus-visible`), and sticky-header `scroll-margin-block-start`
 * (WCAG 2.4.11) audit across `document.styleSheets` and `adoptedStyleSheets`.
 */

import {
  getAllStyleSheets,
  isElementVisible,
  isProgrammaticallyFocusable,
  parseTabIndex,
} from "./dom.ts";
import type { HashDestinationAudit } from "./types.ts";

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

function findScrollContainer(
  el: Element,
  doc: Document,
  view: Window,
): Element {
  let cur = el.parentElement;
  while (cur && cur !== doc.documentElement && cur !== doc.body) {
    const s = view.getComputedStyle(cur);
    const oy = s.overflowY || s.overflow;
    if (
      (oy === "auto" ||
        oy === "scroll" ||
        oy === "overlay" ||
        oy === "hidden") &&
      cur.scrollHeight > cur.clientHeight + 1
    ) {
      return cur;
    }
    cur = cur.parentElement;
  }
  return doc.documentElement;
}

interface StickyHeaderInfo {
  readonly height: number;
  readonly bottom: number;
  readonly scrollport: Element;
  readonly isFixed: boolean;
}

function collectTopStickyOrFixedHeaders(
  doc: Document,
  view: Window,
): StickyHeaderInfo[] {
  interface CandidateBar {
    readonly topRelative: number;
    readonly bottomRelative: number;
    readonly bottomViewport: number;
    readonly scrollport: Element;
    readonly isFixed: boolean;
  }
  const byScrollport = new Map<Element, CandidateBar[]>();

  for (const el of doc.querySelectorAll("header, nav, [role='banner']")) {
    if (!isElementVisible(el)) continue;
    const style = view.getComputedStyle(el);
    if (style.position === "fixed" || style.position === "sticky") {
      const r = el.getBoundingClientRect();
      if (r.height < 24) continue;
      const isFixed = style.position === "fixed";
      const scrollport = isFixed
        ? doc.documentElement
        : findScrollContainer(el, doc, view);
      const scrollportTop =
        isFixed || scrollport === doc.documentElement
          ? 0
          : scrollport.getBoundingClientRect().top;
      const topRelative = r.top - scrollportTop;
      let list = byScrollport.get(scrollport);
      if (!list) {
        list = [];
        byScrollport.set(scrollport, list);
      }
      list.push({
        topRelative,
        bottomRelative: topRelative + r.height,
        bottomViewport: r.bottom,
        scrollport,
        isFixed,
      });
    }
  }

  const headers: StickyHeaderInfo[] = [];
  for (const [scrollport, bars] of byScrollport) {
    bars.sort((a, b) => a.topRelative - b.topRelative);
    let extent = 0;
    let maxBottomViewport = 0;
    let anyFixed = false;
    for (const bar of bars) {
      if (bar.topRelative <= extent + 4 && bar.bottomRelative > extent) {
        extent = bar.bottomRelative;
        maxBottomViewport = Math.max(maxBottomViewport, bar.bottomViewport);
        if (bar.isFixed) anyFixed = true;
      }
    }
    if (extent >= 24) {
      headers.push({
        height: extent,
        bottom: maxBottomViewport,
        scrollport,
        isFixed: anyFixed,
      });
    }
  }
  return headers;
}

function resolveScrollPaddingLength(
  raw: string,
  scrollport: Element,
  doc: Document,
  view: Window,
): number {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === "auto") return 0;
  const num = Number.parseFloat(trimmed);
  if (!Number.isFinite(num) || num <= 0) return 0;
  if (trimmed.endsWith("%")) {
    const base =
      scrollport === doc.documentElement
        ? view.innerHeight
        : scrollport.clientHeight;
    return (num / 100) * base;
  }
  return num;
}

function readScrollPaddingStart(
  scrollport: Element,
  doc: Document,
  view: Window,
): number {
  const style = view.getComputedStyle(scrollport);
  const blockStart = resolveScrollPaddingLength(
    style.scrollPaddingBlockStart || "",
    scrollport,
    doc,
    view,
  );
  if (blockStart > 0) return blockStart;
  return resolveScrollPaddingLength(
    style.scrollPaddingTop || "",
    scrollport,
    doc,
    view,
  );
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
  const stickyHeaders = view ? collectTopStickyOrFixedHeaders(doc, view) : [];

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
    if (!isProgrammaticallyFocusable(target)) {
      nonFocusableTargets.push(id);
      continue;
    }

    if (stickyHeaders.length > 0 && view) {
      const targetScrollport = findScrollContainer(target, doc, view);
      const scrollMargin = Number.parseFloat(
        view.getComputedStyle(target).scrollMarginBlockStart || "0",
      );
      const hasTargetMargin = Number.isFinite(scrollMargin) && scrollMargin > 0;
      if (!hasTargetMargin) {
        const scrollportPadding = readScrollPaddingStart(
          targetScrollport,
          doc,
          view,
        );
        const scrollportTop = targetScrollport.getBoundingClientRect().top;
        let uncovered = false;
        for (const h of stickyHeaders) {
          if (h.scrollport === targetScrollport) {
            if (scrollportPadding < h.height - 1) {
              uncovered = true;
              break;
            }
          } else if (
            h.isFixed ||
            (h.scrollport !== targetScrollport &&
              h.scrollport.contains(targetScrollport))
          ) {
            // An ancestor fixed/sticky header can obscure targets inside a nested
            // scrollport either when the ancestor scrollport brings the pane under
            // the header or when the pane already starts beneath the header.
            const ancestorPadding = readScrollPaddingStart(
              h.scrollport,
              doc,
              view,
            );
            const ancestorUncovered = ancestorPadding < h.height - 1;
            const overlapPx = h.bottom - Math.max(0, scrollportTop);
            const paneOverlapUncovered =
              overlapPx > 1 && scrollportPadding < overlapPx - 1;
            if (ancestorUncovered || paneOverlapUncovered) {
              uncovered = true;
              break;
            }
          }
        }
        if (uncovered) {
          missingScrollMargin.push(id);
        }
      }
    }

    const parsedTi = parseTabIndex(target.getAttribute("tabindex"));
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
