import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validateTier2IR } from "../packages/interaction/auditor.ts";

describe("validateTier2IR (static Tier 2 overlay & hint rules)", () => {
  it("accepts inline follow-focus and overlay linear+explicit scopes (Q3)", () => {
    const diagnostics = validateTier2IR({
      surfaces: [
        {
          id: "SourceRow",
          kind: "inline",
          scopes: [
            { id: "tabs", topology: "linear", commitPolicy: "follow-focus" },
          ],
        },
        {
          id: "Picker",
          kind: "ephemeral",
          scopes: [
            { id: "choices", topology: "linear", commitPolicy: "explicit" },
          ],
        },
        {
          id: "NotesModal",
          kind: "modal",
          scopes: [
            { id: "notes", topology: "sequential", commitPolicy: "explicit" },
          ],
        },
      ],
    });
    assert.equal(diagnostics.length, 0);
  });

  it("forbids commitPolicy follow-focus inside ephemeral and modal surfaces (I4)", () => {
    const diagnostics = validateTier2IR({
      surfaces: [
        {
          id: "Picker",
          kind: "ephemeral",
          scopes: [{ id: "choices", commitPolicy: "follow-focus" }],
        },
        {
          id: "NotesModal",
          kind: "modal",
          scopes: [{ id: "modal-list", commitPolicy: "follow-focus" }],
        },
      ],
    });
    assert.equal(diagnostics.length, 2);
    assert.equal(diagnostics[0]?.invariant, "I4");
    assert.equal(diagnostics[0]?.severity, "fail");
    assert.equal(diagnostics[1]?.invariant, "I4");
    assert.equal(diagnostics[1]?.severity, "fail");
  });

  it("forbids interactive NavigationScopes inside hint surfaces (I4)", () => {
    const diagnostics = validateTier2IR({
      surfaces: [
        {
          id: "Tooltip",
          kind: "hint",
          scopes: [{ id: "bad-scope", commitPolicy: "explicit" }],
        },
      ],
    });
    assert.equal(diagnostics.length, 1);
    assert.equal(diagnostics[0]?.invariant, "I4");
    assert.equal(diagnostics[0]?.severity, "fail");
  });

  it("handles null/empty IR gracefully", () => {
    assert.equal(validateTier2IR(null).length, 0);
    assert.equal(validateTier2IR(undefined).length, 0);
    assert.equal(validateTier2IR({}).length, 0);
  });
});
