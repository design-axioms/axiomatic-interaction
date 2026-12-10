import { setRichText } from "./rich-text.ts";

type ExploreMode = "mouse" | "keyboard" | "controller";
const ENV_NAMES = ["Production", "Staging", "Preview"] as const;
type EnvName = (typeof ENV_NAMES)[number];

let instanceCount = 0;

/**
 * Interactive Proof 3.3: Exploring should not commit.
 * Compares switching state on `focus` against switching only on explicit activation
 * across Mouse, Keyboard, and D-pad / Controller traversal.
 */
export class AxmExploreProof extends HTMLElement {
  #mounted = false;
  #onPageShow: (() => void) | null = null;

  connectedCallback(): void {
    if (this.#mounted) return;
    this.#mounted = true;

    const uid = `axm-explore-${++instanceCount}`;
    const radioName = `${uid}-mode`;

    this.classList.add(
      "axm-proof",
      "surface-page",
      "text-high",
      "border-decorative",
    );
    this.setAttribute("data-proof", "explore");

    this.innerHTML = `
      <div class="axm-proof-header">
        <p class="axm-proof-kicker text-subtle">Interactive Proof &middot; Exploration vs. Commitment</p>
        <h3 class="axm-proof-title">Exploring should not commit</h3>
        <p class="axm-proof-lead text-strong">
          With a mouse, your eyes scan a list for free and only a click commits.
          With a keyboard, screen reader, D-pad, or Switch Control, moving focus is how you look around.
        </p>
      </div>

      <div class="axm-proof-conditions">
        <fieldset class="axm-radio-segmented">
          <legend class="axm-sr-only">Browsing modality</legend>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="mouse" checked autocomplete="off" />
            <span>Mouse</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="keyboard" autocomplete="off" />
            <span>Keyboard</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="controller" autocomplete="off" />
            <span>D-pad / Controller</span>
          </label>
        </fieldset>

        <span class="axm-proof-desc text-subtle" data-role="hint"></span>

        <div class="axm-platform-pad" data-role="kbd-controls" hidden>
          <div class="axm-dpad-cluster surface-card border-interactive" role="group" aria-label="Keyboard Tab focus controls">
            <button type="button" class="axm-tab-btn text-high" data-role="tab-prev" aria-label="Shift+Tab (previous option)" title="Shift+Tab">
              <svg class="axm-hw-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2.5 3.5V12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                <path d="M9.5 4.5L5.5 8L9.5 11.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M6 8H13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              </svg>
              <span>Tab</span>
            </button>
            <button type="button" class="axm-tab-btn text-high border-decorative" data-role="tab-next" aria-label="Tab (next option)" title="Tab">
              <span>Tab</span>
              <svg class="axm-hw-icon" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M2.5 8H10" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
                <path d="M6.5 4.5L10.5 8L6.5 11.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M13.5 3.5V12.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
              </svg>
            </button>
          </div>
          <button type="button" class="axm-hw-btn surface-action text-high border-interactive" data-role="enter-btn">
            <kbd class="axm-keycap-face surface-card text-high border-interactive" aria-hidden="true">Enter</kbd>
            <span>Commit</span>
          </button>
          <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="kbd-reset">
            Reset
          </button>
        </div>

        <div class="axm-platform-pad" data-role="ctrl-controls" hidden>
          <div class="axm-dpad-cluster surface-card border-interactive" role="group" aria-label="Directional D-pad focus controls">
            <button type="button" class="axm-tab-btn text-high" data-role="dpad-prev" aria-label="D-pad Up (previous option)" title="D-pad Up / Arrow Up">
              <svg class="axm-dpad-glyph" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M7 3.2C7 2.26 7.76 1.5 8.7 1.5H11.3C12.24 1.5 13 2.26 13 3.2V7H16.8C17.74 7 18.5 7.76 18.5 8.7V11.3C18.5 12.24 17.74 13 16.8 13H13V16.8C13 17.74 12.24 18.5 11.3 18.5H8.7C7.76 18.5 7 17.74 7 16.8V13H3.2C2.26 13 1.5 12.24 1.5 11.3V8.7C1.5 7.76 2.26 7 3.2 7H7V3.2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.1" />
                <path d="M7 3.2C7 2.26 7.76 1.5 8.7 1.5H11.3C12.24 1.5 13 2.26 13 3.2V8.2H7V3.2Z" fill="currentColor" />
                <path d="M10 3.3L11.7 6H8.3L10 3.3Z" class="axm-dpad-pip" />
              </svg>
              <span>Up</span>
            </button>
            <button type="button" class="axm-tab-btn text-high border-decorative" data-role="dpad-next" aria-label="D-pad Down (next option)" title="D-pad Down / Arrow Down">
              <svg class="axm-dpad-glyph" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M7 3.2C7 2.26 7.76 1.5 8.7 1.5H11.3C12.24 1.5 13 2.26 13 3.2V7H16.8C17.74 7 18.5 7.76 18.5 8.7V11.3C18.5 12.24 17.74 13 16.8 13H13V16.8C13 17.74 12.24 18.5 11.3 18.5H8.7C7.76 18.5 7 17.74 7 16.8V13H3.2C2.26 13 1.5 12.24 1.5 11.3V8.7C1.5 7.76 2.26 7 3.2 7H7V3.2Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-opacity="0.45" stroke-width="1.1" />
                <path d="M7 11.8H13V16.8C13 17.74 12.24 18.5 11.3 18.5H8.7C7.76 18.5 7 17.74 7 16.8V11.8Z" fill="currentColor" />
                <path d="M10 16.7L8.3 14H11.7L10 16.7Z" class="axm-dpad-pip" />
              </svg>
              <span>Down</span>
            </button>
          </div>
          <button type="button" class="axm-hw-btn surface-action text-high border-interactive" data-role="commit-btn">
            <span class="axm-xbox-a-cap" aria-hidden="true">A</span>
            <span>Commit</span>
          </button>
          <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="ctrl-reset">
            Reset
          </button>
        </div>
      </div>

      <div class="axm-compare-grid">
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-prob-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-prob-title" class="axm-card-subhead">Problem: switches on <code>focus</code></h4>
            <span class="axm-badge surface-page text-strong border-decorative" data-role="prob-badge">Same on mouse</span>
          </div>
          <div class="axm-env-card surface-card text-high border-decorative">
            <div class="axm-compare-row">
              <span class="axm-eyebrow text-subtle">Query target</span>
              <span class="axm-mono" data-role="prob-active">Active: Production</span>
            </div>
            <div class="axm-env-list" data-role="prob-list" role="group" aria-label="Problem environment switcher">
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Production" aria-pressed="true">
                <span>Production</span>
                <span class="axm-mono text-subtle">iad1 &middot; live</span>
              </button>
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Staging" aria-pressed="false">
                <span>Staging</span>
                <span class="axm-mono text-subtle">iad1 &middot; pre-release</span>
              </button>
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Preview" aria-pressed="false">
                <span>Preview</span>
                <span class="axm-mono text-subtle">pr-412 &middot; branch</span>
              </button>
            </div>
          </div>
          <p class="axm-mod-caption text-strong" data-role="prob-caption"></p>
        </article>

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-sol-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-sol-title" class="axm-card-subhead">Solution: switches on activation</h4>
            <span class="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive" data-role="sol-badge">Same on mouse</span>
          </div>
          <div class="axm-env-card surface-card text-high border-decorative">
            <div class="axm-compare-row">
              <span class="axm-eyebrow text-subtle">Query target</span>
              <span class="axm-mono" data-role="sol-active">Active: Production</span>
            </div>
            <div class="axm-env-list" data-role="sol-list" role="group" aria-label="Solution environment switcher">
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Production" aria-pressed="true">
                <span>Production</span>
                <span class="axm-mono text-subtle">iad1 &middot; live</span>
              </button>
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Staging" aria-pressed="false">
                <span>Staging</span>
                <span class="axm-mono text-subtle">iad1 &middot; pre-release</span>
              </button>
              <button type="button" class="axm-env-opt surface-workspace text-high border-interactive" data-env="Preview" aria-pressed="false">
                <span>Preview</span>
                <span class="axm-mono text-subtle">pr-412 &middot; branch</span>
              </button>
            </div>
          </div>
          <p class="axm-mod-caption text-strong" data-role="sol-caption"></p>
        </article>
      </div>
    `;

    const role = <T extends HTMLElement>(name: string): T => {
      const el = this.querySelector<T>(`[data-role="${name}"]`);
      if (!el)
        throw new Error(`Missing [data-role="${name}"] in <axm-explore-proof>`);
      return el;
    };

    const modeRadios = [
      ...this.querySelectorAll<HTMLInputElement>(`input[name="${radioName}"]`),
    ];
    const hintEl = role<HTMLSpanElement>("hint");
    const kbdControls = role<HTMLDivElement>("kbd-controls");
    const ctrlControls = role<HTMLDivElement>("ctrl-controls");
    const tabPrevBtn = role<HTMLButtonElement>("tab-prev");
    const tabNextBtn = role<HTMLButtonElement>("tab-next");
    const enterBtn = role<HTMLButtonElement>("enter-btn");
    const kbdResetBtn = role<HTMLButtonElement>("kbd-reset");
    const dpadPrevBtn = role<HTMLButtonElement>("dpad-prev");
    const dpadNextBtn = role<HTMLButtonElement>("dpad-next");
    const commitBtn = role<HTMLButtonElement>("commit-btn");
    const ctrlResetBtn = role<HTMLButtonElement>("ctrl-reset");

    const probBadge = role<HTMLSpanElement>("prob-badge");
    const probActive = role<HTMLSpanElement>("prob-active");
    const probList = role<HTMLDivElement>("prob-list");
    const probCaption = role<HTMLParagraphElement>("prob-caption");

    const solBadge = role<HTMLSpanElement>("sol-badge");
    const solActive = role<HTMLSpanElement>("sol-active");
    const solList = role<HTMLDivElement>("sol-list");
    const solCaption = role<HTMLParagraphElement>("sol-caption");

    const probEnvBtns = [
      ...probList.querySelectorAll<HTMLButtonElement>("[data-env]"),
    ];
    const solEnvBtns = [
      ...solList.querySelectorAll<HTMLButtonElement>("[data-env]"),
    ];

    const BADGE_NEUTRAL =
      "axm-badge surface-page text-strong border-decorative";
    const BADGE_PASS =
      "axm-badge axm-badge-pass surface-card hue-success text-high border-interactive";
    const BADGE_FAIL =
      "axm-badge axm-badge-fail surface-card hue-error text-high border-interactive";

    let exploreMode: ExploreMode = "mouse";
    let scanFocusIdx = 0;
    let probSelectedEnv: EnvName = "Production";
    let solSelectedEnv: EnvName = "Production";
    let probUnintendedCount = 0;
    let solCommittedExplicit = false;

    const render = () => {
      for (const radio of modeRadios) {
        radio.checked = radio.value === exploreMode;
      }
      hintEl.hidden = exploreMode !== "mouse";
      kbdControls.hidden = exploreMode !== "keyboard";
      ctrlControls.hidden = exploreMode !== "controller";

      probActive.textContent = `Active: ${probSelectedEnv}`;
      solActive.textContent = `Active: ${solSelectedEnv}`;

      const isScanning = exploreMode !== "mouse";
      probEnvBtns.forEach((btn, idx) => {
        const env = btn.dataset.env as EnvName;
        btn.setAttribute("aria-pressed", String(env === probSelectedEnv));
        btn.dataset.scanFocus = String(isScanning && idx === scanFocusIdx);
      });
      solEnvBtns.forEach((btn, idx) => {
        const env = btn.dataset.env as EnvName;
        btn.setAttribute("aria-pressed", String(env === solSelectedEnv));
        btn.dataset.scanFocus = String(isScanning && idx === scanFocusIdx);
      });

      if (exploreMode === "mouse") {
        hintEl.textContent =
          "Both cards behave identically with a mouse — try Keyboard or D-pad / Controller to see them diverge.";
        probBadge.className = BADGE_NEUTRAL;
        probBadge.textContent =
          probSelectedEnv === "Production"
            ? "Same on mouse"
            : `Same on mouse · ${probSelectedEnv}`;
        solBadge.className = BADGE_PASS;
        solBadge.textContent =
          solSelectedEnv === "Production"
            ? "Same on mouse"
            : `Same on mouse · ${solSelectedEnv}`;
        setRichText(
          probCaption,
          "Behaves identically with a mouse: moving the pointer over Staging never fires `focus`, so clicking Preview hides the bug.",
        );
        setRichText(
          solCaption,
          "Behaves identically with a mouse, because switching waits for explicit activation (`click`, [[Enter]], [[A]]) — never `focus`.",
        );
        return;
      }

      const focusedName = ENV_NAMES[scanFocusIdx]!;
      const commitKey = exploreMode === "keyboard" ? "[[Enter]]" : "[[A]]";
      const moveHint =
        exploreMode === "keyboard"
          ? "Step with [[Tab]] / [[Shift+Tab]]: moving focus immediately mutates the active query target."
          : "Step with D-pad Up / Down: moving focus immediately mutates the active query target.";

      if (probUnintendedCount > 0) {
        probBadge.className = BADGE_FAIL;
        probBadge.textContent = `${probUnintendedCount} unintended switch${probUnintendedCount === 1 ? "" : "es"}`;
      } else {
        probBadge.className = BADGE_NEUTRAL;
        probBadge.textContent = "Step focus to reach Preview";
      }

      solBadge.className = BADGE_PASS;
      solBadge.textContent = solCommittedExplicit
        ? `Committed ${solSelectedEnv} explicitly`
        : `0 unintended switches · viewing ${focusedName}`;

      setRichText(
        probCaption,
        probUnintendedCount > 0
          ? `Stepping focus across options fired ${probUnintendedCount} live environment switch${probUnintendedCount === 1 ? "" : "es"} before you ever pressed ${commitKey}.`
          : moveHint,
      );
      setRichText(
        solCaption,
        solCommittedExplicit
          ? `Browsing left the active target untouched until you explicitly committed ${solSelectedEnv}.`
          : `Focus moved to ${focusedName} while Active stays ${solSelectedEnv}. Press ${commitKey} to commit it.`,
      );
    };

    const reset = () => {
      scanFocusIdx = 0;
      probSelectedEnv = "Production";
      solSelectedEnv = "Production";
      probUnintendedCount = 0;
      solCommittedExplicit = false;
      render();
    };

    const step = (delta: number) => {
      scanFocusIdx =
        (scanFocusIdx + delta + ENV_NAMES.length) % ENV_NAMES.length;
      const nextEnv = ENV_NAMES[scanFocusIdx]!;
      if (nextEnv !== probSelectedEnv) {
        probSelectedEnv = nextEnv;
        probUnintendedCount += 1;
      }
      solCommittedExplicit = false;
      render();
    };

    const commit = () => {
      const targetEnv = ENV_NAMES[scanFocusIdx]!;
      probSelectedEnv = targetEnv;
      solSelectedEnv = targetEnv;
      solCommittedExplicit = true;
      render();
    };

    for (const radio of modeRadios) {
      radio.addEventListener("change", () => {
        if (radio.checked) {
          exploreMode = radio.value as ExploreMode;
          reset();
        }
      });
    }

    tabPrevBtn.addEventListener("click", () => step(-1));
    tabNextBtn.addEventListener("click", () => step(1));
    enterBtn.addEventListener("click", commit);
    kbdResetBtn.addEventListener("click", reset);

    dpadPrevBtn.addEventListener("click", () => step(-1));
    dpadNextBtn.addEventListener("click", () => step(1));
    commitBtn.addEventListener("click", commit);
    ctrlResetBtn.addEventListener("click", reset);

    probEnvBtns.forEach((btn, idx) => {
      btn.addEventListener("focus", () => {
        if (exploreMode === "mouse") return;
        const env = btn.dataset.env as EnvName;
        scanFocusIdx = idx;
        if (env !== probSelectedEnv) {
          probSelectedEnv = env;
          probUnintendedCount += 1;
        }
        render();
      });
      btn.addEventListener("click", () => {
        probSelectedEnv = btn.dataset.env as EnvName;
        scanFocusIdx = idx;
        render();
      });
    });

    solEnvBtns.forEach((btn, idx) => {
      btn.addEventListener("focus", () => {
        if (exploreMode === "mouse") return;
        scanFocusIdx = idx;
        solCommittedExplicit = false;
        render();
      });
      btn.addEventListener("click", () => {
        solSelectedEnv = btn.dataset.env as EnvName;
        scanFocusIdx = idx;
        solCommittedExplicit = true;
        render();
      });
    });

    this.#onPageShow = () => {
      const checked = modeRadios.find((r) => r.checked);
      if (checked) {
        exploreMode = checked.value as ExploreMode;
        reset();
      }
    };
    window.addEventListener("pageshow", this.#onPageShow);

    reset();
  }

  disconnectedCallback(): void {
    if (this.#onPageShow) {
      window.removeEventListener("pageshow", this.#onPageShow);
      this.#onPageShow = null;
    }
  }
}
