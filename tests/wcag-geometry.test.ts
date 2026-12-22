import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  circleIntersectsRect,
  wcag258CircleCollides,
} from "../packages/interaction/auditor.ts";
import type { BoxRect } from "../packages/interaction/auditor.ts";
import { findFragmentOverlap } from "../packages/interaction/internal/target-separation.ts";

function makeRect(
  left: number,
  top: number,
  width: number,
  height: number,
): BoxRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    cx: left + width / 2,
    cy: top + height / 2,
  };
}

describe("WCAG 2.5.8 true 24px circle spacing geometry", () => {
  it("fails two 4x4 targets at (0,0) and (20,0) because centers are 20px (< 24px) apart", () => {
    const a = makeRect(0, 0, 4, 4);
    const b = makeRect(20, 0, 4, 4);
    assert.equal(wcag258CircleCollides(a, b, true), true);
    assert.equal(wcag258CircleCollides(b, a, true), true);
  });

  it("passes a 4x4 target at (0,0) and a 24x24 target at (13,13) because nearest corner is sqrt(242) ≈ 15.56px >= 12px", () => {
    const a = makeRect(0, 0, 4, 4);
    const b = makeRect(13, 13, 24, 24);
    assert.equal(circleIntersectsRect(a.cx, a.cy, 12, b), false);
    assert.equal(wcag258CircleCollides(a, b, false), false);
  });

  it("treats exact tangent boundaries (distance == 24px circle-circle and 12px circle-rect) as non-intersecting", () => {
    const a = makeRect(0, 0, 4, 4); // center (2, 2)
    const bUndersized = makeRect(24, 0, 4, 4); // center (26, 2) -> dist = 24
    const bFull = makeRect(14, 0, 24, 24); // left = 14 -> dist from (2,2) to (14,2) = 12
    assert.equal(wcag258CircleCollides(a, bUndersized, true), false);
    assert.equal(wcag258CircleCollides(a, bFull, false), false);
  });

  it("uses unrounded floating-point coordinates so a 23.6x24 adjacent target fails WCAG 2.5.8", () => {
    const a = makeRect(0, 0, 23.6, 24); // cx = 11.8
    const b = makeRect(23.6, 0, 24, 24); // nearest point x = 23.6, dist = 11.8 < 12
    assert.equal(wcag258CircleCollides(a, b, false), true);
  });
});

describe("multi-line inline fragment overlap geometry", () => {
  it("reports no overlap when a sibling sits in the empty void of a wrapped link's union bounding box", () => {
    // Link A wraps from the right edge of line 1 to the left edge of line 2.
    const linkAFragments = [makeRect(320, 0, 80, 20), makeRect(0, 24, 60, 20)];
    // Link B sits on line 2 to the right of Link A's second fragment — completely
    // inside Link A's union bounding box [0..400, 0..44], yet disjoint from both fragments.
    const linkBFragments = [makeRect(72, 24, 64, 20)];
    assert.equal(findFragmentOverlap(linkAFragments, linkBFragments), null);
  });

  it("reports the real fragment overlap when two fragments genuinely intersect", () => {
    const linkAFragments = [makeRect(320, 0, 80, 20), makeRect(0, 24, 80, 20)];
    const linkBFragments = [makeRect(60, 24, 64, 20)];
    const overlap = findFragmentOverlap(linkAFragments, linkBFragments);
    assert.ok(overlap);
    assert.equal(overlap.xOverlap, 20);
    assert.equal(overlap.yOverlap, 20);
    assert.equal(overlap.insetOverlap, false);
  });
});
