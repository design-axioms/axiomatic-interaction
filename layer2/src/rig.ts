import {
  auditSnapshot,
  computeSwitchScanStats,
  getAccessibleName,
} from "../../packages/interaction/auditor.ts";
import {
  createReturnPolicy,
  installAdjust,
  installReorder,
  watchCloseRequest,
} from "../../packages/interaction/shims.ts";

const VALID_PROFILES = [
  "macOS VoiceOver",
  "iOS/iPadOS",
  "Android",
  "Xbox Edge",
  "Windows NVDA",
] as const;

type ProfileId = (typeof VALID_PROFILES)[number];

type Verdict = "Unrun" | "Pass" | "Fail" | "Blocked";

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

interface PlatformSession {
  deviceMeta: string;
  stations: Record<StationId, StationRecord>;
  lastUpdatedAt: string | null;
}

interface PersistedState {
  version: 2;
  activeProfile: ProfileId;
  byPlatform: Record<ProfileId, PlatformSession>;
}

const STORAGE_KEY = "axm-layer2-rig-v2";
const VERDICTS: readonly Verdict[] = ["Unrun", "Pass", "Fail", "Blocked"];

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

function initRig(): void {
  const state = loadState();
  const stationsRoot = byId<HTMLElement>("stations-root");
  const profileSelect = byId<HTMLSelectElement>("profile-select");
  const deviceMetaInput = byId<HTMLInputElement>("device-meta");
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

  const hasCloseWatcher =
    typeof (globalThis as Record<string, unknown>).CloseWatcher === "function";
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

  profileSelect.value = state.activeProfile;
  deviceMetaInput.value = getActiveSession().deviceMeta;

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
    const i1 = snap.results.find((r) => r.id === "I1");
    const i8 = snap.results.find((r) => r.id === "I8");
    const i9 = snap.results.find((r) => r.id === "I9");
    const hardFails = snap.spacing.hardFailures.length;
    const coarseWarns = snap.spacing.coarseWarnings.length;
    const anyFail = snap.results.some((r) => r.status === "fail");

    selfAuditBadge.className = `badge ${anyFail ? "badge-fail" : "badge-pass"}`;
    selfAuditBadge.textContent = anyFail
      ? `Layer 1a: FAIL (${hardFails} hard I9)`
      : `Layer 1a: I1 ${i1?.status.toUpperCase() ?? "?"} · I9 ${i9?.status.toUpperCase() ?? "?"} (0 hard)`;

    const statusList = snap.results
      .map((r) => `${r.id}:${r.status}`)
      .join(", ");
    selfAuditDetail.textContent = `${snap.kernel.stops.length} stops · ${snap.kernel.regions.length} regions · I9 hard=${hardFails}, coarse=${coarseWarns} · I8=${i8?.status ?? "?"}`;
    runtimeSummary.auditSummary = `${statusList} (I9 hard=${hardFails}, coarse=${coarseWarns})`;
    refreshMarkdownReport();
  }

  function buildStructuredReport(): Record<string, unknown> {
    const session = getActiveSession();
    return {
      schemaVersion: 2,
      profile: state.activeProfile,
      generatedAt: new Date().toISOString(),
      lastUpdatedAt: session.lastUpdatedAt,
      deviceMeta: session.deviceMeta,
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
      session.deviceMeta.trim() || "(fill in hardware / OS / browser)";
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
      `- **Device / OS / Browser:** ${meta}`,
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
      "",
      "> _Note: Apple Vision Pro / visionOS remains `[Unverified / Gap — hardware pending]`._",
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

  // --- Profile & Report Controls ---
  profileSelect.addEventListener("change", () => {
    state.activeProfile = profileSelect.value as ProfileId;
    saveState(state);
    deviceMetaInput.value = getActiveSession().deviceMeta;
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

  byId<HTMLButtonElement>("copy-report-btn").addEventListener("click", () => {
    void copyMarkdownReport();
  });
  byId<HTMLButtonElement>("copy-report-btn-bottom").addEventListener(
    "click",
    () => {
      void copyMarkdownReport();
    },
  );
  byId<HTMLButtonElement>("save-report-btn").addEventListener("click", () => {
    void saveReportToHost();
  });
  byId<HTMLButtonElement>("save-report-btn-bottom").addEventListener(
    "click",
    () => {
      void saveReportToHost();
    },
  );

  // --- Per-Station Recorders (keyed per active platform profile) ---
  function syncStationBadge(stationId: StationId): void {
    const verdict = getActiveSession().stations[stationId].verdict;
    const badge = document.querySelector<HTMLElement>(
      `[data-verdict-badge="${stationId}"]`,
    );
    if (badge) {
      badge.textContent = verdict;
      badge.className = `verdict-pill verdict-${verdict}`;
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
    deviceMetaInput.value = "";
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
  const heroWidthSlider = byId<HTMLButtonElement>("hero-width-slider");
  const heroWidthValue = byId<HTMLElement>("hero-width-value");
  const heroWidthDec = byId<HTMLButtonElement>("hero-width-dec");
  const heroWidthInc = byId<HTMLButtonElement>("hero-width-inc");
  const heroOpenNotesBtn = byId<HTMLButtonElement>("hero-open-notes");
  const heroNotesDialog = byId<HTMLDialogElement>("hero-notes-dialog");
  const heroNotesTextarea = byId<HTMLTextAreaElement>("hero-notes-textarea");
  const heroNotesCloseBtn = byId<HTMLButtonElement>("hero-notes-close");
  const heroStatusChannel = byId<HTMLElement>("hero-status-channel");

  let heroWidthPx = 520;
  let heroNotesClosingHandled = false;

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
    heroCardReplica.style.maxWidth = `${heroWidthPx}px`;
    heroWidthValue.textContent = `${heroWidthPx} px`;
    heroStatusChannel.textContent = `Card width set to ${heroWidthPx} pixels (${source}).`;
    logEvent("info", `T-HERO-SMOKE Width (${source}) -> ${heroWidthPx}px`);
  };

  const heroAdjust = installAdjust(heroWidthSlider, {
    min: 280,
    max: 640,
    step: 20,
    coarseStep: 60,
    label: "Investigation card width",
    getValue: () => heroWidthPx,
    formatValueText: (val) => `${val} pixels`,
    onChange: (next, source) => {
      applyHeroWidth(next, source);
    },
  });

  heroWidthDec.addEventListener("click", () => {
    applyHeroWidth(heroWidthPx - 20, "button");
    heroAdjust.refresh();
  });
  heroWidthInc.addEventListener("click", () => {
    applyHeroWidth(heroWidthPx + 20, "button");
    heroAdjust.refresh();
  });

  const closeHeroNotes = (reason: string): void => {
    if (!heroNotesDialog.open) return;
    heroNotesClosingHandled = true;
    heroNotesDialog.close(reason);
    const returnFocus = createReturnPolicy([
      { kind: "invokerIfConnected", element: heroOpenNotesBtn },
      { kind: "element", element: heroFollowBtn },
    ]);
    const landed = returnFocus();
    const noteLen = heroNotesTextarea.value.trim().length;
    heroStatusChannel.textContent = `Closed Notes (${reason}); ${noteLen} chars kept. Focus on ${describeElement(landed)}.`;
    logEvent(
      "close",
      `T-HERO-SMOKE Notes closed via ${reason} -> ${describeElement(landed)}`,
    );
  };

  heroOpenNotesBtn.addEventListener("click", () => {
    heroNotesClosingHandled = false;
    heroNotesDialog.showModal();
    heroNotesTextarea.focus({ preventScroll: true });
    logEvent(
      "close",
      "T-HERO-SMOKE opened Notes <dialog> with autofocused <textarea>",
    );
  });

  heroNotesCloseBtn.addEventListener("click", () => closeHeroNotes("button"));

  watchCloseRequest(
    heroNotesDialog,
    (reason) => {
      closeHeroNotes(reason);
    },
    {
      useCloseWatcher: false,
      listenEscapeFallback: false,
      isOpen: () => heroNotesDialog.open,
    },
  );

  heroNotesDialog.addEventListener("close", () => {
    if (!heroNotesClosingHandled) {
      const returnFocus = createReturnPolicy([
        { kind: "invokerIfConnected", element: heroOpenNotesBtn },
        { kind: "element", element: heroFollowBtn },
      ]);
      const landed = returnFocus();
      logEvent(
        "close",
        `T-HERO-SMOKE Notes native-close -> ${describeElement(landed)}`,
      );
    }
    heroNotesClosingHandled = false;
  });

  // =========================================================================
  // STATION 1: T-AT-STATUS (Choose roving tabs + installReorder + installAdjust)
  // =========================================================================
  const voTablist = byId<HTMLElement>("vo-tablist");
  const voTabs = [
    ...voTablist.querySelectorAll<HTMLButtonElement>("[role='tab']"),
  ];
  const voTabpanel = byId<HTMLElement>("vo-tabpanel");
  const voStatus = byId<HTMLElement>("vo-status-channel");
  const voAdjustValue = byId<HTMLElement>("vo-adjust-value");
  const voAdjustSlider = byId<HTMLButtonElement>("vo-adjust-slider");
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

  installReorder(byId<HTMLElement>("vo-reorder-list"), {
    onReorder: (ids, announcement) => {
      scheduleVoStatus(announcement);
      logEvent(
        "info",
        `T-AT-STATUS Reorder [${ids.join(", ")}] (debounce=${cadenceMs}ms): ${announcement}`,
      );
    },
  });

  const applyCadenceMs = (next: number, source: string): void => {
    cadenceMs = Math.max(0, Math.min(500, Math.round(next)));
    voAdjustValue.textContent = `${cadenceMs} ms`;
    scheduleVoStatus(
      `Cadence window set to ${cadenceMs} milliseconds (${source}).`,
    );
    logEvent("info", `T-AT-STATUS Adjust (${source}) -> ${cadenceMs} ms`);
  };

  const voAdjust = installAdjust(voAdjustSlider, {
    min: 0,
    max: 500,
    step: 25,
    coarseStep: 100,
    label: "Cadence window",
    getValue: () => cadenceMs,
    formatValueText: (val) => `${val} milliseconds`,
    onChange: (next, source) => {
      applyCadenceMs(next, source);
    },
  });

  voAdjustDec.addEventListener("click", () => {
    applyCadenceMs(cadenceMs - 25, "button");
    voAdjust.refresh();
  });
  voAdjustInc.addEventListener("click", () => {
    applyCadenceMs(cadenceMs + 25, "button");
    voAdjust.refresh();
  });

  // =========================================================================
  // STATION 2: T-CLOSE-REQ (dialog, textarea dialog, popover, CloseWatcher, broken div)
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
  const dialogTextarea = byId<HTMLTextAreaElement>("l2-dialog-textarea");
  const textareaDialogCloseBtn = byId<HTMLButtonElement>(
    "l2-textarea-dialog-close",
  );

  const nativePopover = byId<HTMLElement>("l2-native-popover");
  const popoverActionBtn = byId<HTMLButtonElement>("l2-popover-action");

  const watcherSheet = byId<HTMLElement>("l2-watcher-sheet");
  const watcherInsideBtn = byId<HTMLButtonElement>("l2-watcher-inside-btn");
  const watcherCloseBtn = byId<HTMLButtonElement>("l2-watcher-close-btn");

  const brokenModal = byId<HTMLElement>("l2-broken-modal");
  const brokenModalCloseBtn = byId<HTMLButtonElement>("l2-broken-modal-close");

  let hiddenTrigger: HTMLButtonElement | null = null;
  let dialogClosingHandled = false;
  let textareaDialogClosingHandled = false;
  let activeSheetWatcher: { dispose(): void } | null = null;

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
    options: { readonly yieldIfRedirected?: (() => boolean) | undefined } = {},
  ): void {
    const returnFocus = createReturnPolicy(
      [
        { kind: "invokerIfConnected", element: invoker },
        { kind: "element", element: fallbackTargetBtn },
      ],
      options,
    );
    const landed = returnFocus();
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

  // 2a. Native <dialog> (strictly native cancel — listenEscapeFallback: false)
  function closeNativeDialog(reason: string): void {
    if (!nativeDialog.open) return;
    dialogClosingHandled = true;
    nativeDialog.close(reason);
    recordCloseAndReturn("dialog", reason, openDialogBtn);
  }

  openDialogBtn.addEventListener("click", () => {
    dialogClosingHandled = false;
    maybeHideInvoker(openDialogBtn);
    nativeDialog.showModal();
    dialogInsideBtn.focus({ preventScroll: true });
    logEvent("close", "Opened native <dialog> via showModal()");
  });

  dialogCloseBtn.addEventListener("click", () => closeNativeDialog("button"));

  watchCloseRequest(
    nativeDialog,
    (reason) => {
      closeNativeDialog(reason);
    },
    {
      useCloseWatcher: false,
      listenEscapeFallback: false,
      isOpen: () => nativeDialog.open,
    },
  );

  nativeDialog.addEventListener("close", () => {
    if (!dialogClosingHandled) {
      recordCloseAndReturn("dialog", "native-close", openDialogBtn);
    }
    dialogClosingHandled = false;
  });

  // 2a-bis. Native <dialog> with autofocused <textarea> (OSK-first dismiss)
  function closeTextareaDialog(reason: string): void {
    if (!textareaDialog.open) return;
    textareaDialogClosingHandled = true;
    textareaDialog.close(reason);
    recordCloseAndReturn("textarea-dialog", reason, openTextareaDialogBtn);
  }

  openTextareaDialogBtn.addEventListener("click", () => {
    textareaDialogClosingHandled = false;
    maybeHideInvoker(openTextareaDialogBtn);
    textareaDialog.showModal();
    dialogTextarea.focus({ preventScroll: true });
    logEvent("close", "Opened <dialog> with autofocused <textarea>");
  });

  textareaDialogCloseBtn.addEventListener("click", () =>
    closeTextareaDialog("button"),
  );

  watchCloseRequest(
    textareaDialog,
    (reason) => {
      closeTextareaDialog(reason);
    },
    {
      useCloseWatcher: false,
      listenEscapeFallback: false,
      isOpen: () => textareaDialog.open,
    },
  );

  textareaDialog.addEventListener("close", () => {
    if (!textareaDialogClosingHandled) {
      recordCloseAndReturn(
        "textarea-dialog",
        "native-close",
        openTextareaDialogBtn,
      );
    }
    textareaDialogClosingHandled = false;
  });

  // 2b. Native [popover="auto"] (avoid stealing focus on light-dismiss clicks to other controls!)
  nativePopover.addEventListener("toggle", (ev) => {
    const tEv = ev as ToggleEvent;
    if (tEv.newState === "open") {
      maybeHideInvoker(openPopoverBtn);
      popoverActionBtn.focus({ preventScroll: true });
      logEvent("close", 'Opened native [popover="auto"]');
    }
  });

  watchCloseRequest(
    nativePopover,
    (reason) => {
      recordCloseAndReturn("popover", reason, openPopoverBtn, {
        yieldIfRedirected: () => {
          const active = document.activeElement;
          return (
            active !== null &&
            active !== document.body &&
            active !== document.documentElement &&
            !nativePopover.contains(active)
          );
        },
      });
    },
    {
      useCloseWatcher: false,
      listenEscapeFallback: false,
    },
  );

  // 2c. Host-managed CloseWatcher surface (install on open, dispose on close)
  function closeWatcherSheet(reason: string): void {
    if (watcherSheet.hidden) return;
    activeSheetWatcher?.dispose();
    activeSheetWatcher = null;
    watcherSheet.hidden = true;
    recordCloseAndReturn("CloseWatcherSheet", reason, openWatcherBtn);
  }

  openWatcherBtn.addEventListener("click", () => {
    if (!watcherSheet.hidden) return;
    maybeHideInvoker(openWatcherBtn);
    watcherSheet.hidden = false;
    watcherInsideBtn.focus({ preventScroll: true });
    activeSheetWatcher?.dispose();
    activeSheetWatcher = watchCloseRequest(
      watcherSheet,
      (reason) => closeWatcherSheet(reason),
      {
        useCloseWatcher: true,
        listenEscapeFallback: true,
        isOpen: () => !watcherSheet.hidden,
      },
    );
    logEvent(
      "close",
      `Opened CloseWatcher Sheet (native CloseWatcher=${hasCloseWatcher})`,
    );
  });

  watcherCloseBtn.addEventListener("click", () => closeWatcherSheet("button"));

  // 2d. Broken control: <div> modal with Escape keydown ONLY (intentional negative control)
  function closeBrokenModal(reason: string): void {
    if (brokenModal.hidden) return;
    brokenModal.hidden = true;
    recordCloseAndReturn("BrokenDivModal", reason, openBrokenModalBtn);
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
    // Sync aria-selected off inline tabs so old inline tab does not stay selected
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
  // STATION 4: T-IME-COMPOSE (Live composition + watchCloseRequest + k / / shortcut)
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

  // Dogfood real watchCloseRequest on the IME banner (exact e.isComposing || e.keyCode === 229 guard)
  watchCloseRequest(
    imeBanner,
    (reason) => {
      imeBanner.hidden = true;
      runtimeSummary.imeFired++;
      imeShortcutFeedback.textContent = `Shortcut fired: Escape dismissed banner (${reason})`;
      renderImeStats();
      logEvent("ime", `IME banner dismissed while idle (${reason}).`);
      refreshMarkdownReport();
    },
    {
      useCloseWatcher: false,
      listenEscapeFallback: true,
      isOpen: () => !imeBanner.hidden,
    },
  );

  imeScopeBox.addEventListener("keydown", (e) => {
    // Align strictly with watchCloseRequest's exact e.isComposing || e.keyCode === 229 check
    const shimGuarded = Boolean(e.isComposing || e.keyCode === 229);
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

    if (shimGuarded) {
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
        `Note: compositionstart active but keydown "${e.key}" had isComposing=false, keyCode=${e.keyCode} (not guarded by shim)`,
      );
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
            <button type="button" class="btn btn-secondary" data-reorder-up aria-label="Move Step 1 up">Up</button>
            <button type="button" class="btn btn-secondary" data-reorder-down aria-label="Move Step 1 down">Down</button>
          </div>
        </div>
        <div class="reorder-item" role="listitem" data-reorder-item data-reorder-id="s2" data-reorder-label="Step 2">
          <span class="reorder-title">Step 2</span>
          <div class="reorder-actions">
            <button type="button" class="btn btn-secondary" data-reorder-up aria-label="Move Step 2 up">Up</button>
            <button type="button" class="btn btn-secondary" data-reorder-down aria-label="Move Step 2 down">Down</button>
          </div>
        </div>
      </div>
    `;

    // Matched controls across both modes so ONLY semantic region grouping differs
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
      switchReorderHandle = installReorder(swList, {
        statusEl: switchStatusEl,
        preserveBoundaryFocus: true,
        onReorder: (_ids, announcement) => {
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
