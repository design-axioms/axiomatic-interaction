type FocusScene = "trigger" | "boundary";

let instanceCount = 0;

function describeFocusTarget(el: Element | null, scope?: HTMLElement): string {
  if (!el || el === document.body || el === document.documentElement) {
    return "document.body";
  }
  const tag = el.tagName.toLowerCase();
  if (
    tag === "button" ||
    tag === "a" ||
    tag === "input" ||
    tag === "select" ||
    tag === "textarea" ||
    (scope && scope.contains(el))
  ) {
    const raw = (el.textContent ?? "").replace(/\s+/g, " ").trim();
    if (raw) return raw.length > 32 ? `${raw.slice(0, 31)}\u2026` : raw;
  }
  return el.id ? `<${tag}#${el.id}>` : `<${tag}>`;
}

function moveNeighbour(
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
 * Interactive Proof 3.4: Focus Continuity & Reorder Boundary.
 * Scenario A: Trigger disappears on resize while a popover is open (invoker-only restore vs operation-specific fallback).
 * Scenario B: Reorder button reaches a list boundary (naive `disabled` vs move-the-neighbour + `aria-disabled="true"`).
 */
export class AxmFocusProof extends HTMLElement {
  #mounted = false;
  #onPageShow: (() => void) | null = null;

  connectedCallback(): void {
    if (this.#mounted) return;
    this.#mounted = true;

    const uid = `axm-focus-${++instanceCount}`;
    const radioName = `${uid}-scene`;
    const initialScene: FocusScene =
      this.getAttribute("scene") === "boundary" ? "boundary" : "trigger";

    const probPopoverId = `${uid}-prob-popover`;
    const solPopoverId = `${uid}-sol-popover`;

    this.classList.add(
      "axm-proof",
      "surface-page",
      "text-high",
      "border-decorative",
    );
    this.setAttribute("data-proof", "focus");

    this.innerHTML = `
      <div class="axm-proof-header">
        <p class="axm-proof-kicker text-subtle">Interactive Proof &middot; Focus Continuity &amp; Reorder Boundary</p>
        <h3 class="axm-proof-title">When the UI changes under focus</h3>
        <p class="axm-proof-lead text-strong">
          Native HTML gets you most of the way, but focus can still fall to <code>document.body</code>
          when a layout change hides a trigger or a reorder disables the button you just activated. Try both pairs below.
        </p>
      </div>

      <div class="axm-proof-conditions">
        <fieldset class="axm-radio-segmented">
          <legend class="axm-sr-only">Focus continuity scenario</legend>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="trigger" ${initialScene === "trigger" ? "checked" : ""} autocomplete="off" />
            <span>Trigger disappears on resize</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="boundary" ${initialScene === "boundary" ? "checked" : ""} autocomplete="off" />
            <span>Button disables at list boundary</span>
          </label>
        </fieldset>
      </div>

      <!-- Scenario A: Trigger disappears while popover is open -->
      <div class="axm-compare-grid" data-role="scene-trigger" ${initialScene !== "trigger" ? "hidden" : ""}>
        <article class="axm-compare-card surface-workspace text-high border-decorative axm-anchored-card" aria-labelledby="${uid}-trig-prob-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-trig-prob-title" class="axm-card-subhead">Problem: invoker-only restore</h4>
            <span class="axm-badge surface-page text-strong border-decorative" data-role="trig-prob-badge">Open More, then close</span>
          </div>
          <p class="axm-proof-desc text-strong">
            Open <strong>More</strong>, hide <strong>More</strong> inside the popover (simulating a responsive widen), then press
            <kbd class="axm-inline-kbd surface-card text-high border-interactive">Esc</kbd>
            or click <strong>Close</strong>. Restoring focus to the hidden trigger drops focus to <code>document.body</code>.
          </p>
          <div class="axm-anchor-row" data-role="trig-prob-row">
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-prob-session" aria-pressed="true">
              Session (active)
            </button>
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-prob-more" popovertarget="${probPopoverId}">
              More
            </button>
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-prob-widen" aria-pressed="false">
              Hide More (widen row)
            </button>
          </div>
          <div id="${probPopoverId}" class="axm-picker-popover surface-card text-high border-interactive" popover="auto" role="region" aria-label="Problem overflow menu">
            <p class="axm-proof-desc text-strong">
              Hide <strong>More</strong> while open, then press
              <kbd class="axm-inline-kbd surface-card text-high border-interactive">Esc</kbd>
              or click <strong>Close</strong>:
            </p>
            <div class="axm-popover-actions">
              <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="trig-prob-pop-hide" aria-pressed="false">
                Hide More (widen row)
              </button>
              <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="trig-prob-close">
                Close
              </button>
            </div>
          </div>
          <p class="axm-mono text-subtle" data-role="trig-prob-focus">activeElement: (waiting)</p>
        </article>

        <article class="axm-compare-card surface-workspace text-high border-decorative axm-anchored-card" aria-labelledby="${uid}-trig-sol-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-trig-sol-title" class="axm-card-subhead">Solution: operation-specific fallback</h4>
            <span class="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive" data-role="trig-sol-badge">Fallback ready</span>
          </div>
          <p class="axm-proof-desc text-strong">
            Same steps. When <strong>More</strong> is hidden on close, a 6-line <code>toggle</code> listener catches the stranded focus
            and lands it on <strong>Session</strong> without stealing focus from other light-dismiss targets.
          </p>
          <div class="axm-anchor-row" data-role="trig-sol-row">
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-sol-session" aria-pressed="true">
              Session (active)
            </button>
            <button type="button" class="axm-mini-btn surface-action text-high border-interactive" data-role="trig-sol-more" popovertarget="${solPopoverId}">
              More
            </button>
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-sol-widen" aria-pressed="false">
              Hide More (widen row)
            </button>
          </div>
          <div id="${solPopoverId}" class="axm-picker-popover surface-card text-high border-interactive" popover="auto" role="group" aria-label="Solution overflow menu">
            <p class="axm-proof-desc text-strong">
              Hide <strong>More</strong> while open, then press
              <kbd class="axm-inline-kbd surface-card text-high border-interactive">Esc</kbd>
              or click <strong>Close</strong>:
            </p>
            <div class="axm-popover-actions">
              <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="trig-sol-pop-hide" aria-pressed="false">
                Hide More (widen row)
              </button>
              <button type="button" class="axm-mini-btn surface-action text-high border-interactive" data-role="trig-sol-close" popovertarget="${solPopoverId}" popovertargetaction="hide" autofocus>
                Close
              </button>
            </div>
          </div>
          <p class="axm-mono text-subtle" data-role="trig-sol-focus">activeElement: (waiting)</p>
        </article>
      </div>

      <!-- Scenario B: Button disables when reaching list boundary -->
      <div class="axm-compare-grid" data-role="scene-boundary" ${initialScene !== "boundary" ? "hidden" : ""}>
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-bnd-prob-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-bnd-prob-title" class="axm-card-subhead">Problem: naive reorder</h4>
            <span class="axm-badge surface-page text-strong border-decorative" data-role="bnd-prob-badge">Click Move Up on row 2</span>
          </div>
          <p class="axm-proof-desc text-strong">
            Click <strong>Move Up</strong> on the second step. Moving to position 1 sets native <code>disabled</code> on that button,
            dropping focus straight to <code>document.body</code>.
          </p>
          <ol class="axm-queue-list" role="list" data-role="naive-list" aria-label="Naive remediation steps">
            <li class="axm-queue-item surface-card text-high border-decorative" data-naive-item="bound">
              <span>Bound query window to 15m</span>
              <div class="axm-queue-actions">
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-naive-up disabled aria-label="Move Up: Bound query window (naive)">
                  Move Up
                </button>
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-naive-down aria-label="Move Down: Bound query window (naive)">
                  Move Down
                </button>
              </div>
            </li>
            <li class="axm-queue-item surface-card text-high border-decorative" data-naive-item="index">
              <span>Verify index scan on iad1</span>
              <div class="axm-queue-actions">
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-naive-up aria-label="Move Up: Verify index scan (naive)">
                  Move Up
                </button>
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-naive-down disabled aria-label="Move Down: Verify index scan (naive)">
                  Move Down
                </button>
              </div>
            </li>
          </ol>
          <p class="axm-mono text-subtle" data-role="bnd-prob-focus">activeElement: (waiting)</p>
        </article>

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-bnd-sol-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-bnd-sol-title" class="axm-card-subhead">Solution: move neighbour + <code>aria-disabled</code></h4>
            <span class="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive" data-role="reorder-badge">Focus stays connected</span>
          </div>
          <p class="axm-proof-desc text-strong">
            Click <strong>Move Up</strong> on row 2. Moving the neighbour keeps the focused button mounted,
            while <code>aria-disabled="true"</code> keeps it focusable at the boundary.
          </p>
          <ol class="axm-queue-list" role="list" data-role="reorder-list" aria-label="Axiomatic remediation steps">
            <li class="axm-queue-item surface-card text-high border-decorative" data-reorder-item data-reorder-id="bound" data-reorder-label="Bound query window to 15m">
              <span>Bound query window to 15m</span>
              <div class="axm-queue-actions">
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-reorder-up aria-disabled="true" aria-label="Move Up: Bound query window">
                  Move Up
                </button>
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-reorder-down aria-disabled="false" aria-label="Move Down: Bound query window">
                  Move Down
                </button>
              </div>
            </li>
            <li class="axm-queue-item surface-card text-high border-decorative" data-reorder-item data-reorder-id="index" data-reorder-label="Verify index scan on iad1">
              <span>Verify index scan on iad1</span>
              <div class="axm-queue-actions">
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-reorder-up aria-disabled="false" aria-label="Move Up: Verify index scan">
                  Move Up
                </button>
                <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-reorder-down aria-disabled="true" aria-label="Move Down: Verify index scan">
                  Move Down
                </button>
              </div>
            </li>
          </ol>
          <p class="axm-mono text-subtle" data-role="reorder-status" role="status" aria-live="polite">
            Move an item with keyboard or mouse to see focus stay connected.
          </p>
        </article>
      </div>
    `;

    const role = <T extends HTMLElement>(name: string): T => {
      const el = this.querySelector<T>(`[data-role="${name}"]`);
      if (!el)
        throw new Error(`Missing [data-role="${name}"] in <axm-focus-proof>`);
      return el;
    };

    const BADGE_NEUTRAL =
      "axm-badge surface-page text-strong border-decorative";
    const BADGE_PASS =
      "axm-badge axm-badge-pass surface-card hue-success text-high border-interactive";
    const BADGE_FAIL =
      "axm-badge axm-badge-fail surface-card hue-error text-high border-interactive";

    const sceneRadios = [
      ...this.querySelectorAll<HTMLInputElement>(`input[name="${radioName}"]`),
    ];
    const sceneTrigger = role<HTMLDivElement>("scene-trigger");
    const sceneBoundary = role<HTMLDivElement>("scene-boundary");

    const setScene = (scene: FocusScene) => {
      for (const radio of sceneRadios) {
        radio.checked = radio.value === scene;
      }
      sceneTrigger.hidden = scene !== "trigger";
      sceneBoundary.hidden = scene !== "boundary";
    };

    for (const radio of sceneRadios) {
      radio.addEventListener("change", () => {
        if (radio.checked) setScene(radio.value as FocusScene);
      });
    }

    // Scenario A — Problem: invoker-only restore drops focus to body
    const trigProbMore = role<HTMLButtonElement>("trig-prob-more");
    const trigProbWiden = role<HTMLButtonElement>("trig-prob-widen");
    const trigProbPopHide = role<HTMLButtonElement>("trig-prob-pop-hide");
    const trigProbPopover = this.querySelector<HTMLDivElement>(
      `#${probPopoverId}`,
    )!;
    const trigProbClose = role<HTMLButtonElement>("trig-prob-close");
    const trigProbFocus = role<HTMLParagraphElement>("trig-prob-focus");
    const trigProbBadge = role<HTMLSpanElement>("trig-prob-badge");

    let probMoreHidden = false;
    const toggleProbMoreHidden = () => {
      probMoreHidden = !probMoreHidden;
      trigProbMore.hidden = probMoreHidden;
      trigProbWiden.setAttribute("aria-pressed", String(probMoreHidden));
      trigProbPopHide.setAttribute("aria-pressed", String(probMoreHidden));
    };

    trigProbWiden.addEventListener("mousedown", (e) => e.preventDefault());
    trigProbWiden.addEventListener("click", toggleProbMoreHidden);
    trigProbPopHide.addEventListener("click", toggleProbMoreHidden);
    trigProbClose.addEventListener("click", () =>
      trigProbPopover.hidePopover?.(),
    );
    trigProbPopover.addEventListener("toggle", (ev) => {
      const e = ev as ToggleEvent;
      if (e.newState === "open") {
        trigProbClose.focus({ preventScroll: true });
      } else if (e.newState === "closed") {
        trigProbMore.focus({ preventScroll: true });
        if (trigProbMore.hidden || document.activeElement !== trigProbMore) {
          (document.activeElement as HTMLElement | null)?.blur?.();
          document.body.focus?.();
        }
        const act = document.activeElement;
        const lost = !act || act === document.body;
        trigProbFocus.textContent = `activeElement: ${lost ? "document.body (LOST)" : "More"}`;
        trigProbBadge.className = lost ? BADGE_FAIL : BADGE_NEUTRAL;
        trigProbBadge.textContent = lost
          ? "Focus dropped to body"
          : "Returned to More (still visible)";
      }
    });

    // Scenario A — Solution: operation-specific continuation
    const trigSolSession = role<HTMLButtonElement>("trig-sol-session");
    const trigSolMore = role<HTMLButtonElement>("trig-sol-more");
    const trigSolWiden = role<HTMLButtonElement>("trig-sol-widen");
    const trigSolPopHide = role<HTMLButtonElement>("trig-sol-pop-hide");
    const trigSolPopover = this.querySelector<HTMLDivElement>(
      `#${solPopoverId}`,
    )!;
    const trigSolFocus = role<HTMLParagraphElement>("trig-sol-focus");
    const trigSolBadge = role<HTMLSpanElement>("trig-sol-badge");

    let solMoreHidden = false;
    const toggleSolMoreHidden = () => {
      solMoreHidden = !solMoreHidden;
      trigSolMore.hidden = solMoreHidden;
      trigSolWiden.setAttribute("aria-pressed", String(solMoreHidden));
      trigSolPopHide.setAttribute("aria-pressed", String(solMoreHidden));
    };

    trigSolWiden.addEventListener("mousedown", (e) => e.preventDefault());
    trigSolWiden.addEventListener("click", toggleSolMoreHidden);
    trigSolPopHide.addEventListener("click", toggleSolMoreHidden);
    trigSolMore.addEventListener("click", () => {
      trigSolMore.focus({ preventScroll: true });
    });
    trigSolPopover.addEventListener("toggle", (ev) => {
      const e = ev as ToggleEvent;
      if (e.newState !== "closed") return;
      const active = document.activeElement;
      const stranded =
        !active ||
        active === document.body ||
        active === document.documentElement ||
        trigSolPopover.contains(active);
      if (stranded) {
        (trigSolMore.hidden ? trigSolSession : trigSolMore).focus({
          preventScroll: true,
        });
      }
      const landed = document.activeElement;
      const label = describeFocusTarget(
        landed,
        trigSolSession.parentElement ?? undefined,
      );
      trigSolFocus.textContent = `activeElement: ${label}`;
      trigSolBadge.className = BADGE_PASS;
      trigSolBadge.textContent = `Focus -> ${label}`;
    });

    // Scenario B — Problem: naive reorder disables focused button
    const naiveList = role<HTMLOListElement>("naive-list");
    const bndProbFocus = role<HTMLParagraphElement>("bnd-prob-focus");
    const bndProbBadge = role<HTMLSpanElement>("bnd-prob-badge");

    const syncNaiveButtons = () => {
      const items = [
        ...naiveList.querySelectorAll<HTMLElement>("[data-naive-item]"),
      ];
      items.forEach((item, idx) => {
        const up = item.querySelector<HTMLButtonElement>("[data-naive-up]");
        const down = item.querySelector<HTMLButtonElement>("[data-naive-down]");
        if (up) up.disabled = idx === 0;
        if (down) down.disabled = idx === items.length - 1;
      });
    };

    naiveList.addEventListener("click", (e) => {
      const btn = (e.target as HTMLElement | null)?.closest<HTMLButtonElement>(
        "button",
      );
      if (!btn) return;
      const item = btn.closest<HTMLElement>("[data-naive-item]");
      if (!item) return;
      if (btn.hasAttribute("data-naive-up") && item.previousElementSibling) {
        naiveList.insertBefore(item, item.previousElementSibling);
      } else if (
        btn.hasAttribute("data-naive-down") &&
        item.nextElementSibling
      ) {
        naiveList.insertBefore(item.nextElementSibling, item);
      }
      syncNaiveButtons();
      requestAnimationFrame(() => {
        const act = document.activeElement;
        const lost = !act || act === document.body;
        bndProbFocus.textContent = `activeElement: ${lost ? "document.body (LOST)" : describeFocusTarget(act, naiveList)}`;
        bndProbBadge.className = lost ? BADGE_FAIL : BADGE_NEUTRAL;
        bndProbBadge.textContent = lost
          ? "Focus dropped to body"
          : "Still focused";
      });
    });

    // Scenario B — Solution: move-the-neighbour + aria-disabled="true"
    const reorderList = role<HTMLOListElement>("reorder-list");
    const reorderStatus = role<HTMLParagraphElement>("reorder-status");
    const reorderBadge = role<HTMLSpanElement>("reorder-badge");

    const syncReorderBoundaries = () => {
      const items = [
        ...reorderList.querySelectorAll<HTMLElement>("[data-reorder-item]"),
      ];
      items.forEach((item, idx) => {
        item
          .querySelector<HTMLButtonElement>("[data-reorder-up]")
          ?.setAttribute("aria-disabled", String(idx === 0));
        item
          .querySelector<HTMLButtonElement>("[data-reorder-down]")
          ?.setAttribute("aria-disabled", String(idx === items.length - 1));
      });
    };

    reorderList.addEventListener("click", (event) => {
      const btn = (event.target as Element | null)?.closest<HTMLButtonElement>(
        "[data-reorder-up], [data-reorder-down]",
      );
      const item = btn?.closest<HTMLElement>("[data-reorder-item]");
      if (!btn || !item || item.parentElement !== reorderList) return;
      btn.focus({ preventScroll: true });

      const label = item.dataset.reorderLabel ?? "Step";
      if (btn.hasAttribute("data-reorder-up")) {
        const prev = item.previousElementSibling;
        if (!prev) {
          reorderStatus.textContent = `${label} is already first.`;
          reorderBadge.className = BADGE_PASS;
          reorderBadge.textContent = "Already first · focus kept";
          return;
        }
        moveNeighbour(reorderList, prev, item.nextElementSibling);
      } else {
        const next = item.nextElementSibling;
        if (!next) {
          reorderStatus.textContent = `${label} is already last.`;
          reorderBadge.className = BADGE_PASS;
          reorderBadge.textContent = "Already last · focus kept";
          return;
        }
        moveNeighbour(reorderList, next, item);
      }

      syncReorderBoundaries();
      const items = [
        ...reorderList.querySelectorAll<HTMLElement>("[data-reorder-item]"),
      ];
      const pos = items.indexOf(item) + 1;
      reorderStatus.textContent = `Moved "${label}" to position ${pos} of ${items.length}.`;
      const act = document.activeElement;
      const kept = Boolean(act && reorderList.contains(act));
      reorderBadge.className = kept ? BADGE_PASS : BADGE_FAIL;
      reorderBadge.textContent = kept
        ? `Focus kept on ${describeFocusTarget(act, reorderList)}`
        : `Focus -> ${describeFocusTarget(act)}`;
    });

    this.#onPageShow = () => {
      const checked = sceneRadios.find((r) => r.checked);
      if (checked) setScene(checked.value as FocusScene);
    };
    window.addEventListener("pageshow", this.#onPageShow);
  }

  disconnectedCallback(): void {
    if (this.#onPageShow) {
      window.removeEventListener("pageshow", this.#onPageShow);
      this.#onPageShow = null;
    }
  }
}
