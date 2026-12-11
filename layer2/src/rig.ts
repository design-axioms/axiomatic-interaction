import {
  auditSnapshot,
  computeSwitchScanStats,
  getAccessibleName,
} from "../../packages/interaction/auditor.ts";

const VALID_PROFILES = [
  "macOS VoiceOver",
  "iOS/iPadOS",
  "Android",
  "Xbox Edge",
  "Windows NVDA",
  "Apple Vision Pro",
] as const;

type ProfileId = (typeof VALID_PROFILES)[number];

type Verdict = "Unrun" | "Pass" | "Fail" | "Blocked" | "N/A";

const STATION_IDS = [
  "T-HERO-SMOKE",
  "T-AT-STATUS",
  "T-CLOSE-REQ",
  "T-SPATIAL-NAV",
  "T-IME-COMPOSE",
  "T-SWITCH-SCAN",
  "T-HASH-FOCUS",
] as const;

type StationId = (typeof STATION_IDS)[number];

interface StationRecord {
  verdict: Verdict;
  notes: string;
  updatedAt: string | null;
}

interface RunProvenance {
  osVersion: string;
  browserName: string;
  browserVersion: string;
  atName: string;
  atVersion: string;
  buildSha: string;
}

interface PlatformSession {
  deviceMeta: string;
  provenance: RunProvenance;
  stations: Record<StationId, StationRecord>;
  lastUpdatedAt: string | null;
}

interface PersistedState {
  version: 2;
  activeProfile: ProfileId;
  byPlatform: Record<ProfileId, PlatformSession>;
}

interface NativeCloseWatcher {
  addEventListener(
    type: "close",
    listener: () => void,
    options?: { readonly once?: boolean },
  ): void;
  destroy(): void;
}

type CloseWatcherConstructor = new () => NativeCloseWatcher;

const STORAGE_KEY = "axm-layer2-rig-v2";
const VERDICTS: readonly Verdict[] = [
  "Unrun",
  "Pass",
  "Fail",
  "Blocked",
  "N/A",
];

function byId<T extends HTMLElement>(id: string): T {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error(`Missing required Layer 2 rig element: #${id}`);
  }
  return el as T;
}

function detectProfile(): ProfileId {
  const ua = navigator.userAgent;
  if (/Xbox/i.test(ua)) return "Xbox Edge";
  if (/Android/i.test(ua)) return "Android";
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)
  ) {
    return "iOS/iPadOS";
  }
  if (/Windows/i.test(ua)) return "Windows NVDA";
  return "macOS VoiceOver";
}

function defaultProvenance(): RunProvenance {
  return {
    osVersion: "",
    browserName: "",
    browserVersion: "",
    atName: "",
    atVersion: "",
    buildSha: "",
  };
}

function defaultStations(): Record<StationId, StationRecord> {
  return {
    "T-HERO-SMOKE": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-AT-STATUS": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-CLOSE-REQ": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-SPATIAL-NAV": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-IME-COMPOSE": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-SWITCH-SCAN": { verdict: "Unrun", notes: "", updatedAt: null },
    "T-HASH-FOCUS": { verdict: "Unrun", notes: "", updatedAt: null },
  };
}

function defaultPlatformSession(): PlatformSession {
  return {
    deviceMeta: "",
    provenance: defaultProvenance(),
    stations: defaultStations(),
    lastUpdatedAt: null,
  };
}

function defaultByPlatform(): Record<ProfileId, PlatformSession> {
  return {
    "macOS VoiceOver": defaultPlatformSession(),
    "iOS/iPadOS": defaultPlatformSession(),
    Android: defaultPlatformSession(),
    "Xbox Edge": defaultPlatformSession(),
    "Windows NVDA": defaultPlatformSession(),
    "Apple Vision Pro": defaultPlatformSession(),
  };
}

function parseSession(
  raw: Partial<PlatformSession> | undefined,
): PlatformSession {
  const session = defaultPlatformSession();
  if (!raw) return session;
  session.deviceMeta = typeof raw.deviceMeta === "string" ? raw.deviceMeta : "";
  session.lastUpdatedAt =
    typeof raw.lastUpdatedAt === "string" ? raw.lastUpdatedAt : null;
  if (raw.provenance && typeof raw.provenance === "object") {
    const p = raw.provenance as Partial<RunProvenance>;
    session.provenance = {
      osVersion: typeof p.osVersion === "string" ? p.osVersion : "",
      browserName: typeof p.browserName === "string" ? p.browserName : "",
      browserVersion:
        typeof p.browserVersion === "string" ? p.browserVersion : "",
      atName: typeof p.atName === "string" ? p.atName : "",
      atVersion: typeof p.atVersion === "string" ? p.atVersion : "",
      buildSha: typeof p.buildSha === "string" ? p.buildSha : "",
    };
  }
  if (raw.stations) {
    for (const id of STATION_IDS) {
      const entry = raw.stations[id];
      if (entry && VERDICTS.includes(entry.verdict)) {
        session.stations[id] = {
          verdict: entry.verdict,
          notes: typeof entry.notes === "string" ? entry.notes : "",
          updatedAt:
            typeof entry.updatedAt === "string" ? entry.updatedAt : null,
        };
      }
    }
  }
  return session;
}

function loadState(): PersistedState {
  const fallback: PersistedState = {
    version: 2,
    activeProfile: detectProfile(),
    byPlatform: defaultByPlatform(),
  };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const byPlatform = defaultByPlatform();
    if (parsed.byPlatform) {
      for (const p of VALID_PROFILES) {
        byPlatform[p] = parseSession(parsed.byPlatform[p]);
      }
    }
    const activeProfile =
      parsed.activeProfile && VALID_PROFILES.includes(parsed.activeProfile)
        ? parsed.activeProfile
        : fallback.activeProfile;
    return {
      version: 2,
      activeProfile,
      byPlatform,
    };
  } catch {
    return fallback;
  }
}

function saveState(state: PersistedState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

function describeElement(el: Element | null): string {
  if (!el) return "(none)";
  const tag = el.tagName.toLowerCase();
  const id = el.id ? `#${el.id}` : "";
  const role = el.getAttribute("role");
  const name = getAccessibleName(el);
  const rolePart = role ? ` [role=${role}]` : "";
  const namePart = name ? ` "${name}"` : "";
  return `<${tag}${id}>${rolePart}${namePart}`;
}

/**
 * Safely populates an element with alternating label text and <strong> values using textContent
 * (never innerHTML) so element descriptions like `<button#id>` render literally.
 */
function setReadoutParts(
  host: HTMLElement,
  parts: readonly (string | { readonly strong: string })[],
): void {
  const nodes: Node[] = parts.map((part) => {
    if (typeof part === "string") {
      return document.createTextNode(part);
    }
    const strong = document.createElement("strong");
    strong.textContent = part.strong;
    return strong;
  });
  host.replaceChildren(...nodes);
}

function isFocusableElement(el: HTMLElement | null): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  if (el.hidden || el.closest("[hidden], [inert]")) return false;
  if ("disabled" in el && (el as HTMLButtonElement).disabled) return false;
  return el.getClientRects().length > 0;
}

/**
 * Operation-specific focus recovery used ONLY after an overlay closes when
 * the trigger may have been hidden/removed while open. Yields if native close
 * or light-dismiss already placed focus on another connected control.
 */
function recoverFocusAfterClose(
  invoker: HTMLElement,
  fallback: HTMLElement,
  overlay: HTMLElement,
  _options: { readonly yieldIfRedirected?: boolean } = {},
): HTMLElement | null {
  const active = document.activeElement;
  // Never steal focus away if native close, light-dismiss, or subsequent user
  // navigation already placed focus on a real connected control outside the overlay.
  // Ignore non-interactive landmark wrappers (.station-card / #stations-root) where
  // macOS WebKit mouse-clicks on buttons can land before showModal().
  if (
    active instanceof HTMLElement &&
    active !== document.body &&
    active !== document.documentElement &&
    active.isConnected &&
    !overlay.contains(active) &&
    !active.matches(".station-card, #stations-root")
  ) {
    return active === invoker ? invoker : null;
  }
  if (isFocusableElement(invoker)) {
    invoker.focus({ preventScroll: true });
    return invoker;
  }
  if (isFocusableElement(fallback)) {
    fallback.focus({ preventScroll: true });
    return fallback;
  }
  return null;
}

function moveSiblingNode(
  parent: HTMLElement,
  node: Element,
  before: Node | null,
): void {
  const maybeParent = parent as HTMLElement & {
    moveBefore?: (moved: Node, child: Node | null) => void;
  };
  if (typeof maybeParent.moveBefore === "function") {
    try {
      maybeParent.moveBefore(node, before);
      return;
    } catch {
      // Fall back to insertBefore
    }
  }
  parent.insertBefore(node, before);
}

/**
 * Distilled web-native list reorder pattern:
 * - Moves the neighbour around the active item so the focused button never detaches.
 * - Uses `aria-disabled="true"` (not native `disabled`) at list boundaries so focus stays put
 *   and re-activating at a boundary announces "already first" / "already last".
 */
function wireReorderList(
  listEl: HTMLElement,
  options: {
    readonly statusEl?: HTMLElement;
    readonly onAnnounce?: (
      ids: readonly string[],
      announcement: string,
    ) => void;
  } = {},
): { dispose(): void } {
  const getItems = (): HTMLElement[] => [
    ...listEl.querySelectorAll<HTMLElement>(":scope > [data-reorder-item]"),
  ];

  const syncBoundaries = (): void => {
    const items = getItems();
    items.forEach((item, index) => {
      const up = item.querySelector<HTMLButtonElement>("[data-reorder-up]");
      const down = item.querySelector<HTMLButtonElement>("[data-reorder-down]");
      up?.setAttribute("aria-disabled", String(index === 0));
      down?.setAttribute("aria-disabled", String(index === items.length - 1));
    });
  };

  const announce = (message: string): void => {
    if (options.statusEl) {
      options.statusEl.textContent = message;
    }
    const ids = getItems().map((el) => el.dataset.reorderId ?? "");
    options.onAnnounce?.(ids, message);
  };

  const onClick = (event: MouseEvent): void => {
    const target = event.target instanceof Element ? event.target : null;
    const btn = target?.closest<HTMLButtonElement>(
      "[data-reorder-up], [data-reorder-down]",
    );
    const item = btn?.closest<HTMLElement>("[data-reorder-item]");
    if (!btn || !item || item.parentElement !== listEl) return;

    const label =
      item.dataset.reorderLabel ??
      item.querySelector(".reorder-title")?.textContent?.trim() ??
      "Item";

    if (btn.hasAttribute("data-reorder-up")) {
      const prev = item.previousElementSibling;
      if (!prev) {
        announce(`${label} is already first.`);
        return;
      }
      // Move the previous neighbour AFTER the focused item so focus stays intact
      moveSiblingNode(listEl, prev, item.nextElementSibling);
    } else {
      const next = item.nextElementSibling;
      if (!next) {
        announce(`${label} is already last.`);
        return;
      }
      // Move the next neighbour BEFORE the focused item so focus stays intact
      moveSiblingNode(listEl, next, item);
    }

    syncBoundaries();
    const items = getItems();
    const pos = items.indexOf(item) + 1;
    announce(`Moved "${label}" to position ${pos} of ${items.length}.`);
  };

  // Optional pointer drag on explicit [data-reorder-handle]
  let dragItem: HTMLElement | null = null;
  let dragPointerId: number | null = null;

  const onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0) return;
    const target = event.target instanceof Element ? event.target : null;
    const handle = target?.closest<HTMLElement>("[data-reorder-handle]");
    const item = handle?.closest<HTMLElement>("[data-reorder-item]");
    if (!handle || !item || item.parentElement !== listEl) return;
    dragItem = item;
    dragPointerId = event.pointerId;
    try {
      handle.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic PointerEvents without active pointer capture
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!dragItem || event.pointerId !== dragPointerId) return;
    const listRect = listEl.getBoundingClientRect();
    if (
      event.clientX < listRect.left - 48 ||
      event.clientX > listRect.right + 48
    ) {
      return;
    }
    const items = getItems();
    const currentIndex = items.indexOf(dragItem);
    for (let i = 0; i < items.length; i++) {
      const candidate = items[i]!;
      if (candidate === dragItem) continue;
      const r = candidate.getBoundingClientRect();
      const midY = r.top + r.height / 2;
      if (i < currentIndex && event.clientY < midY) {
        moveSiblingNode(listEl, dragItem, candidate);
        syncBoundaries();
        break;
      }
      if (i > currentIndex && event.clientY > midY) {
        moveSiblingNode(listEl, dragItem, candidate.nextElementSibling);
        syncBoundaries();
        break;
      }
    }
  };

  const finishDrag = (event: PointerEvent): void => {
    if (!dragItem || event.pointerId !== dragPointerId) return;
    const items = getItems();
    const pos = items.indexOf(dragItem) + 1;
    const label = dragItem.dataset.reorderLabel ?? "Item";
    dragItem = null;
    dragPointerId = null;
    syncBoundaries();
    announce(`Moved "${label}" to position ${pos} of ${items.length}.`);
  };

  syncBoundaries();
  listEl.addEventListener("click", onClick);
  listEl.addEventListener("pointerdown", onPointerDown);
  listEl.addEventListener("pointermove", onPointerMove);
  listEl.addEventListener("pointerup", finishDrag);
  listEl.addEventListener("pointercancel", finishDrag);

  return {
    dispose() {
      listEl.removeEventListener("click", onClick);
      listEl.removeEventListener("pointerdown", onPointerDown);
      listEl.removeEventListener("pointermove", onPointerMove);
      listEl.removeEventListener("pointerup", finishDrag);
      listEl.removeEventListener("pointercancel", finishDrag);
    },
  };
}

function isLocalWriteBackOrigin(loc: Location = window.location): boolean {
  if (loc.protocol !== "http:") return false;
  if (/\/rig(?:\/|$)/.test(loc.pathname)) return false;
  const host = loc.hostname.toLowerCase();
  if (
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local")
  ) {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  const m172 = /^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/.exec(host);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function initRig(): void {
  const state = loadState();
  const stationsRoot = byId<HTMLElement>("stations-root");
  const profileSelect = byId<HTMLSelectElement>("profile-select");
  const deviceMetaInput = byId<HTMLInputElement>("device-meta");
  const provOsVersion = byId<HTMLInputElement>("prov-os-version");
  const provBrowserName = byId<HTMLInputElement>("prov-browser-name");
  const provBrowserVersion = byId<HTMLInputElement>("prov-browser-version");
  const provAtName = byId<HTMLInputElement>("prov-at-name");
  const provAtVersion = byId<HTMLInputElement>("prov-at-version");
  const provBuildSha = byId<HTMLInputElement>("prov-build-sha");
  const envDetectedEl = byId<HTMLElement>("env-detected");
  const envCapabilitiesEl = byId<HTMLElement>("env-capabilities");
  const saveReportStatusEl = byId<HTMLElement>("save-report-status");
  const globalStatusEl = byId<HTMLElement>("rig-global-status");
  const evidenceTextarea = byId<HTMLTextAreaElement>("evidence-markdown");
  const liveActiveEl = byId<HTMLElement>("live-active-el");
  const telemetryLog = byId<HTMLOListElement>("telemetry-log");
  const selfAuditBadge = byId<HTMLElement>("self-audit-badge");
  const selfAuditDetail = byId<HTMLElement>("self-audit-detail");

  const getActiveSession = (): PlatformSession =>
    state.byPlatform[state.activeProfile];

  const CloseWatcherCtor = (
    globalThis as unknown as { CloseWatcher?: CloseWatcherConstructor }
  ).CloseWatcher;
  const hasCloseWatcher = typeof CloseWatcherCtor === "function";
  const hasMoveBefore =
    "moveBefore" in Element.prototype &&
    typeof (Element.prototype as unknown as { moveBefore?: unknown })
      .moveBefore === "function";
  const hasPopover = "popover" in HTMLElement.prototype;
  const forcedColors = window.matchMedia("(forced-colors: active)").matches;
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;

  const detected = detectProfile();
  envDetectedEl.textContent = `Auto-detected: ${detected} · Touch points: ${navigator.maxTouchPoints}`;
  envCapabilitiesEl.textContent = `APIs: CloseWatcher=${hasCloseWatcher ? "yes" : "no"} · Popover=${hasPopover ? "yes" : "no"} · moveBefore=${hasMoveBefore ? "yes" : "no"} · ForcedColors=${forcedColors ? "active" : "none"}`;

  function syncSessionInputs(): void {
    const session = getActiveSession();
    deviceMetaInput.value = session.deviceMeta;
    provOsVersion.value = session.provenance.osVersion;
    provBrowserName.value = session.provenance.browserName;
    provBrowserVersion.value = session.provenance.browserVersion;
    provAtName.value = session.provenance.atName;
    provAtVersion.value = session.provenance.atVersion;
    provBuildSha.value = session.provenance.buildSha;
  }

  profileSelect.value = state.activeProfile;
  syncSessionInputs();

  const runtimeSummary = {
    lastCloseChannel: "none",
    lastReturnTarget: "none",
    imeCompStart: 0,
    imeCompUpdate: 0,
    imeCompEnd: 0,
    imeBlocked: 0,
    imeFired: 0,
    switchStatsSummary: "not measured",
    hashObservation: "none",
    auditSummary: "pending",
  };

  function logEvent(
    kind: "focus" | "close" | "ime" | "info",
    message: string,
  ): void {
    const item = document.createElement("li");
    item.dataset.kind = kind;
    const now = new Date();
    const stamp = now.toTimeString().slice(0, 8);
    item.textContent = `[${stamp}] [${kind.toUpperCase()}] ${message}`;
    telemetryLog.prepend(item);
    while (telemetryLog.children.length > 60) {
      telemetryLog.lastElementChild?.remove();
    }
  }

  function announceGlobal(msg: string): void {
    globalStatusEl.textContent = msg;
  }

  function runSelfAudit(): void {
    const snap = auditSnapshot(stationsRoot);
    const nesting = snap.results.find((r) => r.id === "no-nested-interactive");
    const hashRule = snap.results.find((r) => r.id === "hash-target-visible");
    const targetRule = snap.results.find((r) => r.id === "target-size-minimum");
    const hardFails = snap.spacing.hardFailures.length;
    const coarseWarns = snap.spacing.coarseWarnings.length;
    const anyFail = snap.results.some((r) => r.status === "fail");

    selfAuditBadge.className = `badge ${anyFail ? "badge-fail" : "badge-pass"}`;
    selfAuditBadge.textContent = anyFail
      ? `Layer 1a: FAIL (${hardFails} hard target-size)`
      : `Layer 1a: nesting ${nesting?.status.toUpperCase() ?? "?"} · targets ${targetRule?.status.toUpperCase() ?? "?"} (0 hard)`;

    const statusList = snap.results
      .map((r) => `${r.id}:${r.status}`)
      .join(", ");
    selfAuditDetail.textContent = `${snap.surface.stops.length} stops · ${snap.surface.regions.length} regions · target-size hard=${hardFails}, coarse=${coarseWarns} · hash-target-visible=${hashRule?.status ?? "?"}`;
    runtimeSummary.auditSummary = `${statusList} (target-size hard=${hardFails}, coarse=${coarseWarns})`;
    refreshMarkdownReport();
  }

  function buildStructuredReport(): Record<string, unknown> {
    const session = getActiveSession();
    return {
      schemaVersion: 3,
      profile: state.activeProfile,
      generatedAt: new Date().toISOString(),
      lastUpdatedAt: session.lastUpdatedAt,
      deviceMeta: session.deviceMeta,
      provenance: { ...session.provenance },
      userAgent: navigator.userAgent,
      capabilities: {
        closeWatcher: hasCloseWatcher,
        popover: hasPopover,
        moveBefore: hasMoveBefore,
        maxTouchPoints: navigator.maxTouchPoints,
        colorScheme: prefersDark ? "dark" : "light",
        forcedColors,
      },
      runtimeSummary: { ...runtimeSummary },
      stations: session.stations,
    };
  }

  function generateMarkdownReport(): string {
    const session = getActiveSession();
    const nowIso = new Date().toISOString();
    const dateStamp = (session.lastUpdatedAt ?? nowIso).slice(0, 10);
    const meta =
      session.deviceMeta.trim() || "(fill in hardware / session notes)";
    const p = session.provenance;
    const provenanceSummary = [
      `OS=\`${p.osVersion.trim() || "unset"}\``,
      `Browser=\`${p.browserName.trim() || "unset"} ${p.browserVersion.trim() || ""}`.trim() +
        "`",
      `AT=\`${p.atName.trim() || "unset"} ${p.atVersion.trim() || ""}`.trim() +
        "`",
      `BuildSHA=\`${p.buildSha.trim() || "unset"}\``,
    ].join(" · ");

    const rows = STATION_IDS.map((id) => {
      const rec = session.stations[id];
      const safeNotes =
        rec.notes
          .trim()
          .replace(/\r?\n+/g, " ")
          .replace(/\|/g, "\\|") || "—";
      const observedUtc = rec.updatedAt ?? "—";
      return `| \`${id}\` | **${rec.verdict}** | ${observedUtc} | ${safeNotes} |`;
    }).join("\n");

    return [
      `### ${state.activeProfile} — ${dateStamp}`,
      "",
      `- **Hardware / Session Notes:** ${meta}`,
      `- **Structured Provenance:** ${provenanceSummary}`,
      `- **Session Last Updated (UTC):** \`${session.lastUpdatedAt ?? "unmodified"}\``,
      `- **Export Generated (UTC):** \`${nowIso}\``,
      `- **User-Agent:** \`${navigator.userAgent}\``,
      `- **Detected Capabilities:** \`CloseWatcher=${hasCloseWatcher}\`, \`popover=${hasPopover}\`, \`moveBefore=${hasMoveBefore}\`, \`maxTouchPoints=${navigator.maxTouchPoints}\`, \`colorScheme=${prefersDark ? "dark" : "light"}\`, \`forcedColors=${forcedColors}\``,
      `- **Layer 1a Self-Audit:** \`${runtimeSummary.auditSummary}\``,
      `- **Telemetry Snapshot:** CloseRequest=\`${runtimeSummary.lastCloseChannel}\` -> \`${runtimeSummary.lastReturnTarget}\` | IME comp=\`${runtimeSummary.imeCompStart}/${runtimeSummary.imeCompUpdate}/${runtimeSummary.imeCompEnd}\` blocked=\`${runtimeSummary.imeBlocked}\` fired=\`${runtimeSummary.imeFired}\` | Switch=\`${runtimeSummary.switchStatsSummary}\` | Hash=\`${runtimeSummary.hashObservation}\``,
      "",
      "| Station | Verdict | Observed (UTC) | Physical-Device Notes |",
      "| :--- | :--- | :--- | :--- |",
      rows,
    ].join("\n");
  }

  function refreshMarkdownReport(): void {
    evidenceTextarea.value = generateMarkdownReport();
  }

  // --- Global Focus Telemetry ---
  document.addEventListener("focusin", (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (!target) return;
    const focusVisible = target.matches(":focus-visible");
    const desc = `${describeElement(target)} (:focus-visible=${focusVisible})`;
    liveActiveEl.textContent = desc;
    logEvent("focus", desc);
    if (target.id === "l2-dest-good" || target.id === "l2-dest-visible-only") {
      updateHashReadout(target as HTMLElement);
    }
  });

  byId<HTMLButtonElement>("clear-log-btn").addEventListener("click", () => {
    telemetryLog.replaceChildren();
    logEvent("info", "Telemetry log cleared.");
  });

  byId<HTMLButtonElement>("refresh-audit-btn").addEventListener("click", () => {
    runSelfAudit();
    logEvent("info", `Re-ran Layer 1a audit: ${runtimeSummary.auditSummary}`);
  });

  // --- Profile, Provenance & Report Controls ---
  profileSelect.addEventListener("change", () => {
    state.activeProfile = profileSelect.value as ProfileId;
    saveState(state);
    syncSessionInputs();
    renderRecorders();
    refreshMarkdownReport();
    announceGlobal(`Switched to ${state.activeProfile} ledger.`);
    logEvent("info", `Switched active profile ledger: ${state.activeProfile}`);
  });

  deviceMetaInput.addEventListener("input", () => {
    const session = getActiveSession();
    session.deviceMeta = deviceMetaInput.value;
    session.lastUpdatedAt = new Date().toISOString();
    saveState(state);
    refreshMarkdownReport();
  });

  const wireProvenanceInput = (
    input: HTMLInputElement,
    key: keyof RunProvenance,
  ): void => {
    input.addEventListener("input", () => {
      const session = getActiveSession();
      session.provenance[key] = input.value;
      session.lastUpdatedAt = new Date().toISOString();
      saveState(state);
      refreshMarkdownReport();
    });
  };
  wireProvenanceInput(provOsVersion, "osVersion");
  wireProvenanceInput(provBrowserName, "browserName");
  wireProvenanceInput(provBrowserVersion, "browserVersion");
  wireProvenanceInput(provAtName, "atName");
  wireProvenanceInput(provAtVersion, "atVersion");
  wireProvenanceInput(provBuildSha, "buildSha");

  async function copyMarkdownReport(): Promise<void> {
    refreshMarkdownReport();
    const text = evidenceTextarea.value;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        announceGlobal("Markdown evidence report copied to clipboard.");
        logEvent("info", "Copied Markdown evidence report via Clipboard API.");
        return;
      } catch {
        // Fall through to textarea selection fallback
      }
    }
    evidenceTextarea.focus();
    evidenceTextarea.select();
    let copied = false;
    try {
      copied = document.execCommand("copy");
    } catch {
      copied = false;
    }
    if (copied) {
      announceGlobal(
        "Markdown evidence report copied via textarea selection fallback.",
      );
      logEvent("info", "Copied Markdown evidence report via fallback.");
    } else {
      announceGlobal(
        "Clipboard unavailable on HTTP origin — report selected in textarea for manual copy.",
      );
      logEvent(
        "info",
        "Clipboard unavailable on HTTP origin; selected #evidence-markdown for manual copy.",
      );
    }
  }

  async function saveReportToHost(): Promise<void> {
    refreshMarkdownReport();
    const markdown = evidenceTextarea.value;
    const payload = {
      platform: state.activeProfile,
      markdown,
      report: buildStructuredReport(),
    };
    saveReportStatusEl.textContent = "Saving report to host Mac...";
    try {
      const response = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as {
        readonly ok?: boolean;
        readonly markdownPath?: string;
        readonly error?: string;
      };
      if (!response.ok || !data.ok) {
        const errMsg = data.error ?? `HTTP ${response.status}`;
        saveReportStatusEl.textContent = `Host save failed: ${errMsg}. Use Copy Markdown instead.`;
        announceGlobal(`Host report save failed: ${errMsg}.`);
        logEvent("info", `POST /api/report failed: ${errMsg}`);
        return;
      }
      const savedPath = data.markdownPath ?? "layer2/reports/";
      saveReportStatusEl.textContent = `Saved to host Mac: ${savedPath}`;
      announceGlobal(`Report saved to host Mac at ${savedPath}.`);
      logEvent("info", `Saved report to host Mac -> ${savedPath}`);
    } catch {
      saveReportStatusEl.textContent =
        "Host write-back unavailable on this origin (requires pnpm layer2:serve). Use Copy Markdown instead.";
      announceGlobal(
        "Host write-back unavailable on this origin; use Copy Markdown instead.",
      );
      logEvent("info", "POST /api/report unavailable on current origin.");
    }
  }

  const saveReportBtn = byId<HTMLButtonElement>("save-report-btn");
  const saveReportBtnBottom = byId<HTMLButtonElement>("save-report-btn-bottom");
  const hostWriteBackAvailable = isLocalWriteBackOrigin();
  if (!hostWriteBackAvailable) {
    for (const btn of [saveReportBtn, saveReportBtnBottom]) {
      btn.disabled = true;
      btn.textContent = "Save Report (local pnpm layer2:serve only)";
      btn.title =
        "Host write-back requires running local pnpm layer2:serve. Use Copy Markdown on hosted or static previews.";
    }
    saveReportStatusEl.textContent =
      "Static / hosted preview: Copy Markdown is live. Host write-back requires local pnpm layer2:serve.";
  }

  byId<HTMLButtonElement>("copy-report-btn").addEventListener("click", () => {
    void copyMarkdownReport();
  });
  byId<HTMLButtonElement>("copy-report-btn-bottom").addEventListener(
    "click",
    () => {
      void copyMarkdownReport();
    },
  );
  saveReportBtn.addEventListener("click", () => {
    if (!hostWriteBackAvailable) return;
    void saveReportToHost();
  });
  saveReportBtnBottom.addEventListener("click", () => {
    if (!hostWriteBackAvailable) return;
    void saveReportToHost();
  });

  // --- Per-Station Recorders (keyed per active platform profile) ---
  function syncStationBadge(stationId: StationId): void {
    const verdict = getActiveSession().stations[stationId].verdict;
    const badge = document.querySelector<HTMLElement>(
      `[data-verdict-badge="${stationId}"]`,
    );
    if (badge) {
      badge.textContent = verdict;
      const slug = verdict === "N/A" ? "NA" : verdict;
      badge.className = `verdict-pill verdict-${slug}`;
    }
  }

  function renderRecorders(): void {
    const session = getActiveSession();
    for (const stationId of STATION_IDS) {
      const host = document.querySelector<HTMLElement>(
        `[data-recorder="${stationId}"]`,
      );
      if (!host) continue;
      host.replaceChildren();

      const bar = document.createElement("div");
      bar.className = "recorder-bar";

      const barLabel = document.createElement("span");
      barLabel.className = "recorder-label";
      barLabel.textContent = `${stationId} Verdict (${state.activeProfile}):`;
      bar.append(barLabel);

      const rec = session.stations[stationId];
      for (const v of VERDICTS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn btn-secondary";
        btn.textContent = v;
        btn.setAttribute("aria-pressed", String(rec.verdict === v));
        btn.setAttribute("aria-label", `Set ${stationId} verdict to ${v}`);
        btn.addEventListener("click", () => {
          const activeSession = getActiveSession();
          const nowIso = new Date().toISOString();
          activeSession.stations[stationId].verdict = v;
          activeSession.stations[stationId].updatedAt = nowIso;
          activeSession.lastUpdatedAt = nowIso;
          saveState(state);
          for (const sibling of bar.querySelectorAll<HTMLButtonElement>(
            "button",
          )) {
            sibling.setAttribute(
              "aria-pressed",
              String(sibling.textContent === v),
            );
          }
          syncStationBadge(stationId);
          refreshMarkdownReport();
          announceGlobal(
            `${stationId} marked ${v} for ${state.activeProfile}.`,
          );
          logEvent(
            "info",
            `${state.activeProfile} ${stationId} verdict -> ${v}`,
          );
        });
        bar.append(btn);
      }

      const notesField = document.createElement("div");
      notesField.className = "field";
      const notesId = `notes-${stationId}`;
      const label = document.createElement("label");
      label.htmlFor = notesId;
      label.textContent = `${stationId} Physical-Device Notes (${state.activeProfile})`;
      const textarea = document.createElement("textarea");
      textarea.id = notesId;
      textarea.rows = 2;
      textarea.placeholder = `Record speech output, gesture behavior, or anomalies for ${stationId}...`;
      textarea.value = rec.notes;
      textarea.addEventListener("input", () => {
        const activeSession = getActiveSession();
        const nowIso = new Date().toISOString();
        activeSession.stations[stationId].notes = textarea.value;
        activeSession.stations[stationId].updatedAt = nowIso;
        activeSession.lastUpdatedAt = nowIso;
        saveState(state);
        refreshMarkdownReport();
      });

      notesField.append(label, textarea);
      host.append(bar, notesField);
      syncStationBadge(stationId);
    }
  }

  renderRecorders();

  byId<HTMLButtonElement>("reset-results-btn").addEventListener("click", () => {
    state.byPlatform[state.activeProfile] = defaultPlatformSession();
    saveState(state);
    syncSessionInputs();
    renderRecorders();
    refreshMarkdownReport();
    announceGlobal(
      `Reset all station verdicts and notes for ${state.activeProfile}.`,
    );
    logEvent("info", `Reset ledger for ${state.activeProfile}.`);
  });

  // =========================================================================
  // STATION 0: T-HERO-SMOKE (Investigation card replica)
  // =========================================================================
  const heroCardReplica = byId<HTMLElement>("hero-card-replica");
  const heroFollowBtn = byId<HTMLButtonElement>("hero-follow-btn");
  const heroWidthSlider = byId<HTMLInputElement>("hero-width-slider");
  const heroWidthValue = byId<HTMLElement>("hero-width-value");
  const heroWidthDec = byId<HTMLButtonElement>("hero-width-dec");
  const heroWidthInc = byId<HTMLButtonElement>("hero-width-inc");
  const heroOpenNotesBtn = byId<HTMLButtonElement>("hero-open-notes");
  const heroNotesDialog = byId<HTMLDialogElement>("hero-notes-dialog");
  const heroNotesTextarea = byId<HTMLTextAreaElement>("hero-notes-textarea");
  const heroNotesCloseBtn = byId<HTMLButtonElement>("hero-notes-close");
  const heroStatusChannel = byId<HTMLElement>("hero-status-channel");

  let heroWidthPx = 520;
  let heroCloseReason = "native-close";

  heroFollowBtn.addEventListener("click", () => {
    const nextPressed = heroFollowBtn.getAttribute("aria-pressed") !== "true";
    heroFollowBtn.setAttribute("aria-pressed", String(nextPressed));
    heroStatusChannel.textContent = nextPressed
      ? "Following Investigation #402."
      : "Unfollowed Investigation #402.";
    logEvent("info", `T-HERO-SMOKE Follow -> aria-pressed=${nextPressed}`);
  });

  const applyHeroWidth = (next: number, source: string): void => {
    heroWidthPx = Math.max(280, Math.min(640, Math.round(next)));
    heroWidthSlider.value = String(heroWidthPx);
    heroCardReplica.style.maxWidth = `${heroWidthPx}px`;
    heroWidthValue.textContent = `${heroWidthPx} px`;
    heroStatusChannel.textContent = `Card width set to ${heroWidthPx} pixels (${source}).`;
    logEvent("info", `T-HERO-SMOKE Width (${source}) -> ${heroWidthPx}px`);
  };

  heroWidthSlider.addEventListener("input", () => {
    applyHeroWidth(Number(heroWidthSlider.value), "range");
  });
  heroWidthDec.addEventListener("click", () => {
    applyHeroWidth(heroWidthPx - 20, "button");
  });
  heroWidthInc.addEventListener("click", () => {
    applyHeroWidth(heroWidthPx + 20, "button");
  });

  heroOpenNotesBtn.addEventListener("click", () => {
    heroCloseReason = "native-close";
    heroNotesDialog.showModal();
    logEvent(
      "close",
      "T-HERO-SMOKE opened Notes <dialog> with autofocused <textarea>",
    );
  });

  heroNotesCloseBtn.addEventListener("click", () => {
    heroCloseReason = "button";
    heroNotesDialog.close("button");
  });

  heroNotesDialog.addEventListener("cancel", () => {
    heroCloseReason = "native-cancel";
  });

  heroNotesDialog.addEventListener("close", () => {
    const landed = recoverFocusAfterClose(
      heroOpenNotesBtn,
      heroFollowBtn,
      heroNotesDialog,
    );
    const noteLen = heroNotesTextarea.value.trim().length;
    heroStatusChannel.textContent = `Closed Notes (${heroCloseReason}); ${noteLen} chars kept. Focus on ${describeElement(landed ?? document.activeElement)}.`;
    logEvent(
      "close",
      `T-HERO-SMOKE Notes closed via ${heroCloseReason} -> ${describeElement(landed ?? document.activeElement)}`,
    );
    heroCloseReason = "native-close";
  });

  // =========================================================================
  // STATION 1: T-AT-STATUS (Roving tabs + native Reorder + native Range)
  // =========================================================================
  const voTablist = byId<HTMLElement>("vo-tablist");
  const voTabs = [
    ...voTablist.querySelectorAll<HTMLButtonElement>("[role='tab']"),
  ];
  const voTabpanel = byId<HTMLElement>("vo-tabpanel");
  const voStatus = byId<HTMLElement>("vo-status-channel");
  const voAdjustValue = byId<HTMLElement>("vo-adjust-value");
  const voAdjustSlider = byId<HTMLInputElement>("vo-adjust-slider");
  const voAdjustDec = byId<HTMLButtonElement>("vo-adjust-dec");
  const voAdjustInc = byId<HTMLButtonElement>("vo-adjust-inc");

  let cadenceMs = 250;
  let voStatusTimer: number | null = null;

  function scheduleVoStatus(msg: string): void {
    if (voStatusTimer !== null) {
      window.clearTimeout(voStatusTimer);
      voStatusTimer = null;
    }
    if (cadenceMs <= 0) {
      voStatus.textContent = msg;
      return;
    }
    voStatusTimer = window.setTimeout(() => {
      voStatusTimer = null;
      voStatus.textContent = msg;
    }, cadenceMs);
  }

  function selectVoTab(tab: HTMLButtonElement, moveFocus: boolean): void {
    const label = tab.dataset.voTab ?? tab.textContent?.trim() ?? "Tab";
    for (const t of voTabs) {
      const selected = t === tab;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;
    }
    voTabpanel.setAttribute("aria-labelledby", tab.id);
    setReadoutParts(voTabpanel, [
      "Active view: ",
      { strong: label },
      `. Polite status updates after the ${cadenceMs} ms cadence debounce.`,
    ]);
    if (moveFocus) {
      tab.focus({ preventScroll: true });
    }
    const focusConfirmed = document.activeElement === tab;
    const msg = focusConfirmed
      ? `Selected "${label}" view. Focus confirmed on "${label}" tab.`
      : `Selected "${label}" view. Active focus is ${describeElement(document.activeElement)}.`;
    scheduleVoStatus(msg);
    logEvent(
      "info",
      `T-AT-STATUS Choose -> ${label} (focusOnTab=${focusConfirmed}, debounce=${cadenceMs}ms)`,
    );
  }

  voTablist.addEventListener("click", (e) => {
    const btn = (e.target as Element | null)?.closest<HTMLButtonElement>(
      "[role='tab']",
    );
    if (btn && voTabs.includes(btn)) {
      selectVoTab(btn, false);
    }
  });

  voTablist.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    const current = (e.target as Element | null)?.closest<HTMLButtonElement>(
      "[role='tab']",
    );
    if (!current) return;
    const idx = voTabs.indexOf(current);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % voTabs.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + voTabs.length) % voTabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = voTabs.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      const targetTab = voTabs[nextIdx];
      if (targetTab) selectVoTab(targetTab, true);
    }
  });

  wireReorderList(byId<HTMLElement>("vo-reorder-list"), {
    onAnnounce: (ids, announcement) => {
      scheduleVoStatus(announcement);
      logEvent(
        "info",
        `T-AT-STATUS Reorder [${ids.join(", ")}] (debounce=${cadenceMs}ms): ${announcement}`,
      );
    },
  });

  const applyCadenceMs = (next: number, source: string): void => {
    cadenceMs = Math.max(0, Math.min(500, Math.round(next)));
    voAdjustSlider.value = String(cadenceMs);
    voAdjustValue.textContent = `${cadenceMs} ms`;
    scheduleVoStatus(
      `Cadence window set to ${cadenceMs} milliseconds (${source}).`,
    );
    logEvent("info", `T-AT-STATUS Range (${source}) -> ${cadenceMs} ms`);
  };

  voAdjustSlider.addEventListener("input", () => {
    applyCadenceMs(Number(voAdjustSlider.value), "range");
  });
  voAdjustDec.addEventListener("click", () => {
    applyCadenceMs(cadenceMs - 25, "button");
  });
  voAdjustInc.addEventListener("click", () => {
    applyCadenceMs(cadenceMs + 25, "button");
  });

  // =========================================================================
  // STATION 2: T-CLOSE-REQ (dialog, textarea dialog, popover, native CloseWatcher, broken div)
  // =========================================================================
  const hideTriggerCheck = byId<HTMLInputElement>("close-hide-trigger");
  const restoreTriggersBtn = byId<HTMLButtonElement>("close-restore-triggers");
  const openDialogBtn = byId<HTMLButtonElement>("open-native-dialog");
  const openTextareaDialogBtn = byId<HTMLButtonElement>("open-textarea-dialog");
  const openPopoverBtn = byId<HTMLButtonElement>("open-native-popover");
  const openWatcherBtn = byId<HTMLButtonElement>("open-watcher-sheet");
  const openBrokenModalBtn = byId<HTMLButtonElement>("open-broken-modal");
  const fallbackTargetBtn = byId<HTMLButtonElement>("close-fallback-target");
  const closeReadout = byId<HTMLElement>("close-req-readout");

  const nativeDialog = byId<HTMLDialogElement>("l2-native-dialog");
  const dialogInsideBtn = byId<HTMLButtonElement>("l2-dialog-inside-btn");
  const dialogCloseBtn = byId<HTMLButtonElement>("l2-dialog-close-btn");

  const textareaDialog = byId<HTMLDialogElement>("l2-textarea-dialog");
  const textareaDialogCloseBtn = byId<HTMLButtonElement>(
    "l2-textarea-dialog-close",
  );

  const nativePopover = byId<HTMLElement>("l2-native-popover");
  const popoverActionBtn = byId<HTMLButtonElement>("l2-popover-action");

  const watcherSheet = byId<HTMLElement>("l2-watcher-sheet");
  const watcherSupportNote = byId<HTMLElement>("l2-watcher-support-note");
  const watcherInsideBtn = byId<HTMLButtonElement>("l2-watcher-inside-btn");
  const watcherCloseBtn = byId<HTMLButtonElement>("l2-watcher-close-btn");

  const brokenModal = byId<HTMLElement>("l2-broken-modal");
  const brokenModalCloseBtn = byId<HTMLButtonElement>("l2-broken-modal-close");

  if (!hasCloseWatcher) {
    watcherSupportNote.textContent =
      "CloseWatcher is unsupported in this browser — no synthetic Escape fallback is wired. Use Close Sheet to close.";
  }

  let hiddenTrigger: HTMLButtonElement | null = null;
  let dialogReason = "native-close";
  let textareaDialogReason = "native-close";
  let activeCloseWatcher: NativeCloseWatcher | null = null;

  function restoreHiddenTriggers(): void {
    if (hiddenTrigger) {
      hiddenTrigger.hidden = false;
      hiddenTrigger = null;
    }
    restoreTriggersBtn.hidden = true;
  }

  function maybeHideInvoker(trigger: HTMLButtonElement): void {
    restoreHiddenTriggers();
    if (hideTriggerCheck.checked) {
      trigger.hidden = true;
      hiddenTrigger = trigger;
      restoreTriggersBtn.hidden = false;
      logEvent("close", `Hid invoker ${describeElement(trigger)} while open`);
    }
  }

  function recordCloseAndReturn(
    surfaceName: string,
    reason: string,
    invoker: HTMLButtonElement,
    overlay: HTMLElement,
    options: { readonly yieldIfRedirected?: boolean } = {},
  ): void {
    const landed = recoverFocusAfterClose(
      invoker,
      fallbackTargetBtn,
      overlay,
      options,
    );
    const activeNow = landed ?? document.activeElement;
    const landedLabel = landed
      ? describeElement(landed)
      : `yielded (${describeElement(activeNow)})`;
    runtimeSummary.lastCloseChannel = `${surfaceName}:${reason}`;
    runtimeSummary.lastReturnTarget = landedLabel;
    setReadoutParts(closeReadout, [
      "Last close channel: ",
      { strong: `${surfaceName} (${reason})` },
      " · Focus returned to: ",
      { strong: landedLabel },
    ]);
    logEvent(
      "close",
      `${surfaceName} closed via ${reason} -> focus ${landedLabel}`,
    );
    refreshMarkdownReport();
  }

  hideTriggerCheck.addEventListener("change", () => {
    if (!hideTriggerCheck.checked) {
      restoreHiddenTriggers();
    }
  });
  restoreTriggersBtn.addEventListener("click", () => {
    restoreHiddenTriggers();
    fallbackTargetBtn.focus({ preventScroll: true });
    logEvent("close", "Restored hidden trigger button.");
  });

  // 2a. Native <dialog> (strictly native cancel + close)
  openDialogBtn.addEventListener("click", () => {
    dialogReason = "native-close";
    maybeHideInvoker(openDialogBtn);
    nativeDialog.showModal();
    dialogInsideBtn.focus({ preventScroll: true });
    logEvent("close", "Opened native <dialog> via showModal()");
  });

  dialogCloseBtn.addEventListener("click", () => {
    dialogReason = "button";
    nativeDialog.close("button");
  });

  nativeDialog.addEventListener("cancel", () => {
    dialogReason = "native-cancel";
  });

  nativeDialog.addEventListener("close", () => {
    recordCloseAndReturn("dialog", dialogReason, openDialogBtn, nativeDialog);
    dialogReason = "native-close";
  });

  // 2a-bis. Native <dialog> with autofocused <textarea> (OSK-first dismiss)
  openTextareaDialogBtn.addEventListener("click", () => {
    textareaDialogReason = "native-close";
    maybeHideInvoker(openTextareaDialogBtn);
    textareaDialog.showModal();
    logEvent("close", "Opened <dialog> with autofocused <textarea>");
  });

  textareaDialogCloseBtn.addEventListener("click", () => {
    textareaDialogReason = "button";
    textareaDialog.close("button");
  });

  textareaDialog.addEventListener("cancel", () => {
    textareaDialogReason = "native-cancel";
  });

  textareaDialog.addEventListener("close", () => {
    recordCloseAndReturn(
      "textarea-dialog",
      textareaDialogReason,
      openTextareaDialogBtn,
      textareaDialog,
    );
    textareaDialogReason = "native-close";
  });

  // 2b. Native [popover="auto"] (avoid stealing focus on light-dismiss clicks to other controls)
  nativePopover.addEventListener("toggle", (ev) => {
    const tEv = ev as ToggleEvent;
    if (tEv.newState === "open") {
      maybeHideInvoker(openPopoverBtn);
      popoverActionBtn.focus({ preventScroll: true });
      logEvent("close", 'Opened native [popover="auto"]');
    } else if (tEv.newState === "closed") {
      recordCloseAndReturn(
        "popover",
        "native-toggle",
        openPopoverBtn,
        nativePopover,
        { yieldIfRedirected: true },
      );
    }
  });

  // 2c. Native CloseWatcher surface ONLY (zero Escape keydown fallback — honest support reporting)
  function closeWatcherSheet(reason: string): void {
    if (watcherSheet.hidden) return;
    activeCloseWatcher?.destroy();
    activeCloseWatcher = null;
    watcherSheet.hidden = true;
    recordCloseAndReturn(
      "CloseWatcherSheet",
      reason,
      openWatcherBtn,
      watcherSheet,
    );
  }

  openWatcherBtn.addEventListener("click", () => {
    if (!watcherSheet.hidden) return;
    maybeHideInvoker(openWatcherBtn);
    watcherSheet.hidden = false;
    watcherInsideBtn.focus({ preventScroll: true });
    activeCloseWatcher?.destroy();
    activeCloseWatcher = null;
    if (hasCloseWatcher && CloseWatcherCtor) {
      const watcher = new CloseWatcherCtor();
      watcher.addEventListener(
        "close",
        () => closeWatcherSheet("closewatcher"),
        { once: true },
      );
      activeCloseWatcher = watcher;
      logEvent(
        "close",
        "Opened CloseWatcher Sheet (native CloseWatcher active)",
      );
    } else {
      logEvent(
        "close",
        "Opened CloseWatcher Sheet — CloseWatcher unsupported in this browser (no Escape fallback)",
      );
    }
  });

  watcherCloseBtn.addEventListener("click", () => closeWatcherSheet("button"));

  // 2d. Broken control: <div> modal with Escape keydown ONLY (intentional negative control)
  function closeBrokenModal(reason: string): void {
    if (brokenModal.hidden) return;
    brokenModal.hidden = true;
    recordCloseAndReturn(
      "BrokenDivModal",
      reason,
      openBrokenModalBtn,
      brokenModal,
    );
  }

  openBrokenModalBtn.addEventListener("click", () => {
    if (!brokenModal.hidden) return;
    maybeHideInvoker(openBrokenModalBtn);
    brokenModal.hidden = false;
    brokenModalCloseBtn.focus({ preventScroll: true });
    logEvent(
      "close",
      "Opened Broken <div> Modal (Escape keydown only — no CloseRequest channel)",
    );
  });

  brokenModalCloseBtn.addEventListener("click", () =>
    closeBrokenModal("button"),
  );

  window.addEventListener("keydown", (e) => {
    if (!brokenModal.hidden && e.key === "Escape") {
      e.preventDefault();
      closeBrokenModal("escape-keydown-only");
    }
  });

  // =========================================================================
  // STATION 3: T-SPATIAL-NAV (Roving tabs + non-overlapping AttachAction + More)
  // =========================================================================
  const spatialTablist = byId<HTMLElement>("spatial-tablist");
  const spatialTabs = [
    ...spatialTablist.querySelectorAll<HTMLButtonElement>("[role='tab']"),
  ];
  const spatialReadout = byId<HTMLElement>("spatial-readout");
  const spatialKeyReadout = byId<HTMLElement>("spatial-key-readout");
  const spMorePopover = byId<HTMLElement>("sp-more-popover");
  const spOverflowPicks = [
    ...spMorePopover.querySelectorAll<HTMLButtonElement>("[data-sp-pick]"),
  ];
  let selectedSpatialFile = "src/index.ts";
  let lastAttachAction = "none";

  function updateSpatialReadout(): void {
    setReadoutParts(spatialReadout, [
      "Selected file: ",
      { strong: selectedSpatialFile },
      " · Last AttachAction: ",
      { strong: lastAttachAction },
    ]);
  }

  function selectSpatialTab(tab: HTMLButtonElement, moveFocus: boolean): void {
    const file = tab.dataset.spFile ?? tab.textContent?.trim() ?? "file";
    for (const t of spatialTabs) {
      const selected = t === tab;
      t.setAttribute("aria-selected", String(selected));
      t.tabIndex = selected ? 0 : -1;
    }
    for (const pick of spOverflowPicks) {
      pick.removeAttribute("aria-current");
    }
    selectedSpatialFile = file;
    updateSpatialReadout();
    if (moveFocus) tab.focus({ preventScroll: true });
    logEvent("info", `T-SPATIAL-NAV Choose -> ${file}`);
  }

  spatialTablist.addEventListener("click", (e) => {
    const target = e.target as Element | null;
    const tab = target?.closest<HTMLButtonElement>("[role='tab']");
    if (tab && spatialTabs.includes(tab)) {
      selectSpatialTab(tab, false);
      return;
    }
    const attach = target?.closest<HTMLButtonElement>("[data-sp-open]");
    if (attach) {
      lastAttachAction = `Open ${attach.dataset.spOpen ?? ""}`;
      updateSpatialReadout();
      logEvent("info", `T-SPATIAL-NAV AttachAction -> ${lastAttachAction}`);
    }
  });

  spatialTablist.addEventListener("keydown", (e) => {
    const rawDesc = `key="${e.key}" code="${e.code}" on ${describeElement(e.target instanceof Element ? e.target : null)}`;
    setReadoutParts(spatialKeyReadout, [
      "Last raw key event in strip: ",
      { strong: rawDesc },
    ]);
    logEvent("info", `T-SPATIAL-NAV raw keydown: ${rawDesc}`);

    if (e.isComposing || e.keyCode === 229) return;
    const tab = (e.target as Element | null)?.closest<HTMLButtonElement>(
      "[role='tab']",
    );
    if (!tab) return;
    const idx = spatialTabs.indexOf(tab);
    if (idx === -1) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % spatialTabs.length;
    else if (e.key === "ArrowLeft")
      nextIdx = (idx - 1 + spatialTabs.length) % spatialTabs.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = spatialTabs.length - 1;
    if (nextIdx !== -1) {
      e.preventDefault();
      const targetTab = spatialTabs[nextIdx];
      if (targetTab) selectSpatialTab(targetTab, true);
    }
  });

  spMorePopover.addEventListener("click", (e) => {
    const pick = (e.target as Element | null)?.closest<HTMLButtonElement>(
      "[data-sp-pick]",
    );
    if (!pick) return;
    for (let i = 0; i < spatialTabs.length; i++) {
      const t = spatialTabs[i]!;
      t.setAttribute("aria-selected", "false");
      t.tabIndex = i === 0 ? 0 : -1;
    }
    for (const p of spOverflowPicks) {
      if (p === pick) p.setAttribute("aria-current", "true");
      else p.removeAttribute("aria-current");
    }
    selectedSpatialFile = pick.dataset.spPick ?? selectedSpatialFile;
    updateSpatialReadout();
    if (typeof spMorePopover.hidePopover === "function") {
      spMorePopover.hidePopover();
    }
    logEvent(
      "info",
      `T-SPATIAL-NAV More picked -> ${selectedSpatialFile} (inline aria-selected cleared)`,
    );
  });

  // =========================================================================
  // STATION 4: T-IME-COMPOSE (Live composition + isComposing/229 guard)
  // =========================================================================
  const imeScopeBox = byId<HTMLElement>("ime-scope-box");
  const imeToggleBannerBtn = byId<HTMLButtonElement>("ime-toggle-banner");
  const imeBanner = byId<HTMLElement>("ime-dismissible-banner");
  const imeBannerCloseBtn = byId<HTMLButtonElement>("ime-banner-close");
  const imeStatePill = byId<HTMLElement>("ime-state-pill");
  const imeShortcutFeedback = byId<HTMLElement>("ime-shortcut-feedback");
  const imeInput = byId<HTMLInputElement>("ime-input");
  const imeTextarea = byId<HTMLTextAreaElement>("ime-textarea");
  const imeCountsEl = byId<HTMLElement>("ime-counts");
  const imeBufferEl = byId<HTMLElement>("ime-buffer");
  const imeLastKeyEl = byId<HTMLElement>("ime-last-key");
  const imeShortcutCountsEl = byId<HTMLElement>("ime-shortcut-counts");

  let imeActive = false;

  function renderImeStats(): void {
    imeCountsEl.textContent = `${runtimeSummary.imeCompStart} / ${runtimeSummary.imeCompUpdate} / ${runtimeSummary.imeCompEnd}`;
    imeShortcutCountsEl.textContent = `${runtimeSummary.imeBlocked} / ${runtimeSummary.imeFired}`;
    imeStatePill.textContent = imeActive
      ? "Composition: ACTIVE"
      : "Composition: idle";
  }

  function wireCompositionTarget(
    el: HTMLInputElement | HTMLTextAreaElement,
  ): void {
    el.addEventListener("compositionstart", (ev) => {
      const data = (ev as CompositionEvent).data ?? "";
      imeActive = true;
      runtimeSummary.imeCompStart++;
      imeBufferEl.textContent = data || "(started)";
      renderImeStats();
      logEvent("ime", `compositionstart on #${el.id} data="${data}"`);
    });
    el.addEventListener("compositionupdate", (ev) => {
      const data = (ev as CompositionEvent).data ?? "";
      imeActive = true;
      runtimeSummary.imeCompUpdate++;
      imeBufferEl.textContent = data || "(empty)";
      renderImeStats();
      logEvent("ime", `compositionupdate on #${el.id} data="${data}"`);
    });
    el.addEventListener("compositionend", (ev) => {
      const data = (ev as CompositionEvent).data ?? "";
      imeActive = false;
      runtimeSummary.imeCompEnd++;
      imeBufferEl.textContent = `committed: "${data}"`;
      renderImeStats();
      logEvent("ime", `compositionend on #${el.id} data="${data}"`);
      refreshMarkdownReport();
    });
  }

  wireCompositionTarget(imeInput);
  wireCompositionTarget(imeTextarea);

  imeToggleBannerBtn.addEventListener("click", () => {
    imeBanner.hidden = false;
    imeInput.focus({ preventScroll: true });
    logEvent("ime", "Armed Escape-dismissible IME banner.");
  });

  imeBannerCloseBtn.addEventListener("click", () => {
    imeBanner.hidden = true;
    imeToggleBannerBtn.focus({ preventScroll: true });
    logEvent("ime", "Closed IME banner via button.");
  });

  imeScopeBox.addEventListener("keydown", (e) => {
    const guarded = Boolean(e.isComposing || e.keyCode === 229);
    imeLastKeyEl.textContent = `key="${e.key}" · isComposing=${e.isComposing} · keyCode=${e.keyCode}`;

    const isShortcutKey = e.key === "k" || e.key === "/";
    const isGuardedKey =
      e.key === "Escape" ||
      e.key === "ArrowLeft" ||
      e.key === "ArrowRight" ||
      e.key === "ArrowUp" ||
      e.key === "ArrowDown" ||
      isShortcutKey;

    if (!isGuardedKey) return;

    if (guarded) {
      runtimeSummary.imeBlocked++;
      imeShortcutFeedback.textContent = `Blocked "${e.key}" during IME composition`;
      renderImeStats();
      logEvent(
        "ime",
        `GUARDED "${e.key}" during IME (isComposing=${e.isComposing}, keyCode=${e.keyCode})`,
      );
      refreshMarkdownReport();
      return;
    }

    if (imeActive) {
      logEvent(
        "ime",
        `Note: compositionstart active but keydown "${e.key}" had isComposing=false, keyCode=${e.keyCode}`,
      );
    }

    if (e.key === "Escape" && !imeBanner.hidden) {
      e.preventDefault();
      imeBanner.hidden = true;
      runtimeSummary.imeFired++;
      imeShortcutFeedback.textContent =
        "Shortcut fired: Escape dismissed banner (idle)";
      renderImeStats();
      logEvent("ime", "IME banner dismissed while idle (Escape).");
      refreshMarkdownReport();
      return;
    }

    if (isShortcutKey) {
      if (e.key === "/" || e.ctrlKey || e.metaKey || e.altKey) {
        e.preventDefault();
      }
      runtimeSummary.imeFired++;
      imeShortcutFeedback.textContent = `Shortcut fired: "${e.key}" (outside composition)`;
      renderImeStats();
      logEvent("ime", `Shortcut "${e.key}" fired outside composition.`);
      refreshMarkdownReport();
    } else if (e.key !== "Escape") {
      runtimeSummary.imeFired++;
      renderImeStats();
      logEvent("ime", `Idle key "${e.key}" allowed outside composition.`);
      refreshMarkdownReport();
    }
  });

  // =========================================================================
  // STATION 5: T-SWITCH-SCAN (Matched controls: Semantic Regions vs Flat <div> Soup)
  // =========================================================================
  const switchSemanticBtn = byId<HTMLButtonElement>("switch-mode-semantic");
  const switchFlatBtn = byId<HTMLButtonElement>("switch-mode-flat");
  const switchStatsPill = byId<HTMLElement>("switch-stats-pill");
  const switchHost = byId<HTMLElement>("switch-specimen-host");
  const switchStatusEl = byId<HTMLElement>("switch-status-channel");

  let switchMode: "semantic" | "flat" = "semantic";
  let switchDensity: "Compact" | "Cozy" | "Large" = "Compact";
  let switchReorderHandle: { dispose(): void } | null = null;

  function renderSwitchSpecimen(mode: "semantic" | "flat"): void {
    switchMode = mode;
    switchReorderHandle?.dispose();
    switchReorderHandle = null;

    switchSemanticBtn.setAttribute("aria-pressed", String(mode === "semantic"));
    switchFlatBtn.setAttribute("aria-pressed", String(mode === "flat"));

    const densityBtnsHtml = (["Compact", "Cozy", "Large"] as const)
      .map(
        (d) =>
          `<button type="button" class="btn btn-secondary" aria-pressed="${String(switchDensity === d)}" data-sw-density="${d}">${d}</button>`,
      )
      .join("");

    const reorderHtml = `
      <div id="sw-reorder-list" class="reorder-list" role="list" aria-label="${mode === "semantic" ? "Switch scan queue" : "Flat switch scan queue"}">
        <div class="reorder-item" role="listitem" data-reorder-item data-reorder-id="s1" data-reorder-label="Step 1">
          <span class="reorder-title">Step 1</span>
          <div class="reorder-actions">
            <button type="button" class="btn btn-secondary" data-reorder-up aria-disabled="true" aria-label="Move Step 1 up">Up</button>
            <button type="button" class="btn btn-secondary" data-reorder-down aria-label="Move Step 1 down">Down</button>
          </div>
        </div>
        <div class="reorder-item" role="listitem" data-reorder-item data-reorder-id="s2" data-reorder-label="Step 2">
          <span class="reorder-title">Step 2</span>
          <div class="reorder-actions">
            <button type="button" class="btn btn-secondary" data-reorder-up aria-label="Move Step 2 up">Up</button>
            <button type="button" class="btn btn-secondary" data-reorder-down aria-disabled="true" aria-label="Move Step 2 down">Down</button>
          </div>
        </div>
      </div>
    `;

    if (mode === "semantic") {
      switchHost.innerHTML = `
        <nav class="switch-group" aria-label="Switch filter controls">
          <h4>Group 1: &lt;nav&gt; Filters</h4>
          <div class="control-row">
            <button type="button" class="btn btn-secondary" data-sw-act="All">All Items</button>
            <button type="button" class="btn btn-secondary" data-sw-act="Active">Active Only</button>
            <button type="button" class="btn btn-secondary" data-sw-act="Pinned">Pinned</button>
          </div>
        </nav>
        <section class="switch-group" aria-labelledby="sw-density-h">
          <h4 id="sw-density-h">Group 2: &lt;section&gt; Density</h4>
          <div class="control-row">
            ${densityBtnsHtml}
          </div>
        </section>
        <article class="switch-group" aria-labelledby="sw-queue-h">
          <h4 id="sw-queue-h">Group 3: &lt;article&gt; Reorder Boundary</h4>
          ${reorderHtml}
        </article>
      `;
    } else {
      switchHost.innerHTML = `
        <div class="switch-group">
          <h4>Flat Group 1 (plain &lt;div&gt;)</h4>
          <div class="control-row">
            <button type="button" class="btn btn-secondary" data-sw-act="All">All Items</button>
            <button type="button" class="btn btn-secondary" data-sw-act="Active">Active Only</button>
            <button type="button" class="btn btn-secondary" data-sw-act="Pinned">Pinned</button>
          </div>
        </div>
        <div class="switch-group">
          <h4>Flat Group 2 (plain &lt;div&gt;)</h4>
          <div class="control-row">
            ${densityBtnsHtml}
          </div>
        </div>
        <div class="switch-group">
          <h4>Flat Group 3 (plain &lt;div&gt; Reorder)</h4>
          ${reorderHtml}
        </div>
      `;
    }

    const swList = switchHost.querySelector<HTMLElement>("#sw-reorder-list");
    if (swList) {
      switchReorderHandle = wireReorderList(swList, {
        statusEl: switchStatusEl,
        onAnnounce: (_ids, announcement) => {
          const active = document.activeElement;
          logEvent(
            "info",
            `T-SWITCH-SCAN Reorder: ${announcement} Active=${describeElement(active)}`,
          );
        },
      });
    }

    const stats = computeSwitchScanStats(switchHost);
    const summary = `${mode}: groups=${stats.groupCount}, stops=${stats.stopCount}, groupedAvg=${stats.groupStepsAvg} vs flatAvg=${stats.flatStepsAvg}`;
    switchStatsPill.textContent = summary;
    runtimeSummary.switchStatsSummary = summary;
    logEvent("info", `T-SWITCH-SCAN rendered ${summary}`);
    runSelfAudit();
  }

  switchSemanticBtn.addEventListener("click", () =>
    renderSwitchSpecimen("semantic"),
  );
  switchFlatBtn.addEventListener("click", () => renderSwitchSpecimen("flat"));

  switchHost.addEventListener("click", (e) => {
    const target = e.target as Element | null;
    const actBtn = target?.closest<HTMLButtonElement>("[data-sw-act]");
    if (actBtn) {
      switchStatusEl.textContent = `Filter "${actBtn.dataset.swAct}" activated in ${switchMode} mode.`;
      return;
    }
    const densBtn = target?.closest<HTMLButtonElement>("[data-sw-density]");
    if (densBtn) {
      const nextDens = densBtn.dataset.swDensity as
        "Compact" | "Cozy" | "Large" | undefined;
      if (nextDens) {
        switchDensity = nextDens;
        for (const b of switchHost.querySelectorAll<HTMLButtonElement>(
          "[data-sw-density]",
        )) {
          b.setAttribute(
            "aria-pressed",
            String(b.dataset.swDensity === switchDensity),
          );
        }
        switchStatusEl.textContent = `Density "${switchDensity}" selected in ${switchMode} mode.`;
      }
    }
  });

  // =========================================================================
  // STATION 6: T-HASH-FOCUS (#l2-dest-good vs #l2-dest-visible-only)
  // =========================================================================
  const hashReadout = byId<HTMLElement>("hash-readout");

  function updateHashReadout(targetEl?: HTMLElement | null): void {
    const hash = window.location.hash || "(none)";
    const active = document.activeElement as HTMLElement | null;
    const inspected =
      targetEl ??
      (hash.length > 1 ? document.getElementById(hash.slice(1)) : active);
    const isFocus = inspected ? inspected.matches(":focus") : false;
    const isFocusVisible = inspected
      ? inspected.matches(":focus-visible")
      : false;
    const activeId = active?.id
      ? `#${active.id}`
      : (active?.tagName.toLowerCase() ?? "(none)");
    setReadoutParts(hashReadout, [
      "location.hash: ",
      { strong: hash },
      " · activeElement: ",
      { strong: activeId },
      " · :focus / :focus-visible: ",
      { strong: `${isFocus} / ${isFocusVisible}` },
    ]);
    runtimeSummary.hashObservation = `${hash} active=${activeId} focus=${isFocus} focusVisible=${isFocusVisible}`;
    refreshMarkdownReport();
  }

  window.addEventListener("hashchange", () => {
    const id = window.location.hash.slice(1);
    const target = id ? document.getElementById(id) : null;
    updateHashReadout(target);
    logEvent(
      "focus",
      `hashchange -> ${window.location.hash} (${runtimeSummary.hashObservation})`,
    );
  });

  for (const linkId of ["hash-link-good", "hash-link-visible-only"]) {
    byId<HTMLAnchorElement>(linkId).addEventListener("click", () => {
      requestAnimationFrame(() => {
        const id = window.location.hash.slice(1);
        updateHashReadout(id ? document.getElementById(id) : null);
      });
    });
  }

  // Initial render & self-audit
  renderSwitchSpecimen("semantic");
  refreshMarkdownReport();
  logEvent(
    "info",
    `Layer 2 rig ready (${state.activeProfile}; CloseWatcher=${hasCloseWatcher})`,
  );
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initRig, { once: true });
} else {
  initRig();
}
