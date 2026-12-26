/**
 * Node-side Playwright audit harness for `@design-axioms/interaction`.
 *
 * Injects the bundled read-only browser auditor into a Playwright `Page`,
 * optionally drives real Layer 1b behavioral probes (resize survival,
 * overlay dismissal, explore-without-commit, focus return, scroll reachability,
 * and button label-swap checks), and returns a JSON-serializable `AuditReport`.
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type {
  ObservedRuntimeEvidence,
  SerializedAuditSnapshot,
} from "./auditor.ts";

/** Minimal structural subset of Playwright's `Page` so consumers need no extra runtime coupling. */
export interface PlaywrightLocatorLike {
  first(): PlaywrightLocatorLike;
  click(options?: { timeout?: number }): Promise<void>;
  focus(options?: { timeout?: number }): Promise<void>;
}

export interface PlaywrightPageLike {
  evaluate<R, Arg = unknown>(
    fn: ((arg: Arg) => R | Promise<R>) | string,
    arg?: Arg,
  ): Promise<R>;
  evaluate<R>(fn: (() => R | Promise<R>) | string): Promise<R>;
  locator(selector: string): PlaywrightLocatorLike;
  keyboard: {
    press(key: string): Promise<void>;
  };
  viewportSize(): { width: number; height: number } | null;
  setViewportSize(size: { width: number; height: number }): Promise<void>;
  waitForTimeout?(timeout: number): Promise<void>;
}

export interface CollectProbesOptions {
  /** CSS selector for the audited root element. Defaults to `"body"` (includes header, nav, main, footer). */
  readonly root?: string;
  /** Run viewport resize survival probe (default: `true`). */
  readonly resize?: boolean;
  /** Run overlay open -> explore-without-commit -> Escape CloseRequest -> focus return probe (default: `true`). */
  readonly overlay?: boolean;
  /** Run real `Tab` scroll-reachability probe on overflowing scroll regions (default: `true`). */
  readonly scroll?: boolean;
  /** Also click safe non-navigation toggle buttons to check for label-swapping invokes. Default: `false`. */
  readonly probeClicks?: boolean;
  /** Narrow viewport width used for `state-survives-resize` probing. Default: `360`. */
  readonly narrowWidth?: number;
  /**
   * Overlay trigger keys already probed in an earlier viewport of a
   * multi-viewport sweep. Matching triggers are skipped so callers probe
   * newly visible responsive overlays without re-opening identical triggers
   * at every width.
   */
  readonly seenOverlayTriggers?: readonly string[] | ReadonlySet<string>;
}

export interface CollectProbesResult {
  readonly resizeChecked: boolean;
  readonly overlayProbed: boolean;
  readonly overlayNote: string;
  readonly overlayTriggerKey?: string;
  readonly scrollRegionsProbed: number;
  readonly labelSwapButtonsChecked: number;
  readonly observed: ObservedRuntimeEvidence;
}

export interface AuditOptions {
  /** CSS selector for the audited root element. Defaults to `"body"` (includes header, nav, main, footer). */
  readonly root?: string;
  /** Run live Layer 1b probes (resize, overlay close/explore/focus-return, scroll reachability). Default: `false`. */
  readonly probe?: boolean;
  /** Also click safe non-navigation toggle buttons to check for label-swapping invokes. Default: `false`. */
  readonly probeClicks?: boolean;
  /** Narrow viewport width used for `state-survives-resize` probing. Default: `360`. */
  readonly narrowWidth?: number;
  /**
   * Include non-normative coarse-input ergonomic advisories (`< 28px` / `56px`
   * center spacing) in `target-size-minimum`. Defaults to `false`.
   */
  readonly includeAdvisories?: boolean;
}

export interface AuditProbeSummary {
  readonly enabled: boolean;
  readonly resizeChecked: boolean;
  readonly overlayProbed: boolean;
  readonly overlayNote: string;
  readonly labelSwapButtonsChecked: number;
  readonly observed: ObservedRuntimeEvidence;
}

export interface AuditReport extends SerializedAuditSnapshot {
  readonly url: string;
  readonly title: string;
  readonly rootSelector: string;
  readonly layer: "1a-static" | "1b-probed";
  readonly probes?: AuditProbeSummary;
}

type BrowserAuditorGlobal = typeof import("./auditor.ts");

type ScrollObservation = NonNullable<
  ObservedRuntimeEvidence["scrollRegions"]
>[number];

interface ScrollProbeWindow extends Window {
  __axmLoadedAuditor: BrowserAuditorGlobal;
  __axmScrollProbe?: {
    start(index: number): boolean;
    read(index: number): "reached" | "skipped" | null;
    restore(): void;
  };
}

let cachedIife: string | null = null;

function loadAuditorIife(): string {
  if (cachedIife !== null) return cachedIife;
  const here = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(here, "auditor.iife.js"),
    path.resolve(here, "../auditor.iife.js"),
    path.resolve(here, "dist/auditor.iife.js"),
    path.resolve(here, "../dist/auditor.iife.js"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      cachedIife = fs.readFileSync(candidate, "utf8");
      return cachedIife;
    }
  }
  throw new Error(
    `Could not locate auditor.iife.js (checked: ${candidates.join(", ")}). Run \`pnpm build\` first.`,
  );
}

/**
 * Waits for two animation frames so style/layout changes settle without fixed
 * sleeps, with a bounded fallback timer for headless browsers (such as WebKit
 * under high concurrency) that can throttle `requestAnimationFrame`.
 */
async function waitFrames(page: PlaywrightPageLike): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let done = false;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(fallback);
          resolve();
        };
        const fallback = setTimeout(finish, 80);
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            finish();
          }),
        );
      }),
  );
}

/**
 * Waits until `window.innerWidth` reflects a viewport resize and settles across
 * two animation frames, with a bounded fallback for rAF-throttled headless tabs.
 */
async function waitForViewportSettled(
  page: PlaywrightPageLike,
  expectedWidth: number,
): Promise<void> {
  await page.evaluate(
    (targetWidth: number) =>
      new Promise<void>((resolve) => {
        let done = false;
        let stableFrames = 0;
        let lastWidth = -1;
        const finish = () => {
          if (done) return;
          done = true;
          clearTimeout(fallback);
          window.removeEventListener("resize", onResize);
          resolve();
        };
        const fallback = setTimeout(finish, 150);
        const check = () => {
          if (done) return;
          const w = window.innerWidth;
          if (Math.abs(w - targetWidth) <= 1 && w === lastWidth) {
            stableFrames++;
          } else {
            stableFrames = 0;
          }
          lastWidth = w;
          if (stableFrames >= 2) {
            finish();
            return;
          }
          requestAnimationFrame(check);
        };
        const onResize = () => {
          if (!done && Math.abs(window.innerWidth - targetWidth) <= 1) {
            requestAnimationFrame(check);
          }
        };
        window.addEventListener("resize", onResize);
        requestAnimationFrame(check);
      }),
    expectedWidth,
  );
}

async function ensureAuditorLoaded(page: PlaywrightPageLike): Promise<void> {
  const alreadyLoaded = await page.evaluate(() => {
    const api = (
      window as unknown as {
        __axmLoadedAuditor?: Partial<BrowserAuditorGlobal>;
      }
    ).__axmLoadedAuditor;
    return Boolean(
      api &&
      typeof api.recoverAuditSurface === "function" &&
      typeof api.getAccessibleName === "function" &&
      typeof api.isElementVisible === "function" &&
      typeof api.describeElement === "function" &&
      typeof api.getScrollProbeOrder === "function" &&
      typeof api.auditSnapshot === "function" &&
      typeof api.serializeAuditSnapshot === "function",
    );
  });
  if (alreadyLoaded) return;

  const iife = loadAuditorIife();
  // Evaluate via Playwright's protocol string channel rather than `new Function(...)`
  // or `<script>` injection so strict `default-src 'self'` CSP headers (without
  // `'unsafe-eval'`) never block the auditor.
  await page.evaluate(
    `(() => { ${iife}; globalThis.__axmLoadedAuditor = __axmAuditor; })()`,
  );
}

async function probeScrollRegions(
  page: PlaywrightPageLike,
  rootSelector: string,
): Promise<ScrollObservation[]> {
  const { targets, positiveTabindex } = await page.evaluate((sel: string) => {
    const win = window as unknown as ScrollProbeWindow;
    const api = win.__axmLoadedAuditor;
    const root = (sel ? document.querySelector(sel) : null) ?? document.body;
    const { scrollRegions } = api.recoverAuditSurface(root);
    const targets = scrollRegions
      .flatMap(({ el, tabindex, hasSequentialFocusableDescendant }, index) =>
        hasSequentialFocusableDescendant || (tabindex !== null && tabindex < 0)
          ? []
          : [{ index, selector: api.describeElement(el) }],
      )
      .slice(0, 12);
    if (!targets.length) return { targets, positiveTabindex: false };

    const { order, stops, positiveTabindex } =
      api.getScrollProbeOrder(document);
    if (positiveTabindex) return { targets, positiveTabindex };

    const active = () => {
      let el = document.activeElement;
      while (el?.shadowRoot?.activeElement) el = el.shadowRoot.activeElement;
      return el as HTMLElement | null;
    };
    const original = active();
    const selection = document.getSelection();
    const range = selection?.rangeCount
      ? selection.getRangeAt(0).cloneRange()
      : null;
    let resetSelection = false;
    const positions = new Map(order.map((el, i) => [el, i]));
    const offsets = order
      .filter(
        (el) =>
          el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
      )
      .map((el) => ({ el, left: el.scrollLeft, top: el.scrollTop }));
    const viewport = { left: window.scrollX, top: window.scrollY };

    const activePosition = () => {
      const el = active();
      return el && el !== document.body ? positions.get(el) : undefined;
    };
    let sawBodyExit = false;
    // Keep the event until dispatch finishes: a trap can cancel Tab and move
    // focus backward even after our capture listener has run.
    let step:
      | { event: KeyboardEvent; startPos: number | undefined; landings: number }
      | undefined;
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.isTrusted || event.key !== "Tab" || !document.hasFocus())
        return;
      step = { event, startPos: activePosition(), landings: 0 };
    };
    const onFocus = () => {
      if (step) step.landings++;
    };
    window.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("focus", onFocus, true);

    win.__axmScrollProbe = {
      start(index) {
        sawBodyExit = false;
        const target = scrollRegions[index]!.el;
        const position = positions.get(target);
        if (!target.isConnected || position === undefined) return false;
        const previous = stops.findLast((el) => positions.get(el)! < position);
        if (previous) {
          (previous as HTMLElement).focus({ preventScroll: true });
          return previous.matches(":focus");
        }
        // Blur alone can leave the browser's sequential navigation start at
        // the previously focused control instead of the top of the document.
        active()?.blur();
        selection?.collapse(document.body, 0);
        resetSelection = true;
        return true;
      },
      read(index) {
        const tab = step;
        step = undefined;
        // WebKit drops document focus even when body was already active.
        // Re-enter the page for subsequent probes and focus restoration.
        const exited = tab && !document.hasFocus();
        if (exited) window.focus();

        const target = scrollRegions[index]!.el;
        if (!target.isConnected) return null;
        if (target.matches(":focus")) return "reached";
        const position = activePosition();
        if (position !== undefined && position > positions.get(target)!)
          return "skipped";
        if (!tab || tab.event.defaultPrevented) return null;
        if (exited) {
          // Chromium can retain a blurred control's navigation position even
          // after selection.collapse(). Retry from the top on a body exit.
          if (tab.startPos !== undefined || sawBodyExit) return "skipped";
          sawBodyExit = true;
          return null;
        }

        // A direct wrap has one focus landing, unlike a stall or a redirect.
        if (
          tab.landings === 1 &&
          position !== undefined &&
          tab.startPos !== undefined &&
          position <= tab.startPos
        )
          return "skipped";
        return null;
      },
      restore() {
        window.removeEventListener("keydown", onKeyDown, true);
        document.removeEventListener("focus", onFocus, true);
        if (resetSelection) {
          selection?.removeAllRanges();
          if (range) selection?.addRange(range);
        }
        if (original && original !== document.body)
          original.focus({ preventScroll: true });
        else active()?.blur();
        for (const { el, left, top } of offsets) {
          if (el.scrollLeft !== left || el.scrollTop !== top)
            el.scrollTo({ left, top, behavior: "instant" });
        }
        window.scrollTo({ ...viewport, behavior: "instant" });
      },
    };
    return { targets, positiveTabindex };
  }, rootSelector);

  if (!targets.length) return [];
  if (positiveTabindex)
    return targets.map((target) => ({
      ...target,
      outcome: "positive-tabindex",
    }));

  const observations: ScrollObservation[] = [];
  try {
    for (const { index, selector } of targets) {
      let outcome: ScrollObservation["outcome"] = "inconclusive";
      if (
        await page.evaluate(
          (i: number) =>
            (window as unknown as ScrollProbeWindow).__axmScrollProbe!.start(i),
          index,
        )
      ) {
        for (let step = 0; step < 8; step++) {
          await page.keyboard.press("Tab");
          const result = await page.evaluate(
            (i: number) =>
              (window as unknown as ScrollProbeWindow).__axmScrollProbe!.read(
                i,
              ),
            index,
          );
          if (result) {
            outcome = result;
            break;
          }
        }
      }
      observations.push({ index, selector, outcome });
    }
  } finally {
    await page.evaluate(() => {
      const win = window as unknown as ScrollProbeWindow;
      const probe = win.__axmScrollProbe;
      delete win.__axmScrollProbe;
      probe?.restore();
    });
  }
  return observations;
}

async function runSerializedSnapshot(
  page: PlaywrightPageLike,
  rootSelector: string,
  observed: ObservedRuntimeEvidence,
  includeAdvisories: boolean,
): Promise<{
  readonly url: string;
  readonly title: string;
  readonly snapshot: SerializedAuditSnapshot;
}> {
  return page.evaluate(
    ({
      sel,
      obs,
      advisories,
    }: {
      sel: string;
      obs: ObservedRuntimeEvidence;
      advisories: boolean;
    }) => {
      const api = (
        window as unknown as { __axmLoadedAuditor: BrowserAuditorGlobal }
      ).__axmLoadedAuditor;
      const root = (sel ? document.querySelector(sel) : null) ?? document.body;
      const raw = api.auditSnapshot(root, obs, {
        includeAdvisories: advisories,
      });
      return {
        url: location.href,
        title: document.title,
        snapshot: api.serializeAuditSnapshot(raw),
      };
    },
    { sel: rootSelector, obs: observed, advisories: includeAdvisories },
  );
}

/**
 * Drive Layer 1b behavioral probes (viewport resize survival, overlay open /
 * explore-without-commit / Escape CloseRequest / focus return, real `Tab`
 * scroll-reachability, and opt-in label-swap button clicks) against a live
 * Playwright `Page` and return pure `ObservedRuntimeEvidence` suitable for
 * feeding into `auditSnapshot(root, observed)` or `@design-axioms/devtools`.
 *
 * Reuses an already-loaded `window.__axmLoadedAuditor` when present (avoiding
 * double IIFE injection when paired with `@design-axioms/devtools`), and
 * restores focus, scroll offsets, and viewport dimensions after probing.
 */
export async function collectProbes(
  page: PlaywrightPageLike,
  options: CollectProbesOptions = {},
): Promise<CollectProbesResult> {
  const rootSelector = options.root ?? "body";
  const runResize = options.resize !== false;
  const runOverlay = options.overlay !== false;
  const runScroll = options.scroll !== false;
  const runClickProbes = options.probeClicks === true;
  const narrowWidth = options.narrowWidth ?? 360;
  const seenTriggers = options.seenOverlayTriggers
    ? Array.from(options.seenOverlayTriggers)
    : [];

  await ensureAuditorLoaded(page);
  await waitFrames(page);

  let observed: ObservedRuntimeEvidence = {};

  const captureState = async () =>
    page.evaluate((sel: string) => {
      const api = (
        window as unknown as { __axmLoadedAuditor: BrowserAuditorGlobal }
      ).__axmLoadedAuditor;
      const root = (sel ? document.querySelector(sel) : null) ?? document.body;
      const stops = api
        .recoverAuditSurface(root)
        .stops.filter((s) => !s.nonSemantic && !s.nativelyDisabled).length;
      const stateItems: string[] = [];
      for (const el of root.querySelectorAll(
        "[aria-selected='true'], [aria-current='true'], [aria-current='page'], [aria-pressed='true'], [aria-checked='true'], input[type='radio']:checked, input[type='checkbox']:checked",
      )) {
        const name =
          api.getAccessibleName(el) ||
          el.id ||
          (el as HTMLInputElement).value ||
          el.tagName.toLowerCase();
        const kind =
          el.getAttribute("aria-selected") === "true"
            ? "selected"
            : el.getAttribute("aria-current")
              ? `current=${el.getAttribute("aria-current")}`
              : el.getAttribute("aria-pressed") === "true"
                ? "pressed"
                : "checked";
        stateItems.push(`${kind}:${name}`);
      }
      return { stops, stateItems };
    }, rootSelector);

  // Probe 1: Viewport resize survival (tracks stops + selected/current/pressed/checked/:checked state)
  let resizeChecked = false;
  if (runResize) {
    resizeChecked = true;
    const originalViewport = page.viewportSize() ?? {
      width: 1280,
      height: 900,
    };
    const beforeResize = await captureState();
    await page.setViewportSize({
      width: narrowWidth,
      height: originalViewport.height,
    });
    await waitForViewportSettled(page, narrowWidth);
    const afterResize = await captureState();
    await page.setViewportSize(originalViewport);
    await waitForViewportSettled(page, originalViewport.width);

    if (beforeResize.stops > 0 && afterResize.stops === 0) {
      observed = {
        ...observed,
        stateSurvivalFailed: `Narrowing viewport to ${narrowWidth}px eliminated all visible interactive controls.`,
      };
    } else if (
      beforeResize.stateItems.length > 0 &&
      JSON.stringify(beforeResize.stateItems) !==
        JSON.stringify(afterResize.stateItems)
    ) {
      observed = {
        ...observed,
        stateSurvivalFailed: `Control state drifted across resize (${beforeResize.stateItems.join(", ")} -> ${afterResize.stateItems.join(", ") || "none"}).`,
      };
    } else {
      observed = { ...observed, stateSurvivalVerified: true };
    }
  }

  // Probe 2: Overlay open -> explore-without-commit -> Escape CloseRequest -> focus return
  let overlayProbed = false;
  let overlayNote = runOverlay
    ? "No visible overlay trigger found to probe."
    : "Overlay probe disabled.";
  let overlayTriggerKey: string | undefined;
  let scrollRegionsProbed = 0;
  let labelSwapButtonsChecked = 0;

  try {
    const overlayPrep = runOverlay
      ? await page.evaluate(
          ({ sel, seen }: { sel: string; seen: readonly string[] }) => {
            const win = window as unknown as {
              __axmLoadedAuditor: BrowserAuditorGlobal;
              __axmProbeRefs?: {
                trigger: HTMLButtonElement | null;
                preOpenOverlays: HTMLElement[];
                targetOverlay: HTMLElement | null;
                clickButtons: HTMLButtonElement[];
              };
            };
            const api = win.__axmLoadedAuditor;
            const seenSet = new Set(seen);
            const root =
              (sel ? document.querySelector(sel) : null) ?? document.body;
            const preOpenOverlays = api
              .recoverAuditSurface(root)
              .overlays.filter((o) => o.open)
              .map((o) => o.el);

            win.__axmProbeRefs = {
              trigger: null,
              preOpenOverlays,
              targetOverlay: null,
              clickButtons: [],
            };

            const triggerKey = (el: Element): string => {
              if (el.id) return `#${el.id}`;
              const parts: number[] = [];
              let cur: Element | null = el;
              while (cur && cur !== root && cur.parentElement) {
                const parent: Element = cur.parentElement;
                let idx = 0;
                for (let i = 0; i < parent.children.length; i++) {
                  if (parent.children[i] === cur) {
                    idx = i;
                    break;
                  }
                }
                parts.push(idx);
                cur = parent;
              }
              parts.reverse();
              return `${api.describeElement(el)}@${parts.join("/")}`;
            };

            if (preOpenOverlays.length > 0) {
              const unseenOpen = [...preOpenOverlays]
                .reverse()
                .find((el) => !seenSet.has(`open:${triggerKey(el)}`));
              if (!unseenOpen) {
                return { skippedSeen: true as const };
              }
              const key = `open:${triggerKey(unseenOpen)}`;
              win.__axmProbeRefs.targetOverlay = unseenOpen;
              return {
                skippedSeen: false as const,
                alreadyOpen: true,
                key,
                id: null as string | null,
                name: "pre-open overlay",
              };
            }

            const explicitOverlaySelector = [
              "button[popovertarget]:not([disabled])",
              "button[commandfor]:not([disabled])",
              "button[aria-haspopup='dialog']:not([disabled])",
              "button[aria-haspopup='menu']:not([disabled])",
              "button[aria-haspopup='listbox']:not([disabled])",
              "button[aria-haspopup='true']:not([disabled])",
            ].join(",");
            const fallbackDisclosureSelector =
              "button[aria-controls][aria-expanded='false']:not([disabled])";
            const isCandidateTrigger = (el: HTMLButtonElement): boolean => {
              if (!api.isElementVisible(el) || el.disabled) return false;
              if (el.getAttribute("aria-haspopup")?.toLowerCase() === "false") {
                return false;
              }
              if (
                el.closest("form") &&
                el.getAttribute("type")?.toLowerCase() !== "button"
              ) {
                return false;
              }
              return true;
            };
            // Prioritize explicit overlay triggers (popovertarget / commandfor / aria-haspopup)
            // ahead of generic disclosure toggles (aria-controls + aria-expanded="false"),
            // falling through to unseen disclosure triggers once all explicit triggers have been seen.
            const explicitCandidates = [
              ...root.querySelectorAll<HTMLButtonElement>(
                explicitOverlaySelector,
              ),
            ].filter(isCandidateTrigger);
            const fallbackCandidates = [
              ...root.querySelectorAll<HTMLButtonElement>(
                fallbackDisclosureSelector,
              ),
            ].filter(isCandidateTrigger);
            const first =
              explicitCandidates.find((el) => !seenSet.has(triggerKey(el))) ??
              fallbackCandidates.find((el) => !seenSet.has(triggerKey(el)));
            if (!first) {
              return explicitCandidates.length > 0 ||
                fallbackCandidates.length > 0
                ? { skippedSeen: true as const }
                : null;
            }
            win.__axmProbeRefs.trigger = first;
            return {
              skippedSeen: false as const,
              alreadyOpen: false,
              key: triggerKey(first),
              id: first.id || null,
              name: api.getAccessibleName(first),
            };
          },
          { sel: rootSelector, seen: seenTriggers },
        )
      : null;

    if (overlayPrep?.skippedSeen) {
      overlayNote =
        "All visible overlay triggers were already probed in an earlier viewport.";
    } else if (overlayPrep) {
      overlayTriggerKey = overlayPrep.key;
      try {
        if (!overlayPrep.alreadyOpen) {
          // Focus the exact filtered trigger stored in __axmProbeRefs (never re-querying
          // an unfiltered selector that could pick up an excluded form submit button).
          await page.evaluate(() => {
            const win = window as unknown as {
              __axmProbeRefs?: { trigger: HTMLButtonElement | null };
            };
            win.__axmProbeRefs?.trigger?.focus();
          });
          // Use keyboard Enter activation so macOS WebKit keeps focus on the button
          // when opening native popovers/dialogs (matching real keyboard operation).
          await page.keyboard.press("Enter");
          await waitFrames(page);
          const openedByEnter = await page.evaluate((sel: string) => {
            const win = window as unknown as {
              __axmLoadedAuditor: BrowserAuditorGlobal;
              __axmProbeRefs?: { preOpenOverlays: HTMLElement[] };
            };
            const api = win.__axmLoadedAuditor;
            const root =
              (sel ? document.querySelector(sel) : null) ?? document.body;
            const preSet = new Set(win.__axmProbeRefs?.preOpenOverlays ?? []);
            return api
              .recoverAuditSurface(root)
              .overlays.some((o) => o.open && !preSet.has(o.el));
          }, rootSelector);
          if (!openedByEnter) {
            await page.evaluate(() => {
              const win = window as unknown as {
                __axmProbeRefs?: { trigger: HTMLButtonElement | null };
              };
              const btn = win.__axmProbeRefs?.trigger;
              if (btn) {
                btn.focus();
                btn.click();
              }
            });
            await waitFrames(page);
          }
        }

        const openInfo = await page.evaluate((sel: string) => {
          const win = window as unknown as {
            __axmLoadedAuditor: BrowserAuditorGlobal;
            __axmProbeRefs?: {
              preOpenOverlays: HTMLElement[];
              targetOverlay: HTMLElement | null;
            };
          };
          const api = win.__axmLoadedAuditor;
          const root =
            (sel ? document.querySelector(sel) : null) ?? document.body;
          const openOverlays = api
            .recoverAuditSurface(root)
            .overlays.filter((o) => o.open);
          const preSet = new Set(win.__axmProbeRefs?.preOpenOverlays ?? []);
          const target =
            (win.__axmProbeRefs?.targetOverlay
              ? openOverlays.find(
                  (o) => o.el === win.__axmProbeRefs?.targetOverlay,
                )
              : undefined) ??
            openOverlays.find((o) => !preSet.has(o.el)) ??
            openOverlays[openOverlays.length - 1];
          if (!target) {
            return { open: false, isMenuOrListbox: false };
          }
          if (win.__axmProbeRefs) {
            win.__axmProbeRefs.targetOverlay = target.el;
          }
          const isMenuOrListbox = Boolean(
            target.el.matches("[role='menu'], [role='listbox']") ||
            target.el.querySelector("[role='menu'], [role='listbox']"),
          );
          return { open: true, isMenuOrListbox };
        }, rootSelector);

        if (openInfo.open) {
          overlayProbed = true;
          // Explore via Tab (plus ArrowDown inside menus/listboxes), exempting native radio arrows (WCAG 3.2.2)
          const beforeExplore = await captureState();
          await page.keyboard.press("Tab");
          if (openInfo.isMenuOrListbox) {
            await page.keyboard.press("ArrowDown");
          }
          await waitFrames(page);
          const afterExplore = await captureState();
          const activeIsNativeRadio = await page.evaluate(
            () =>
              document.activeElement?.tagName.toLowerCase() === "input" &&
              (document.activeElement as HTMLInputElement).type === "radio",
          );

          if (
            !activeIsNativeRadio &&
            JSON.stringify(beforeExplore.stateItems) !==
              JSON.stringify(afterExplore.stateItems)
          ) {
            observed = { ...observed, committedOnExplore: true };
          } else {
            observed = { ...observed, exploreWithoutCommitVerified: true };
          }

          // Ensure focus is inside the probed overlay before testing Escape CloseRequest +
          // focus restoration (a single-item non-modal popover may Tab out to the page).
          await page.evaluate(() => {
            const win = window as unknown as {
              __axmProbeRefs?: { targetOverlay: HTMLElement | null };
            };
            const target = win.__axmProbeRefs?.targetOverlay;
            if (!target) return;
            const active = document.activeElement;
            if (!active || !target.contains(active)) {
              const insideFocusable = target.querySelector<HTMLElement>(
                "button:not([disabled]), a[href], input:not([disabled]):not([type='hidden']), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])",
              );
              insideFocusable?.focus({ preventScroll: true });
            }
          });

          // Issue Escape CloseRequest and wait briefly for close animations
          await page.keyboard.press("Escape");
          await waitFrames(page);

          const afterClose = await page.evaluate(async (sel: string) => {
            const win = window as unknown as {
              __axmLoadedAuditor: BrowserAuditorGlobal;
              __axmProbeRefs?: { targetOverlay: HTMLElement | null };
            };
            const api = win.__axmLoadedAuditor;
            const root =
              (sel ? document.querySelector(sel) : null) ?? document.body;
            const targetEl = win.__axmProbeRefs?.targetOverlay ?? null;
            const isTargetOpen = () => {
              const openNow = api
                .recoverAuditSurface(root)
                .overlays.filter((o) => o.open);
              if (targetEl) {
                return openNow.some((o) => o.el === targetEl);
              }
              return openNow.length > 0;
            };
            // Wait until the closing overlay leaves the open state (or any
            // running close animation settles), bounded at 200ms so rAF-throttled
            // headless tabs cannot deadlock and already-closed overlays return immediately.
            let targetStillOpen = isTargetOpen();
            if (targetStillOpen) {
              await new Promise<void>((resolve) => {
                let done = false;
                const finish = () => {
                  if (done) return;
                  done = true;
                  clearTimeout(deadline);
                  observer?.disconnect();
                  resolve();
                };
                const check = () => {
                  targetStillOpen = isTargetOpen();
                  if (!targetStillOpen) finish();
                };
                const observer =
                  typeof MutationObserver === "function"
                    ? new MutationObserver(check)
                    : null;
                observer?.observe(root, {
                  subtree: true,
                  childList: true,
                  attributes: true,
                  attributeFilter: ["open", "hidden", "style", "class"],
                });
                const deadline = setTimeout(() => {
                  targetStillOpen = isTargetOpen();
                  finish();
                }, 200);
                if (targetEl && typeof targetEl.getAnimations === "function") {
                  const anims = targetEl.getAnimations();
                  if (anims.length > 0) {
                    Promise.allSettled(anims.map((a) => a.finished)).then(
                      check,
                    );
                  }
                }
                const tick = () => {
                  if (done) return;
                  check();
                  if (!done) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
              });
            }
            const active = document.activeElement;
            const droppedToBody =
              !active ||
              active === document.body ||
              active === document.documentElement ||
              !active.isConnected;
            return {
              targetStillOpen,
              droppedToBody,
              activeTag: active?.tagName.toLowerCase() ?? "none",
              activeId: active?.id ?? "",
            };
          }, rootSelector);

          if (afterClose.targetStillOpen) {
            observed = { ...observed, closeRequestFailed: true };
            overlayNote = `Trigger "${overlayPrep.name || overlayPrep.id || "button"}" opened overlay, but Escape left the probed overlay open.`;
          } else {
            observed = { ...observed, closeRequestVerified: true };
            if (afterClose.droppedToBody) {
              observed = { ...observed, focusDroppedToBody: true };
              overlayNote = `Overlay closed on Escape, but focus dropped to <${afterClose.activeTag}>.`;
            } else {
              observed = { ...observed, focusReturnVerified: true };
              overlayNote = `Verified open -> Tab explore -> Escape close -> focus return (<${afterClose.activeTag}${afterClose.activeId ? `#${afterClose.activeId}` : ""}>).`;
            }
          }
        } else {
          if (!overlayPrep.alreadyOpen) {
            await page.evaluate(() => {
              const win = window as unknown as {
                __axmProbeRefs?: { trigger: HTMLButtonElement | null };
              };
              const btn = win.__axmProbeRefs?.trigger;
              if (btn && btn.getAttribute("aria-expanded") === "true") {
                btn.click();
              }
            });
            await waitFrames(page);
          }
          overlayNote = `Clicked trigger "${overlayPrep.name || overlayPrep.id || "button"}", but no detectable overlay opened.`;
        }
      } catch (err) {
        overlayNote = `Overlay probe skipped (${err instanceof Error ? err.message : String(err)}).`;
      }
    }

    // Probe 3: Verify scroll reachability using the engine's ordinary Tab path.
    if (runScroll) {
      const scrollRegions = await probeScrollRegions(page, rootSelector);
      scrollRegionsProbed = scrollRegions.length;
      observed = {
        ...observed,
        scrollRegions,
      };
    }

    // Probe 4 (opt-in): Check safe non-form buttons (with or without IDs) for
    // binary label-swapping invokes without aria-pressed.
    if (runClickProbes) {
      const candidateButtons = await page.evaluate((sel: string) => {
        const win = window as unknown as {
          __axmLoadedAuditor: BrowserAuditorGlobal;
          __axmProbeRefs?: {
            trigger: HTMLButtonElement | null;
            preOpenOverlays: HTMLElement[];
            targetOverlay: HTMLElement | null;
            clickButtons: HTMLButtonElement[];
          };
        };
        const api = win.__axmLoadedAuditor;
        const root =
          (sel ? document.querySelector(sel) : null) ?? document.body;
        const unsafeVerbRe =
          /\b(save|send|buy|publish|submit|delete|remove|reset|clear|apply|confirm|pay|checkout|order|close|dismiss|cancel|open|more)\b/i;
        const refs: HTMLButtonElement[] = [];
        const items: Array<{ index: number; name: string }> = [];
        for (const btn of root.querySelectorAll<HTMLButtonElement>("button")) {
          if (!api.isElementVisible(btn) || btn.disabled) continue;
          if (btn.closest("form")) continue;
          const haspopup = btn.getAttribute("aria-haspopup")?.toLowerCase();
          if (
            btn.hasAttribute("popovertarget") ||
            btn.hasAttribute("commandfor") ||
            btn.hasAttribute("aria-pressed") ||
            btn.hasAttribute("aria-selected") ||
            (haspopup && haspopup !== "false") ||
            btn.type === "submit" ||
            btn.type === "reset"
          ) {
            continue;
          }
          const role = btn.getAttribute("role");
          if (role === "tab" || role === "slider") continue;
          const name = api.getAccessibleName(btn);
          if (!name || unsafeVerbRe.test(name)) {
            continue;
          }
          const index = refs.length;
          refs.push(btn);
          items.push({ index, name });
          if (refs.length >= 6) break;
        }
        win.__axmProbeRefs = {
          trigger: win.__axmProbeRefs?.trigger ?? null,
          preOpenOverlays: win.__axmProbeRefs?.preOpenOverlays ?? [],
          targetOverlay: win.__axmProbeRefs?.targetOverlay ?? null,
          clickButtons: refs,
        };
        return items;
      }, rootSelector);

      const swapped: string[] = [];
      for (const item of candidateButtons) {
        try {
          const clicked = await page.evaluate((idx: number) => {
            const win = window as unknown as {
              __axmProbeRefs?: { clickButtons: HTMLButtonElement[] };
            };
            const btn = win.__axmProbeRefs?.clickButtons[idx];
            if (!btn || !btn.isConnected || btn.disabled) return false;
            btn.click();
            return true;
          }, item.index);
          if (!clicked) continue;
          await waitFrames(page);
          labelSwapButtonsChecked++;
          const after = await page.evaluate((idx: number) => {
            const win = window as unknown as {
              __axmLoadedAuditor: BrowserAuditorGlobal;
              __axmProbeRefs?: { clickButtons: HTMLButtonElement[] };
            };
            const api = win.__axmLoadedAuditor;
            const btn = win.__axmProbeRefs?.clickButtons[idx];
            if (!btn || !btn.isConnected) return null;
            return {
              name: api.getAccessibleName(btn),
              hasPressed: btn.hasAttribute("aria-pressed"),
            };
          }, item.index);
          if (
            after &&
            !after.hasPressed &&
            after.name &&
            after.name !== item.name
          ) {
            // Click a second time to verify binary flip-back and restore page state
            await page.evaluate((idx: number) => {
              const win = window as unknown as {
                __axmProbeRefs?: { clickButtons: HTMLButtonElement[] };
              };
              win.__axmProbeRefs?.clickButtons[idx]?.click();
            }, item.index);
            await waitFrames(page);
            const restored = await page.evaluate((idx: number) => {
              const win = window as unknown as {
                __axmLoadedAuditor: BrowserAuditorGlobal;
                __axmProbeRefs?: { clickButtons: HTMLButtonElement[] };
              };
              const api = win.__axmLoadedAuditor;
              const btn = win.__axmProbeRefs?.clickButtons[idx];
              return btn && btn.isConnected ? api.getAccessibleName(btn) : "";
            }, item.index);
            if (restored === item.name) {
              swapped.push(`"${item.name}" <-> "${after.name}"`);
            }
          }
        } catch {
          // Skip non-clickable buttons
        }
      }
      if (swapped.length > 0) {
        observed = { ...observed, labelSwapInvokes: swapped };
      }
    }
  } finally {
    await page
      .evaluate(() => {
        delete (window as unknown as { __axmProbeRefs?: unknown })
          .__axmProbeRefs;
      })
      .catch(() => {});
  }

  return {
    resizeChecked,
    overlayProbed,
    overlayNote,
    ...(overlayTriggerKey ? { overlayTriggerKey } : {}),
    scrollRegionsProbed,
    labelSwapButtonsChecked,
    observed,
  };
}

/**
 * Audit a rendered Playwright `Page` for web-native interaction semantics.
 *
 * By default (`probe: false`), runs strictly read-only Layer 1a checks on
 * `document.body` and returns serializable JSON (with behavioral rules reported
 * honestly as `"not-probed"`). Pass `{ probe: true }` to execute real
 * resize, overlay dismissal, exploration, focus-return, and scroll reachability probes.
 */
export async function audit(
  page: PlaywrightPageLike,
  options: AuditOptions = {},
): Promise<AuditReport> {
  const rootSelector = options.root ?? "body";
  const runClickProbes = options.probeClicks === true;
  const runProbes = options.probe === true || runClickProbes;
  const narrowWidth = options.narrowWidth ?? 360;
  const includeAdvisories = options.includeAdvisories === true;

  await ensureAuditorLoaded(page);
  await waitFrames(page);

  const staticRun = await runSerializedSnapshot(
    page,
    rootSelector,
    {},
    includeAdvisories,
  );
  if (!runProbes) {
    return {
      url: staticRun.url,
      title: staticRun.title,
      rootSelector,
      layer: "1a-static",
      ...staticRun.snapshot,
    };
  }

  const probeResult = await collectProbes(page, {
    root: rootSelector,
    narrowWidth,
    probeClicks: runClickProbes,
  });
  const observed: ObservedRuntimeEvidence = {
    ...probeResult.observed,
    observerMutatedDom: staticRun.snapshot.domUnchanged === false,
  };

  const finalRun = await runSerializedSnapshot(
    page,
    rootSelector,
    observed,
    includeAdvisories,
  );
  return {
    url: finalRun.url,
    title: finalRun.title,
    rootSelector,
    layer: "1b-probed",
    ...finalRun.snapshot,
    probes: {
      enabled: true,
      resizeChecked: probeResult.resizeChecked,
      overlayProbed: probeResult.overlayProbed,
      overlayNote: probeResult.overlayNote,
      labelSwapButtonsChecked: probeResult.labelSwapButtonsChecked,
      observed,
    },
  };
}
