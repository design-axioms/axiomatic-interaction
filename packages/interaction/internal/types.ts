/**
 * Public contracts, rule registry, and snapshot types for `@design-axioms/interaction`.
 */

export type AuditStatus = "pass" | "warn" | "fail" | "not-probed";
export type AuditCategory =
  "normative-spec" | "axiomatic-policy" | "model-advisory";
export type AuditScope = "static" | "behavioral";

export type AuditRuleId =
  | "no-nested-interactive"
  | "semantic-controls-and-toggles"
  | "native-close-request"
  | "explore-without-commit"
  | "state-survives-resize"
  | "focus-survives-close"
  | "pointer-drag-parity"
  | "hash-target-visible"
  | "target-size-minimum"
  | "scrollable-region-focusable"
  | "read-only-audit";

export interface AuditRuleMeta {
  readonly id: AuditRuleId;
  readonly title: string;
  readonly category: AuditCategory;
  readonly scope: AuditScope;
}

export const AUDIT_RULES: readonly AuditRuleMeta[] = [
  {
    id: "no-nested-interactive",
    title: "No nested interactive controls",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "semantic-controls-and-toggles",
    title: "Semantic controls and stable toggles",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "native-close-request",
    title: "Native CloseRequest dismissal",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "explore-without-commit",
    title: "Focus exploration does not commit via script",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "state-survives-resize",
    title: "Controls and state survive viewport resize",
    category: "axiomatic-policy",
    scope: "behavioral",
  },
  {
    id: "focus-survives-close",
    title: "Modal containment and focus recovery",
    category: "normative-spec",
    scope: "behavioral",
  },
  {
    id: "pointer-drag-parity",
    title: "Pointer, drag, and hover parity (static)",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "hash-target-visible",
    title: "Hash destination reachability and visible arrival",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "target-size-minimum",
    title: "Non-overlapping targets and WCAG 2.5.8 spacing",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "scrollable-region-focusable",
    title: "Scrollable regions are keyboard reachable",
    category: "normative-spec",
    scope: "static",
  },
  {
    id: "read-only-audit",
    title: "Audit leaves inspected DOM untouched",
    category: "axiomatic-policy",
    scope: "static",
  },
] as const;

export interface BoxRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
  readonly cx: number;
  readonly cy: number;
}

export interface RecoveredStop {
  readonly el: HTMLElement;
  readonly id: string | null;
  readonly tag: string;
  readonly role: string;
  readonly accName: string;
  readonly tabindex: string | null;
  readonly sequentiallyFocusable: boolean;
  readonly disabled: boolean;
  readonly nativelyDisabled: boolean;
  readonly ariaDisabled: boolean;
  readonly pressed: string | null;
  readonly selected: string | null;
  readonly checked: string | null;
  readonly current: string | null;
  readonly nonSemantic: boolean;
  readonly nonSemanticReason: string | null;
  readonly rect: BoxRect;
}

export interface SerializedStop {
  readonly id: string | null;
  readonly tag: string;
  readonly role: string;
  readonly accName: string;
  readonly tabindex: string | null;
  readonly sequentiallyFocusable: boolean;
  readonly disabled: boolean;
  readonly nativelyDisabled: boolean;
  readonly ariaDisabled: boolean;
  readonly pressed: string | null;
  readonly selected: string | null;
  readonly checked: string | null;
  readonly current: string | null;
  readonly nonSemantic: boolean;
  readonly nonSemanticReason: string | null;
  readonly rect: BoxRect;
}

export interface RecoveredOverlay {
  readonly el: HTMLElement;
  readonly id: string | null;
  readonly tag: string;
  readonly open: boolean;
  readonly modal: boolean;
  readonly contained: boolean;
  readonly closeChannel:
    | "native-dialog"
    | "native-popover-auto"
    | "native-popover-hint"
    | "custom-non-native";
}

export interface SerializedOverlay {
  readonly id: string | null;
  readonly tag: string;
  readonly open: boolean;
  readonly modal: boolean;
  readonly contained: boolean;
  readonly closeChannel: RecoveredOverlay["closeChannel"];
}

export interface RecoveredRegion {
  readonly el: HTMLElement;
  readonly role: string;
  readonly name: string;
  readonly rect: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  };
}

export interface SerializedRegion {
  readonly role: string;
  readonly name: string;
  readonly rect: RecoveredRegion["rect"];
}

export interface RecoveredScrollRegion {
  readonly el: HTMLElement;
  readonly tabindex: number | null;
  readonly hasSequentialFocusableDescendant: boolean;
}

export interface AuditSurface {
  readonly stops: RecoveredStop[];
  readonly scrollRegions: RecoveredScrollRegion[];
  readonly overlays: RecoveredOverlay[];
  readonly regions: RecoveredRegion[];
  readonly pointerCursorSuspects: readonly HTMLElement[];
}

export interface SpacingIssue {
  readonly tier: "hard-fail" | "coarse-warn";
  readonly category: "normative-spec" | "model-advisory";
  readonly type: "overlap" | "wcag-258" | "small-target" | "crowded-pair";
  readonly el: HTMLElement;
  readonly label: string;
  readonly detail: string;
}

export interface SerializedSpacingIssue {
  readonly tier: SpacingIssue["tier"];
  readonly category: SpacingIssue["category"];
  readonly type: SpacingIssue["type"];
  readonly label: string;
  readonly detail: string;
}

export interface TargetSeparationResult {
  readonly totalStops: number;
  readonly hardFailures: SpacingIssue[];
  readonly coarseWarnings: SpacingIssue[];
  readonly issues: SpacingIssue[];
}

export interface HashDestinationAudit {
  readonly linksChecked: number;
  readonly malformedFragments: string[];
  readonly missingTargets: string[];
  readonly nonFocusableTargets: string[];
  /** Targets lacking any visible :target, :target:focus, :focus-visible, or :focus rule. */
  readonly missingArrivalStyle: string[];
  /**
   * Advisory: tabindex="-1" targets whose only visible indicator is :focus-visible
   * (without :target or :focus), which Chromium/Firefox may suppress on mouse hash jumps.
   */
  readonly focusVisibleOnlyAdvisories: string[];
  /** Advisory (WCAG 2.4.11): targets without scroll-margin-block-start under a fixed/sticky header. */
  readonly missingScrollMargin: string[];
  readonly unverifiedDueToCors?: boolean;
}

export interface SwitchScanStats {
  readonly hasGroups: boolean;
  readonly groupCount: number;
  readonly stopCount: number;
  readonly flatStepsWorst: number;
  readonly flatStepsAvg: string;
  readonly groupStepsWorst: number;
  readonly groupStepsAvg: string;
}

export interface AuditResultItem {
  readonly id: AuditRuleId;
  readonly title: string;
  readonly category: AuditCategory;
  readonly scope: AuditScope;
  status: AuditStatus;
  detail: string;
}

export interface ObservedRuntimeEvidence {
  readonly scrollRegions?: readonly {
    readonly index: number;
    readonly selector: string;
    readonly outcome:
      "reached" | "skipped" | "inconclusive" | "positive-tabindex";
  }[];
  readonly labelSwapInvokes?: readonly string[] | undefined;
  readonly closeRequestFailed?: boolean | undefined;
  readonly closeRequestVerified?: boolean | undefined;
  readonly committedOnExplore?: boolean | undefined;
  readonly exploreWithoutCommitVerified?: boolean | undefined;
  readonly stateSurvivalFailed?: string | undefined;
  readonly stateSurvivalVerified?: boolean | undefined;
  readonly focusDroppedToBody?: boolean | undefined;
  readonly focusReturnVerified?: boolean | undefined;
  readonly observerMutatedDom?: boolean | undefined;
}

export interface AuditFinding {
  readonly rule: AuditRuleId;
  readonly subrule: string;
  readonly severity: "error" | "warning";
  readonly category: AuditCategory;
  readonly scope: AuditScope;
  readonly selector: string;
  readonly label: string;
  readonly message: string;
  readonly evidence?: Record<string, unknown>;
  /**
   * Optional live DOM element reference attached as a non-enumerable property
   * inside same-document snapshots so overlays like `<axm-devtools>` highlight
   * the exact node without leaking DOM handles into JSON / IPC.
   */
  readonly el?: Element;
}

export interface SerializedAuditFinding {
  readonly rule: AuditRuleId;
  readonly subrule: string;
  readonly severity: "error" | "warning";
  readonly category: AuditCategory;
  readonly scope: AuditScope;
  readonly selector: string;
  readonly label: string;
  readonly message: string;
  readonly evidence?: Record<string, unknown>;
}

export interface AuditSnapshotResult {
  readonly surface: AuditSurface;
  readonly results: AuditResultItem[];
  readonly findings: AuditFinding[];
  readonly spacing: TargetSeparationResult;
  readonly hashAudit: HashDestinationAudit;
  readonly switchStats: SwitchScanStats;
}

export interface SerializedAuditSnapshot {
  readonly passed: boolean;
  readonly domUnchanged: boolean | null;
  readonly counts: {
    readonly stops: number;
    readonly nonSemanticStops: number;
    readonly overlays: number;
    readonly regions: number;
    readonly pass: number;
    readonly warn: number;
    readonly fail: number;
    readonly notProbed: number;
  };
  readonly results: AuditResultItem[];
  readonly findings: SerializedAuditFinding[];
  readonly hardFailures: SerializedSpacingIssue[];
  readonly coarseWarnings: SerializedSpacingIssue[];
  readonly hashAudit: HashDestinationAudit;
  readonly switchStats: SwitchScanStats;
  readonly stops: SerializedStop[];
  readonly overlays: SerializedOverlay[];
  readonly regions: SerializedRegion[];
}
