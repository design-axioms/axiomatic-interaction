/**
 * Two-tier target separation (`target-size-minimum`) and WCAG 2.5.8 geometry:
 * - `hardFailures` (`normative-spec`): overlapping sibling interactive rects
 *   (>1.5px on both axes, clipped against non-shared overflow/scroll ancestors)
 *   or WCAG 2.5.8 (<24px without 24px circle clearance).
 * - `coarseWarnings` (`model-advisory`): compact targets (<28px on either axis;
 *   wide >=44x24px rows are exempt on fine-pointer viewports) and crowded pairs
 *   (center distance <56px and edge gap <12px; stacked full-width rows exempt
 *   at >=24px height on fine pointer and >=44px height on coarse pointer).
 */

import {
  clipRectByExclusiveAncestors,
  collectClippingAncestors,
  shareClippingChain,
} from "./clipping.ts";
import { recoverAuditSurface } from "./surface.ts";
import type {
  AuditSurface,
  BoxRect,
  SpacingIssue,
  TargetSeparationResult,
} from "./types.ts";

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

/**
 * WCAG 2.5.8 Inline Exception: exempt inline targets (`display: inline`) whose
 * size is constrained by the line-height of surrounding non-target text:
 *   1. Inline `<a>` links inside prose (`p, blockquote, figcaption, dd`) with
 *      surrounding non-link text.
 *   2. Inline interactive tokens (e.g. `<a>` or `<span role="button">` type
 *      inspectors) inside `<code>` / `<pre>` blocks with surrounding non-target
 *      code text.
 *
 * Do NOT exempt navigation links inside `<li>`, data-table action links inside
 * `<td>`/`<th>`, or non-inline (`inline-block` / `inline-flex`) buttons.
 */
function isInlineTextConstrainedTarget(el: HTMLElement): boolean {
  const tag = el.tagName.toLowerCase();
  const view = el.ownerDocument.defaultView;
  if (view) {
    const display = view.getComputedStyle(el).display;
    if (display !== "inline") return false;
  }

  const codeHost = el.closest("pre, code");
  if (codeHost) {
    const hostText = (codeHost.textContent ?? "").replace(/\s+/g, " ").trim();
    let interactiveLen = 0;
    for (const node of codeHost.querySelectorAll(
      'a[href], button, [role="button"], [role="link"], [tabindex]',
    )) {
      // Avoid double-counting nested interactive elements inside `codeHost`,
      // without letting an ancestor like `<pre tabindex="0">` outside
      // `codeHost` suppress counting interactive tokens inside `<code>`.
      const nestedAncestor = node.parentElement?.closest(
        'a[href], button, [role="button"], [role="link"], [tabindex]',
      );
      if (
        nestedAncestor &&
        nestedAncestor !== codeHost &&
        codeHost.contains(nestedAncestor)
      ) {
        continue;
      }
      interactiveLen += (node.textContent ?? "")
        .replace(/\s+/g, " ")
        .trim().length;
    }
    if (hostText.length - interactiveLen >= 6) return true;
  }

  if (tag !== "a") return false;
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

export function computeTargetSeparation(
  stageEl: Element,
  surface: AuditSurface = recoverAuditSurface(stageEl),
): TargetSeparationResult {
  const view = stageEl.ownerDocument?.defaultView;
  const isCoarsePointer =
    typeof view?.matchMedia === "function"
      ? view.matchMedia("(pointer: coarse)").matches
      : false;
  const fullRowMinHeight = isCoarsePointer ? 44 : 24;
  const focusable = surface.stops.filter(
    (s) => !s.nonSemantic && !s.nativelyDisabled,
  );
  const clipChains = focusable.map((s) => collectClippingAncestors(s.el));
  const hardFailures: SpacingIssue[] = [];
  const coarseWarnings: SpacingIssue[] = [];

  for (let i = 0; i < focusable.length; i++) {
    const a = focusable[i];
    const aClippers = clipChains[i];
    if (!a || !aClippers) continue;
    const aProse = isInlineTextConstrainedTarget(a.el);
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
        const bProse = isInlineTextConstrainedTarget(b.el);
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

    const isCompactFineRow =
      !isCoarsePointer && a.rect.width >= 44 && a.rect.height >= 24;
    if (
      aHas24SpacingException &&
      !aProse &&
      !isCompactFineRow &&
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
      // Two adjacent, non-overlapping, vertically stacked single-action rows
      // meet WCAG 2.5.8 at 0px gap: >= 24px tall on fine-pointer desktop chrome
      // (e.g., dense trees/sidebars) and >= 44px tall on coarse-pointer touch.
      const isFullRowPair =
        horizGap === 0 &&
        aRect.width >= 44 &&
        aRect.height >= fullRowMinHeight &&
        bRect.width >= 44 &&
        bRect.height >= fullRowMinHeight &&
        Math.abs(aRect.left - bRect.left) <= 2 &&
        Math.abs(aRect.right - bRect.right) <= 2;
      if (
        !aProse &&
        !isInlineTextConstrainedTarget(b.el) &&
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
