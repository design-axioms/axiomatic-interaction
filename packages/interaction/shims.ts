/**
 * Pillar 3 Narrow Baseline-Gap Shims (Tier 1 Web-Native Kernel).
 * Each helper fills an explicit Baseline 2026 seam without owning layout or colors.
 */

export interface ReturnPolicyStepBase {
  readonly element?: HTMLElement | null | undefined;
  readonly id?: string | undefined;
}

export type ReturnPolicyStep =
  | (ReturnPolicyStepBase & {
      readonly kind: "invokerIfConnected";
      readonly isVisible?: ((el: HTMLElement) => boolean) | undefined;
    })
  | {
      readonly kind: "resolve";
      readonly resolve: () => HTMLElement | null | undefined;
    }
  | (ReturnPolicyStepBase & {
      readonly kind: "element";
    })
  | (ReturnPolicyStepBase & {
      readonly kind: "container";
    });

function isDisabledElement(el: HTMLElement): boolean {
  if (el.hasAttribute("disabled")) return true;
  if ("disabled" in el && Boolean((el as HTMLButtonElement).disabled)) {
    return true;
  }
  return false;
}

function isConnectedAndVisible(
  el: HTMLElement | null | undefined,
): el is HTMLElement {
  if (!el || !el.isConnected || el.closest("[inert]")) return false;
  if (isDisabledElement(el)) return false;
  if (typeof el.checkVisibility === "function") {
    return el.checkVisibility({
      checkOpacity: false,
      checkVisibilityCSS: true,
    });
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function didFocusLand(candidate: HTMLElement): boolean {
  const doc = candidate.ownerDocument;
  const root = candidate.getRootNode?.();
  if (root && "activeElement" in root) {
    const rootActive = (root as Document | ShadowRoot).activeElement;
    if (
      rootActive === candidate ||
      (rootActive !== null && candidate.contains(rootActive))
    ) {
      return true;
    }
  }
  let active: Element | null = doc.activeElement;
  while (active) {
    if (active === candidate || candidate.contains(active)) return true;
    if ("shadowRoot" in active && active.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
    } else {
      break;
    }
  }
  return false;
}

/**
 * Resolves and focuses the first connected, visible, actually focusable destination
 * from an ordered fallback chain when an ephemeral/modal overlay closes.
 * Verifies focus landed (including shadow-root delegation) before succeeding; otherwise
 * continues to the next fallback step. Yields if `yieldIfRedirected()` returns true.
 */
export function createReturnPolicy(
  steps: readonly ReturnPolicyStep[],
  options: { readonly yieldIfRedirected?: (() => boolean) | undefined } = {},
): () => HTMLElement | null {
  return () => {
    if (options.yieldIfRedirected?.()) return null;
    for (const step of steps) {
      let candidate: HTMLElement | null | undefined = null;
      if (step.kind === "resolve") {
        candidate = step.resolve();
      } else {
        candidate =
          step.element ?? (step.id ? document.getElementById(step.id) : null);
        if (
          step.kind === "invokerIfConnected" &&
          candidate &&
          step.isVisible &&
          !step.isVisible(candidate)
        ) {
          candidate = null;
        }
      }
      if (isConnectedAndVisible(candidate)) {
        candidate.focus({ preventScroll: true });
        if (didFocusLand(candidate)) {
          return candidate;
        }
      }
    }
    return null;
  };
}

export interface WatchCloseRequestOptions {
  /**
   * Bind the HTML `CloseWatcher` API when available.
   * Because `CloseWatcher` is one-shot, install `watchCloseRequest(..., { useCloseWatcher: true })`
   * when the surface opens and call `dispose()` when it closes (or call `handle.arm()` on open).
   * If `isOpen()` is `false` at install time, no `CloseWatcher` is armed prematurely.
   */
  readonly useCloseWatcher?: boolean | undefined;
  /**
   * Attach a composition-guarded `Escape` keydown fallback on `window`.
   * Defaults to `false` for native auto/hint popovers (`popover`, `popover="auto"`, `popover="hint"`)
   * to avoid double-firing alongside the native `toggle` close event, and `true` otherwise.
   * Always yields when a nested or higher top-layer overlay (`:popover-open` / `dialog[open]`)
   * or a more recently registered open watcher is active.
   */
  readonly listenEscapeFallback?: boolean | undefined;
  readonly isOpen?: (() => boolean) | undefined;
}

interface ActiveEscapeEntry {
  readonly element: HTMLElement;
  readonly checkOpen: () => boolean;
}

const activeEscapeWatchers: ActiveEscapeEntry[] = [];

function hasOpenNestedTopLayer(element: HTMLElement): boolean {
  try {
    return Boolean(element.querySelector(":popover-open, dialog[open]"));
  } catch {
    return Boolean(element.querySelector("dialog[open]"));
  }
}

function hasOtherTopLayerAbove(element: HTMLElement): boolean {
  const doc = element.ownerDocument;
  const isElementPopoverOpen = (() => {
    try {
      return element.matches(":popover-open");
    } catch {
      return false;
    }
  })();
  const isElementModalDialog =
    typeof HTMLDialogElement !== "undefined" &&
    element instanceof HTMLDialogElement &&
    (() => {
      try {
        return element.matches(":modal");
      } catch {
        return false;
      }
    })();

  // Any open popover is above non-popover overlays (showModal auto-dismisses prior auto popovers)
  try {
    const openPopovers = [...doc.querySelectorAll(":popover-open")];
    if (
      !isElementPopoverOpen &&
      openPopovers.some((ov) => ov !== element && !ov.contains(element))
    ) {
      return true;
    }
  } catch {
    // Ignore engines without :popover-open support
  }

  // If this element is not itself in the top layer, any open modal dialog sits above it
  if (!isElementPopoverOpen && !isElementModalDialog) {
    try {
      const openModals = [...doc.querySelectorAll("dialog:modal")];
      if (openModals.some((ov) => ov !== element && !ov.contains(element))) {
        return true;
      }
    } catch {
      // Ignore engines without :modal support
    }
  }
  return false;
}

/**
 * Binds modality-agnostic platform close-request channels (`dialog` `cancel`,
 * `[popover]` `toggle`, optional `CloseWatcher`, and stacking-aware, composition-guarded
 * `Escape` fallback) without stealing focus on IME composition.
 *
 * Lifecycle note for `useCloseWatcher: true`: HTML `CloseWatcher` instances are one-shot and
 * consumed when closed. Install when the surface opens and call `dispose()` when it closes
 * (or call `arm()` on each open). When `isOpen?.()` is `false` at install time, `CloseWatcher`
 * is NOT armed prematurely.
 */
export function watchCloseRequest(
  element: HTMLElement,
  onClose: (
    reason: "cancel" | "popover-toggle" | "closewatcher" | "escape",
  ) => void,
  options: WatchCloseRequestOptions = {},
): { arm(): void; dispose(): void } {
  const abort = new AbortController();
  const { signal } = abort;
  const popoverAttr = element.hasAttribute("popover")
    ? (element.getAttribute("popover") ?? "").toLowerCase()
    : null;
  const isNativeAutoOrHintPopover =
    popoverAttr === "" || popoverAttr === "auto" || popoverAttr === "hint";

  const checkOpen = () => {
    if (options.isOpen) return options.isOpen();
    if (
      typeof HTMLDialogElement !== "undefined" &&
      element instanceof HTMLDialogElement
    ) {
      return element.open;
    }
    if (popoverAttr !== null) {
      try {
        return element.matches(":popover-open");
      } catch {
        return !element.hidden;
      }
    }
    return !element.hidden;
  };

  let closedByEscapePending = false;

  if (
    typeof HTMLDialogElement !== "undefined" &&
    element instanceof HTMLDialogElement
  ) {
    element.addEventListener(
      "cancel",
      (ev) => {
        ev.preventDefault();
        onClose("cancel");
      },
      { signal },
    );
  }

  if (popoverAttr !== null) {
    element.addEventListener(
      "toggle",
      (ev) => {
        const tEv = ev as ToggleEvent;
        if (tEv.newState === "open") {
          closedByEscapePending = false;
        } else if (tEv.newState === "closed") {
          if (closedByEscapePending) {
            closedByEscapePending = false;
            return;
          }
          onClose("popover-toggle");
        }
      },
      { signal },
    );
  }

  let watcher:
    | {
        addEventListener(
          type: string,
          cb: () => void,
          opts?: { signal: AbortSignal },
        ): void;
        close(): void;
        destroy(): void;
      }
    | undefined;
  const CloseWatcherCtor = (globalThis as Record<string, unknown>)
    .CloseWatcher as
    | (new () => {
        addEventListener(
          type: string,
          cb: () => void,
          opts?: { signal: AbortSignal },
        ): void;
        close(): void;
        destroy(): void;
      })
    | undefined;

  const arm = () => {
    if (
      signal.aborted ||
      !options.useCloseWatcher ||
      typeof CloseWatcherCtor !== "function"
    ) {
      return;
    }
    if (!checkOpen()) return;
    watcher?.destroy();
    watcher = undefined;
    try {
      const nextWatcher = new CloseWatcherCtor();
      watcher = nextWatcher;
      nextWatcher.addEventListener(
        "close",
        () => {
          if (watcher === nextWatcher) {
            watcher = undefined;
          }
          if (checkOpen()) onClose("closewatcher");
        },
        { signal },
      );
    } catch {
      watcher = undefined;
    }
  };

  // Only arm immediately if the surface is already open so closed surfaces don't arm a dead watcher
  if (options.useCloseWatcher && checkOpen()) {
    arm();
  }

  const shouldListenEscape =
    options.listenEscapeFallback ?? !isNativeAutoOrHintPopover;
  let escapeEntry: ActiveEscapeEntry | null = null;

  if (shouldListenEscape) {
    escapeEntry = { element, checkOpen };
    activeEscapeWatchers.push(escapeEntry);
    const win = element.ownerDocument.defaultView ?? window;
    win.addEventListener(
      "keydown",
      (e) => {
        if (e.isComposing || e.keyCode === 229) return;
        if (e.key !== "Escape" || e.defaultPrevented || !checkOpen()) return;
        if (hasOpenNestedTopLayer(element)) return;
        if (hasOtherTopLayerAbove(element)) return;

        // Yield if a more recently registered open watcher should receive Escape first
        const myIndex = escapeEntry
          ? activeEscapeWatchers.indexOf(escapeEntry)
          : -1;
        for (let i = activeEscapeWatchers.length - 1; i > myIndex; i--) {
          const newer = activeEscapeWatchers[i];
          if (newer && newer.checkOpen()) {
            return;
          }
        }

        e.preventDefault();
        if (popoverAttr !== null) {
          closedByEscapePending = true;
          queueMicrotask(() => {
            closedByEscapePending = false;
          });
        }
        onClose("escape");
      },
      { signal },
    );
  }

  return {
    arm,
    dispose() {
      abort.abort();
      watcher?.destroy();
      watcher = undefined;
      if (escapeEntry) {
        const idx = activeEscapeWatchers.indexOf(escapeEntry);
        if (idx !== -1) activeEscapeWatchers.splice(idx, 1);
        escapeEntry = null;
      }
    },
  };
}

export interface InstallAdjustConfig {
  readonly min: number | (() => number);
  readonly max: number | (() => number);
  readonly endValue?: number | (() => number) | undefined;
  readonly step?: number | undefined;
  readonly coarseStep?: number | undefined;
  readonly label?: string | undefined;
  readonly directionElement?: HTMLElement | undefined;
  readonly preserveFocusOnPointerDown?: boolean | undefined;
  readonly rafCoalesce?: boolean | undefined;
  readonly getValue: () => number;
  readonly onChange: (
    nextValue: number,
    source: "pointer" | "keyboard",
  ) => void;
  readonly formatValueText?: ((val: number) => string) | undefined;
}

function getStepPrecision(step: number): number {
  if (!Number.isFinite(step) || Number.isInteger(step)) return 0;
  const str = step.toString().toLowerCase();
  if (str.includes("e-")) {
    const [mantissa, expPart] = str.split("e-");
    const exp = Number.parseInt(expPart ?? "0", 10);
    const frac = mantissa?.split(".")[1]?.length ?? 0;
    return exp + frac;
  }
  return str.split(".")[1]?.length ?? 0;
}

/**
 * Installs accessible `Adjust` pointer drag + keyboard stepping (`role="slider"`,
 * pointer capture, `touch-action: none`, `Arrow`/`Shift+Arrow`/`Home`/`End`, dynamic bounds,
 * fractional step precision, and RTL drag direction).
 *
 * WCAG 2.5.7 note: `installAdjust` provides pointer drag + keyboard stepping; callers aiming
 * for full WCAG 2.5.7 single-pointer parity should pair it with discrete step buttons or a
 * clickable track where dragging is not essential.
 */
export function installAdjust(
  element: HTMLElement,
  config: InstallAdjustConfig,
): { refresh(): void; dispose(): void } {
  const abort = new AbortController();
  const { signal } = abort;
  const step = config.step ?? 8;
  const coarseStep = config.coarseStep ?? step * 4;
  const isIntegerStep = Number.isInteger(step);
  const stepPrecision = getStepPrecision(step);
  const stepFactor = stepPrecision > 0 ? 10 ** stepPrecision : 1;

  const readMin = () =>
    typeof config.min === "function" ? config.min() : config.min;
  const readMax = () =>
    typeof config.max === "function" ? config.max() : config.max;
  const readEnd = () =>
    config.endValue === undefined
      ? readMax()
      : typeof config.endValue === "function"
        ? config.endValue()
        : config.endValue;

  const clamp = (v: number) => {
    const min = readMin();
    const max = readMax();
    const lo = Math.min(min, max);
    const hi = Math.max(min, max);
    return Math.max(lo, Math.min(hi, v));
  };

  const quantize = (v: number) => {
    if (isIntegerStep) return Math.round(v);
    return Math.round(v * stepFactor) / stepFactor;
  };

  const formatForAria = (v: number) => {
    if (!isIntegerStep) return Math.round(v * stepFactor) / stepFactor;
    return Number.isInteger(v) ? v : Math.round(v * 1e6) / 1e6;
  };

  element.setAttribute("role", "slider");
  const tag = element.tagName.toLowerCase();
  const isNativelyFocusable =
    tag === "button" ||
    tag === "input" ||
    tag === "select" ||
    tag === "textarea";
  if (!isNativelyFocusable && !element.hasAttribute("tabindex")) {
    element.setAttribute("tabindex", "0");
  }
  if (!element.hasAttribute("aria-orientation")) {
    element.setAttribute("aria-orientation", "horizontal");
  }
  if (config.label && !element.hasAttribute("aria-label")) {
    element.setAttribute("aria-label", config.label);
  }
  element.style.touchAction = "none";

  const syncAria = () => {
    const min = formatForAria(readMin());
    const max = formatForAria(readMax());
    const val = formatForAria(clamp(config.getValue()));
    element.setAttribute("aria-valuemin", String(min));
    element.setAttribute("aria-valuemax", String(max));
    element.setAttribute("aria-valuenow", String(val));
    element.setAttribute(
      "aria-valuetext",
      config.formatValueText ? config.formatValueText(val) : `${val}`,
    );
  };
  syncAria();

  let drag: {
    readonly id: number;
    readonly startX: number;
    readonly startVal: number;
    readonly sign: number;
  } | null = null;
  let scheduled = 0;
  let pendingPointerVal: number | null = null;

  const cancelPendingFrame = () => {
    if (scheduled) {
      cancelAnimationFrame(scheduled);
      scheduled = 0;
    }
    pendingPointerVal = null;
  };

  const flushPointer = () => {
    scheduled = 0;
    if (pendingPointerVal === null) return;
    const raw = pendingPointerVal;
    pendingPointerVal = null;
    // Clamp against live bounds at flush time (in case bounds shrank before rAF fired)
    const next = clamp(quantize(raw));
    config.onChange(next, "pointer");
    syncAria();
  };

  element.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || drag) return;
      const dirTarget = config.directionElement ?? element;
      const view = dirTarget.ownerDocument.defaultView;
      const sign =
        view && view.getComputedStyle(dirTarget).direction === "rtl" ? -1 : 1;
      drag = {
        id: e.pointerId,
        startX: e.clientX,
        startVal: config.getValue(),
        sign,
      };
      try {
        element.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore NotFoundError for synthetic or inactive pointer IDs
      }
      if (config.preserveFocusOnPointerDown) {
        e.preventDefault();
      }
    },
    { signal },
  );

  const applyDragEvent = (e: PointerEvent, immediate: boolean) => {
    if (!drag || e.pointerId !== drag.id) return;
    const rawNext = drag.startVal + (e.clientX - drag.startX) * drag.sign;
    const next = clamp(quantize(rawNext));
    if (config.rafCoalesce && !immediate) {
      pendingPointerVal = next;
      if (!scheduled) {
        scheduled = requestAnimationFrame(flushPointer);
      }
      return;
    }
    cancelPendingFrame();
    config.onChange(next, "pointer");
    syncAria();
  };

  element.addEventListener("pointermove", (e) => applyDragEvent(e, false), {
    signal,
  });

  element.addEventListener(
    "pointerup",
    (e) => {
      applyDragEvent(e, true);
      if (drag?.id === e.pointerId) drag = null;
    },
    { signal },
  );

  const clearDrag = (e: PointerEvent) => {
    if (drag?.id === e.pointerId) {
      drag = null;
      cancelPendingFrame();
    }
  };
  element.addEventListener("pointercancel", clearDrag, { signal });
  element.addEventListener("lostpointercapture", clearDrag, { signal });

  element.addEventListener(
    "keydown",
    (e) => {
      if (e.isComposing || e.keyCode === 229) return;
      const cur = config.getValue();
      const delta = e.shiftKey ? coarseStep : step;
      let next: number | null = null;
      if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
        next = clamp(quantize(cur - delta));
      } else if (e.key === "ArrowRight" || e.key === "ArrowUp") {
        next = clamp(quantize(cur + delta));
      } else if (e.key === "Home") {
        next = clamp(quantize(readMin()));
      } else if (e.key === "End") {
        next = clamp(quantize(readEnd()));
      }
      if (next === null) return;
      e.preventDefault();
      config.onChange(next, "keyboard");
      syncAria();
    },
    { signal },
  );

  return {
    refresh: syncAria,
    dispose: () => {
      abort.abort();
      cancelPendingFrame();
    },
  };
}

export interface InstallReorderConfig {
  readonly statusEl?: HTMLElement | null | undefined;
  readonly dragOnly?: boolean | undefined;
  readonly preserveBoundaryFocus?: boolean | undefined;
  readonly getLabel?: ((itemEl: HTMLElement) => string) | undefined;
  readonly onReorder?:
    | ((orderedItemIds: readonly string[], announcement: string) => void)
    | undefined;
}

/**
 * Installs Pillar 3 `Reorder` (`Q4`): pairs optional pointer-capture drag with discrete
 * `Move Up` / `Move Down` buttons, `moveBefore` DOM preservation, boundary focus handoff (`I6`),
 * and polite `StatusChannel` updates.
 */
export function installReorder(
  listEl: HTMLElement,
  config: InstallReorderConfig = {},
): { refresh(): void; dispose(): void } {
  const abort = new AbortController();
  const { signal } = abort;
  const dragOnly = Boolean(config.dragOnly);
  const preserveBoundary = config.preserveBoundaryFocus !== false;

  const getItems = () =>
    [...listEl.children].filter(
      (c): c is HTMLElement =>
        c instanceof HTMLElement && c.hasAttribute("data-reorder-item"),
    );

  const getItemLabel = (item: HTMLElement) =>
    config.getLabel?.(item) ??
    item.dataset.reorderLabel ??
    item.getAttribute("aria-label") ??
    item.id ??
    "Item";

  const syncButtons = () => {
    const items = getItems();
    items.forEach((item, idx) => {
      const upBtn = item.querySelector<HTMLButtonElement>("[data-reorder-up]");
      const downBtn = item.querySelector<HTMLButtonElement>(
        "[data-reorder-down]",
      );
      if (upBtn) {
        upBtn.hidden = dragOnly;
        upBtn.disabled = idx === 0;
      }
      if (downBtn) {
        downBtn.hidden = dragOnly;
        downBtn.disabled = idx === items.length - 1;
      }
      for (const handle of item.querySelectorAll<HTMLElement>(
        "[data-reorder-handle]",
      )) {
        handle.style.touchAction = "none";
      }
    });
  };

  const announce = (msg: string) => {
    if (config.statusEl) {
      config.statusEl.textContent = msg;
    }
  };

  const moveItemTo = (
    item: HTMLElement,
    targetIdx: number,
    focusIntent: "up" | "down" | null = null,
  ) => {
    const items = getItems();
    const curIdx = items.indexOf(item);
    if (
      curIdx === -1 ||
      targetIdx < 0 ||
      targetIdx >= items.length ||
      targetIdx === curIdx
    )
      return;

    const refNode =
      targetIdx > curIdx ? items[targetIdx]!.nextSibling : items[targetIdx]!;
    const activeBefore = listEl.ownerDocument
      .activeElement as HTMLElement | null;

    if (
      typeof (
        listEl as ParentNode & {
          moveBefore?: (node: Node, ref: Node | null) => void;
        }
      ).moveBefore === "function"
    ) {
      (
        listEl as ParentNode & {
          moveBefore: (node: Node, ref: Node | null) => void;
        }
      ).moveBefore(item, refNode);
    } else {
      listEl.insertBefore(item, refNode);
    }

    syncButtons();

    const newItems = getItems();
    const newIdx = newItems.indexOf(item);
    const upBtn = item.querySelector<HTMLButtonElement>("[data-reorder-up]");
    const downBtn = item.querySelector<HTMLButtonElement>(
      "[data-reorder-down]",
    );

    if (focusIntent === "up" && upBtn) {
      if (upBtn.disabled) {
        if (preserveBoundary && downBtn && !downBtn.disabled) {
          downBtn.focus({ preventScroll: true });
        } else {
          upBtn.blur();
          listEl.ownerDocument.body.focus?.();
        }
      } else {
        upBtn.focus({ preventScroll: true });
      }
    } else if (focusIntent === "down" && downBtn) {
      if (downBtn.disabled) {
        if (preserveBoundary && upBtn && !upBtn.disabled) {
          upBtn.focus({ preventScroll: true });
        } else {
          downBtn.blur();
          listEl.ownerDocument.body.focus?.();
        }
      } else {
        downBtn.focus({ preventScroll: true });
      }
    } else if (
      activeBefore &&
      item.contains(activeBefore) &&
      typeof activeBefore.focus === "function"
    ) {
      activeBefore.focus({ preventScroll: true });
    }

    const label = getItemLabel(item);
    const announcement = `Moved "${label}" to position ${newIdx + 1} of ${newItems.length}.`;
    announce(announcement);
    config.onReorder?.(
      newItems.map((el) => el.dataset.reorderId ?? el.id),
      announcement,
    );
  };

  listEl.addEventListener(
    "click",
    (e) => {
      const target = e.target instanceof Element ? e.target : null;
      const up = target?.closest("[data-reorder-up]");
      const down = target?.closest("[data-reorder-down]");
      if (!up && !down) return;
      const item = (up || down)!.closest<HTMLElement>("[data-reorder-item]");
      if (!item || !listEl.contains(item)) return;
      const items = getItems();
      const idx = items.indexOf(item);
      if (idx === -1) return;
      if (up) moveItemTo(item, idx - 1, "up");
      else moveItemTo(item, idx + 1, "down");
    },
    { signal },
  );

  let drag: {
    readonly item: HTMLElement;
    readonly pointerId: number;
    readonly handle: HTMLElement;
  } | null = null;

  listEl.addEventListener(
    "pointerdown",
    (e) => {
      if (e.button !== 0 || drag !== null) return;
      const target = e.target instanceof Element ? e.target : null;
      const handle = target?.closest<HTMLElement>("[data-reorder-handle]");
      const item = handle?.closest<HTMLElement>("[data-reorder-item]");
      if (!handle || !item || !listEl.contains(item)) return;
      handle.style.touchAction = "none";
      drag = { item, pointerId: e.pointerId, handle };
      try {
        handle.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore NotFoundError for synthetic or inactive pointer IDs
      }
    },
    { signal },
  );

  const applyPointerPosition = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointerId) return;
    const listRect = listEl.getBoundingClientRect();
    if (
      listRect.width > 0 &&
      (e.clientX < listRect.left - 80 || e.clientX > listRect.right + 80)
    ) {
      return;
    }
    const items = getItems();
    const curIdx = items.indexOf(drag.item);
    if (curIdx === -1 || items.length < 2) return;

    let targetIdx = curIdx;
    // Scan upward from index 0 to find topmost item crossed above its midpoint
    for (let i = 0; i < curIdx; i++) {
      const r = items[i]!.getBoundingClientRect();
      const midY = r.top + r.height / 2;
      if (e.clientY < midY - 4) {
        targetIdx = i;
        break;
      }
    }
    // Otherwise scan downward from last item to find bottommost item crossed below its midpoint
    if (targetIdx === curIdx) {
      for (let i = items.length - 1; i > curIdx; i--) {
        const r = items[i]!.getBoundingClientRect();
        const midY = r.top + r.height / 2;
        if (e.clientY > midY + 4) {
          targetIdx = i;
          break;
        }
      }
    }
    if (targetIdx !== curIdx) {
      moveItemTo(drag.item, targetIdx, null);
    }
  };

  listEl.addEventListener("pointermove", applyPointerPosition, { signal });

  listEl.addEventListener(
    "pointerup",
    (e) => {
      if (drag && e.pointerId === drag.pointerId) {
        applyPointerPosition(e);
        drag = null;
      }
    },
    { signal },
  );

  const endDrag = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.pointerId) drag = null;
  };
  listEl.addEventListener("pointercancel", endDrag, { signal });
  listEl.addEventListener("lostpointercapture", endDrag, { signal });

  syncButtons();

  return {
    refresh: syncButtons,
    dispose: () => abort.abort(),
  };
}
