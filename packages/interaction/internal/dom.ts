/**
 * Single source of truth for DOM, ARIA, focusability, visibility, and
 * stylesheet primitives shared across all interaction auditor modules.
 */

import { computeAccessibleName, getRole } from "dom-accessibility-api";
import type { BoxRect } from "./types.ts";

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

export const NATIVE_INTERACTIVE_TAGS = new Set([
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
]);

export const INTERACTIVE_ROLES = new Set([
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

export const CONTAINER_NON_INTERACTIVE_ROLES = new Set([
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

export function parseTabIndex(attr: string | null): number | null {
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

/**
 * True when `el` is a natively interactive HTML element (`<a href>`, `<button>`,
 * non-hidden `<input>`, `<select>`, `<textarea>`, `<summary>`).
 */
export function isNativeInteractiveControl(el: Element): boolean {
  const tag = el.tagName.toLowerCase();
  if (tag === "a") return el.hasAttribute("href");
  if (tag === "input") {
    return (el.getAttribute("type") || "").toLowerCase() !== "hidden";
  }
  return (
    tag === "button" ||
    tag === "select" ||
    tag === "textarea" ||
    tag === "summary"
  );
}

/**
 * True when `el` is reachable in sequential keyboard Tab order (`tabindex >= 0`
 * or an enabled native interactive control without negative `tabindex`).
 * Note: `aria-disabled="true"` intentionally remains sequentially focusable.
 */
export function isSequentiallyFocusable(el: Element): boolean {
  if (isNativelyDisabled(el)) return false;
  if (el.closest("[inert]")) return false;
  const parsedTi = parseTabIndex(el.getAttribute("tabindex"));
  if (isNativeInteractiveControl(el)) {
    return parsedTi === null || parsedTi >= 0;
  }
  return parsedTi !== null && parsedTi >= 0;
}

/**
 * True when `el` can receive programmatic or sequential focus (includes
 * `tabindex="-1"` destinations such as `#hash` targets).
 */
export function isProgrammaticallyFocusable(el: Element): boolean {
  if (isNativelyDisabled(el)) return false;
  if (el.closest("[inert]")) return false;
  return (
    parseTabIndex(el.getAttribute("tabindex")) !== null ||
    isNativeInteractiveControl(el)
  );
}

export function isElementVisible(
  el: Element | null | undefined,
): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  if (
    el.tagName === "AXM-DEVTOOLS" ||
    el.hasAttribute("data-axm-mechanical") ||
    el.closest("axm-devtools, [data-axm-mechanical]") !== null
  ) {
    return false;
  }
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

function escapeSelectorIdent(value: string): string {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function escapeSelectorAttrValue(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

/** Builds a concise, valid CSS selector for an element. */
export function describeElement(el: Element): string {
  const tag = el.tagName.toLowerCase();
  if (el.id) return `${tag}#${escapeSelectorIdent(el.id)}`;
  const classes = Array.from(el.classList)
    .filter((c) => !c.startsWith("s-") && !c.startsWith("svelte-"))
    .slice(0, 2)
    .map(escapeSelectorIdent);
  const axm = el.getAttribute("data-axm");
  const base = classes.length > 0 ? `${tag}.${classes.join(".")}` : tag;
  return axm ? `${base}[data-axm="${escapeSelectorAttrValue(axm)}"]` : base;
}

/** Attaches a non-enumerable `el` reference so JSON serialization and deep equality stay clean. */
export function attachElementHandle<T extends object>(
  target: T,
  el: Element | undefined,
): T {
  if (el) {
    Object.defineProperty(target, "el", {
      value: el,
      enumerable: false,
      configurable: true,
    });
  }
  return target;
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

export function getAllStyleSheets(stageEl: Element): CSSStyleSheet[] {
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

export function toBoxRect(rect: DOMRect): BoxRect {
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

// Shared policy with @design-axioms/layout's scroll-reachability bridge.
export const SCROLL_OVERFLOW_TOLERANCE_PX = 2;

export function scrollableAxes(el: Element) {
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  return {
    x:
      (style?.overflowX === "auto" || style?.overflowX === "scroll") &&
      el.scrollWidth - el.clientWidth > SCROLL_OVERFLOW_TOLERANCE_PX,
    y:
      (style?.overflowY === "auto" || style?.overflowY === "scroll") &&
      el.scrollHeight - el.clientHeight > SCROLL_OVERFLOW_TOLERANCE_PX,
  };
}

export function isScrollableContainer(el: Element): boolean {
  const { x, y } = scrollableAxes(el);
  return x || y;
}

export function readCheckedState(el: HTMLElement): string | null {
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

export function isInteractiveNestingAncestor(el: HTMLElement): boolean {
  if (isNativeInteractiveControl(el)) return true;
  const role = getEffectiveRole(el);
  if (INTERACTIVE_ROLES.has(role)) {
    if (role === "separator") return el.hasAttribute("tabindex");
    return true;
  }
  if (el.hasAttribute("onclick")) return true;
  if (CONTAINER_NON_INTERACTIVE_ROLES.has(role)) return false;
  if (isScrollableContainer(el)) return false;
  const ti = parseTabIndex(el.getAttribute("tabindex"));
  return ti !== null && ti >= 0;
}
