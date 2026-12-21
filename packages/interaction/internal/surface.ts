/**
 * Non-mutating DOM surface recovery and modality projections:
 * - `recoverAuditSurface`: stops, overlays, landmark and scroll regions, pointer suspects
 * - `computeSpatialNavNext`: 2D D-pad ray-casting projection
 * - `computeSwitchScanStats`: iOS Switch Control item-grouping step model
 * - `buildAgentYaml`: declarative accessibility-tree projection for agents
 */

import {
  CONTAINER_NON_INTERACTIVE_ROLES,
  INTERACTIVE_ROLES,
  INTERACTIVE_SELECTOR,
  NATIVE_INTERACTIVE_TAGS,
  getAccessibleName,
  getEffectiveRole,
  isAriaDisabled,
  isElementDisabled,
  isElementVisible,
  isNativeInteractiveControl,
  isNativelyDisabled,
  isScrollableContainer,
  isSequentiallyFocusable,
  parseTabIndex,
  readCheckedState,
  toBoxRect,
} from "./dom.ts";
import { recoverScrollRegions } from "./scroll-regions.ts";
import type {
  AuditSurface,
  RecoveredOverlay,
  RecoveredRegion,
  RecoveredStop,
  SwitchScanStats,
} from "./types.ts";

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
    if (view.getComputedStyle(el).cursor === "pointer") {
      suspects.push(el);
    }
  }
  return suspects;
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

    if (
      !isNativeInteractiveControl(el) &&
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
    const nonSemanticReason = detectNonSemanticReason(el, role, tabIndexAttr);
    trackedEls.add(el);

    stops.push({
      el,
      id: el.id || null,
      tag,
      role,
      accName: getAccessibleName(el),
      tabindex: tabIndexAttr,
      sequentiallyFocusable: isSequentiallyFocusable(el),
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

  const scrollRegions = recoverScrollRegions(stageEl);
  return { stops, overlays, regions, scrollRegions, pointerCursorSuspects };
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

export function computeSwitchScanStats(
  stageEl: Element,
  surface: AuditSurface = recoverAuditSurface(stageEl),
): SwitchScanStats {
  const { stops, regions } = surface;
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
