import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { AUDIT_RULES } from "../packages/interaction/auditor.ts";
import type { AuditRuleId } from "../packages/interaction/auditor.ts";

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
