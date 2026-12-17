/**
 * CSS overflow clipping and containing-block geometry for target separation.
 *
 * Isolates real-browser CSS rules verified across Chromium and WebKit:
 * - Non-clipping display boxes (`contents`, `inline`, `ruby*`, table row/column
 *   groups) never clip.
 * - Transformable-box containing blocks for `position: fixed` and `position:
 *   absolute` (including individual `translate`/`scale`/`rotate`, `filter`,
 *   `backdrop-filter`, `contain`, and `content-visibility`, while excluding
 *   `container-type` which does not establish a positioned containing block).
 * - Viewport-coordinate scaling of layout `clientWidth`/`clientHeight` for
 *   axis-aligned scales, conservative bounding-box fallback under rotations/3D
 *   transforms, and `overflow-clip-margin` reference-box expansion.
 * - Top-layer elements (`:modal`, `:popover-open`) escape ancestor clips.
 */

import type { BoxRect } from "./types.ts";

const CLIPPING_OVERFLOW_VALUES = new Set(["hidden", "clip", "scroll", "auto"]);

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

export interface AncestorClipBox {
  readonly el: Element;
  readonly clipsX: boolean;
  readonly clipsY: boolean;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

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

export function collectClippingAncestors(
  el: HTMLElement,
): readonly AncestorClipBox[] {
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

export function shareClippingChain(
  a: readonly AncestorClipBox[],
  b: readonly AncestorClipBox[],
): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i]?.el !== b[i]?.el) return false;
  }
  return true;
}

export function clipRectByExclusiveAncestors(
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
