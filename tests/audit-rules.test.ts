import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUDIT_RULES } from "../packages/interaction/auditor.ts";
import type { AuditRuleId } from "../packages/interaction/auditor.ts";
import {
  isScrollableContainer,
  scrollableAxes,
} from "../packages/interaction/internal/dom.ts";

describe("scrollable axes", () => {
  function box(x: number, y: number, overflowX: string, overflowY: string) {
    return {
      clientWidth: 100,
      scrollWidth: 100 + x,
      clientHeight: 100,
      scrollHeight: 100 + y,
      ownerDocument: {
        defaultView: { getComputedStyle: () => ({ overflowX, overflowY }) },
      },
    } as unknown as Element;
  }

  it("tolerates two pixels of rounding on each permitted axis", () => {
    for (const delta of [0, 1, 2, 3, 40]) {
      const horizontal = box(delta, 0, "auto", "auto");
      const vertical = box(0, delta, "scroll", "scroll");
      assert.deepEqual(scrollableAxes(horizontal), { x: delta > 2, y: false });
      assert.deepEqual(scrollableAxes(vertical), { x: false, y: delta > 2 });
      assert.equal(isScrollableContainer(horizontal), delta > 2);
      assert.equal(isScrollableContainer(vertical), delta > 2);
    }
  });

  it("does not combine permission on one axis with overflow on the other", () => {
    assert.equal(isScrollableContainer(box(0, 40, "auto", "hidden")), false);
    assert.equal(isScrollableContainer(box(40, 0, "hidden", "scroll")), false);
    assert.deepEqual(scrollableAxes(box(40, 40, "auto", "hidden")), {
      x: true,
      y: false,
    });
  });
});

describe("AUDIT_RULES metadata registry", () => {
  it("uses descriptive kebab-case IDs (no opaque I1-I10/Q1-Q7 codes) with explicit categories and scopes", () => {
    const expectedIds: readonly AuditRuleId[] = [
      "no-nested-interactive",
      "semantic-controls-and-toggles",
      "native-close-request",
      "explore-without-commit",
      "state-survives-resize",
      "focus-survives-close",
      "pointer-drag-parity",
      "hash-target-visible",
      "target-size-minimum",
      "scrollable-region-focusable",
      "read-only-audit",
    ];

    assert.deepEqual(
      AUDIT_RULES.map((r) => r.id),
      expectedIds,
    );

    const validCategories = new Set([
      "normative-spec",
      "axiomatic-policy",
      "model-advisory",
    ]);
    const validScopes = new Set(["static", "behavioral"]);

    for (const rule of AUDIT_RULES) {
      assert.match(rule.id, /^[a-z]+(?:-[a-z]+)+$/);
      assert.ok(validCategories.has(rule.category));
      assert.ok(validScopes.has(rule.scope));
      assert.ok(rule.title.length > 0);
    }

    const behavioralIds = AUDIT_RULES.filter(
      (r) => r.scope === "behavioral",
    ).map((r) => r.id);
    assert.deepEqual(behavioralIds, [
      "native-close-request",
      "explore-without-commit",
      "state-survives-resize",
      "focus-survives-close",
    ]);
  });
});
