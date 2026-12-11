import { setRichText } from "./rich-text.ts";

type DismissMode = "desktop" | "ime" | "platform";

let instanceCount = 0;

/**
 * Interactive Proof 3.2: "Dismiss" is not the Escape key.
 * Compares raw `keydown === "Escape"` against native `<dialog>` / `popover="auto"` / `CloseRequest`
 * across Desktop Escape, CJK IME composition, and Android Back / Xbox B / VoiceOver Z-scrub.
 */
export class AxmDismissProof extends HTMLElement {
  #mounted = false;
  #onPageShow: (() => void) | null = null;

  connectedCallback(): void {
    if (this.#mounted) return;
    this.#mounted = true;

    const uid = `axm-dismiss-${++instanceCount}`;
    const radioName = `${uid}-mode`;

    this.classList.add(
      "axm-proof",
      "surface-page",
      "text-high",
      "border-decorative",
    );
    this.setAttribute("data-proof", "dismiss");

    this.innerHTML = `
      <div class="axm-proof-header">
        <p class="axm-proof-kicker text-subtle">Interactive Proof &middot; CloseRequest &amp; IME</p>
        <h3 class="axm-proof-title">&ldquo;Dismiss&rdquo; is not the Escape key</h3>
        <p class="axm-proof-lead text-strong">
          Listening for <code>keydown === "Escape"</code> works on an English desktop keyboard &mdash;
          until someone cancels a Japanese or Chinese IME candidate, or uses Android Back,
          <span class="axm-nowrap">Xbox&nbsp;<kbd class="axm-inline-kbd surface-card text-high border-interactive">B</kbd>,</span>
          or a VoiceOver scrub gesture. Try each scenario below.
        </p>
      </div>

      <div class="axm-proof-conditions">
        <fieldset class="axm-radio-segmented">
          <legend class="axm-sr-only">Dismissal scenario</legend>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="desktop" checked autocomplete="off" />
            <span>Desktop Escape</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="ime" autocomplete="off" />
            <span>Typing with IME (CJK)</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${radioName}" value="platform" autocomplete="off" />
            <span>Android Back / Xbox B / VoiceOver</span>
          </label>
        </fieldset>

        <div class="axm-platform-pad" data-role="action-bar">
          <button type="button" class="axm-hw-btn surface-card text-high border-interactive" data-role="esc-btn">
            <kbd class="axm-keycap-face surface-workspace text-high border-interactive" aria-hidden="true">Esc</kbd>
            <span data-role="esc-label">Dismiss</span>
          </button>

          <div class="axm-platform-gestures" data-role="platform-btns" hidden>
            <button type="button" class="axm-hw-btn surface-card text-high border-interactive" data-close-channel="Android Back">
              <svg class="axm-hw-icon" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M2.5 3.5V14.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.45" />
                <path d="M12 5L7 9L12 13" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                <path d="M7.5 9H15.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-dasharray="2 2" />
              </svg>
              <span>Android Back</span>
            </button>
            <button type="button" class="axm-hw-btn surface-card text-high border-interactive" data-close-channel="Xbox B">
              <span class="axm-xbox-b-cap" aria-hidden="true">B</span>
              <span>Xbox B</span>
            </button>
            <button type="button" class="axm-hw-btn surface-card text-high border-interactive" data-close-channel="VoiceOver scrub">
              <svg class="axm-hw-icon" viewBox="0 0 18 18" fill="none" aria-hidden="true">
                <path d="M3 4.5H14.5L4 13.5H15" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="15" cy="13.5" r="1.4" fill="currentColor" />
              </svg>
              <span>VoiceOver Z-scrub</span>
            </button>
          </div>

          <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="reset-btn">
            Reopen
          </button>
        </div>
      </div>

      <div class="axm-compare-grid">
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-prob-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-prob-title" class="axm-card-subhead">Problem: raw <code>keydown === "Escape"</code></h4>
            <span class="axm-badge surface-page text-strong border-decorative" data-role="prob-badge">Dialog open</span>
          </div>
          <div class="axm-dismiss-stage surface-card text-high border-decorative">
            <div class="axm-dismiss-dialog" data-role="prob-dialog">
              <div class="axm-compare-row">
                <strong style="font-size: 0.88rem">Investigation notes</strong>
                <span class="axm-mono text-subtle">custom &lt;div&gt;</span>
              </div>
              <div class="axm-ime-field surface-page text-high border-interactive">
                <span>Bound query window to 15m</span>
                <span class="axm-ime-comp" data-role="prob-ime" hidden>
                  <span class="axm-ime-underline">&#12395;&#12411;&#12435;&#12372;</span>
                  <span class="axm-ime-cand surface-workspace text-high border-interactive">1. &#26085;&#26412;&#35486; &nbsp; 2. &#12491;&#12507;&#12531;&#12468;</span>
                </span>
              </div>
            </div>
            <p class="axm-dismiss-closed-msg text-subtle" data-role="prob-closed" hidden></p>
          </div>
          <p class="axm-mod-caption text-strong" data-role="prob-caption"></p>
        </article>

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${uid}-sol-title">
          <div class="axm-compare-head">
            <h4 id="${uid}-sol-title" class="axm-card-subhead">Solution: native <code>&lt;dialog&gt;</code> / <code>CloseRequest</code></h4>
            <span class="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive" data-role="sol-badge">Dialog open</span>
          </div>
          <div class="axm-dismiss-stage surface-card text-high border-decorative">
            <div class="axm-dismiss-dialog" data-role="sol-dialog">
              <div class="axm-compare-row">
                <strong style="font-size: 0.88rem">Investigation notes</strong>
                <span class="axm-mono text-subtle">&lt;dialog&gt; / CloseRequest</span>
              </div>
              <div class="axm-ime-field surface-page text-high border-interactive">
                <span>Bound query window to 15m</span>
                <span class="axm-ime-comp" data-role="sol-ime" hidden>
                  <span class="axm-ime-underline">&#12395;&#12411;&#12435;&#12372;</span>
                  <span class="axm-ime-cand surface-workspace text-high border-interactive">1. &#26085;&#26412;&#35486; &nbsp; 2. &#12491;&#12507;&#12531;&#12468;</span>
                </span>
              </div>
            </div>
            <p class="axm-dismiss-closed-msg text-subtle" data-role="sol-closed" hidden></p>
          </div>
          <p class="axm-mod-caption text-strong" data-role="sol-caption"></p>
        </article>
      </div>
    `;

    const role = <T extends HTMLElement>(name: string): T => {
      const el = this.querySelector<T>(`[data-role="${name}"]`);
      if (!el)
        throw new Error(`Missing [data-role="${name}"] in <axm-dismiss-proof>`);
      return el;
    };

    const modeRadios = [
      ...this.querySelectorAll<HTMLInputElement>(`input[name="${radioName}"]`),
    ];
    const escBtn = role<HTMLButtonElement>("esc-btn");
    const escLabel = role<HTMLSpanElement>("esc-label");
    const platformBtnsWrap = role<HTMLDivElement>("platform-btns");
    const platformBtns = [
      ...platformBtnsWrap.querySelectorAll<HTMLButtonElement>(
        "[data-close-channel]",
      ),
    ];
    const resetBtn = role<HTMLButtonElement>("reset-btn");

    const probBadge = role<HTMLSpanElement>("prob-badge");
    const probDialog = role<HTMLDivElement>("prob-dialog");
    const probIme = role<HTMLSpanElement>("prob-ime");
    const probClosed = role<HTMLParagraphElement>("prob-closed");
    const probCaption = role<HTMLParagraphElement>("prob-caption");

    const solBadge = role<HTMLSpanElement>("sol-badge");
    const solDialog = role<HTMLDivElement>("sol-dialog");
    const solIme = role<HTMLSpanElement>("sol-ime");
    const solClosed = role<HTMLParagraphElement>("sol-closed");
    const solCaption = role<HTMLParagraphElement>("sol-caption");

    const BADGE_NEUTRAL =
      "axm-badge surface-page text-strong border-decorative";
    const BADGE_PASS =
      "axm-badge axm-badge-pass surface-card hue-success text-high border-interactive";
    const BADGE_FAIL =
      "axm-badge axm-badge-fail surface-card hue-error text-high border-interactive";

    let dismissMode: DismissMode = "desktop";
    let probOpen = true;
    let solOpen = true;
    let solComposing = false;
    let lastPlatformChannel = "Android Back";

    const render = (phase: "initial" | "fired") => {
      for (const radio of modeRadios) {
        radio.checked = radio.value === dismissMode;
      }

      escBtn.hidden = dismissMode === "platform";
      platformBtnsWrap.hidden = dismissMode !== "platform";

      probDialog.hidden = !probOpen;
      probClosed.hidden = probOpen;
      probIme.hidden = !(probOpen && dismissMode === "ime");

      solDialog.hidden = !solOpen;
      solClosed.hidden = solOpen;
      solIme.hidden = !(solOpen && solComposing);

      if (dismissMode === "desktop") {
        escLabel.textContent = "Dismiss";
        if (phase === "initial") {
          probBadge.className = BADGE_NEUTRAL;
          probBadge.textContent = "Dialog open";
          solBadge.className = BADGE_PASS;
          solBadge.textContent = "Dialog open";
          setRichText(
            probCaption,
            'Raw `keydown === "Escape"` closes the custom `<div>` cleanly on a US desktop keyboard.',
          );
          setRichText(
            solCaption,
            'Native `<dialog>` and `popover="auto"` also close cleanly when you press [[Esc]] — with zero custom `Escape` listener.',
          );
        } else {
          probBadge.className = BADGE_NEUTRAL;
          probBadge.textContent = "Closed on Escape";
          setRichText(
            probClosed,
            "Dialog closed — works on an English desktop keyboard.",
          );
          solBadge.className = BADGE_PASS;
          solBadge.textContent = "Closed cleanly";
          setRichText(solClosed, "Dialog closed via native `CloseRequest`.");
        }
        return;
      }

      if (dismissMode === "ime") {
        escLabel.textContent = solComposing
          ? "Cancel 日本語 menu"
          : "Dismiss dialog";

        if (phase === "initial") {
          probBadge.className = BADGE_NEUTRAL;
          probBadge.textContent = "Composing にほんご";
          solBadge.className = BADGE_PASS;
          solBadge.textContent = "Composing にほんご";
          setRichText(
            probCaption,
            "Pressing [[Esc]] here is meant to dismiss the 日本語 IME candidate menu — not close the dialog.",
          );
          setRichText(
            solCaption,
            "Native `<dialog>` (and any handler checking `e.isComposing`) lets the browser cancel the IME candidate menu first without closing the dialog.",
          );
        } else {
          if (!probOpen) {
            probBadge.className = BADGE_FAIL;
            probBadge.textContent = "Dialog closed · draft lost";
            setRichText(
              probClosed,
              'Raw `keydown === "Escape"` ignored `e.isComposing`, closed the dialog, and wiped the note.',
            );
          }
          if (solOpen && !solComposing) {
            solBadge.className = BADGE_PASS;
            solBadge.textContent = "IME canceled · draft kept";
            setRichText(
              solCaption,
              "First [[Esc]] canceled only the IME composition. Press [[Esc]] a second time to dismiss the dialog.",
            );
          } else if (!solOpen) {
            solBadge.className = BADGE_PASS;
            solBadge.textContent = "Closed on 2nd Escape";
            setRichText(
              solClosed,
              "Composition had already finished, so the second [[Esc]] dismissed the dialog cleanly.",
            );
          }
        }
        return;
      }

      if (phase === "initial") {
        probBadge.className = BADGE_NEUTRAL;
        probBadge.textContent = "Dialog open";
        solBadge.className = BADGE_PASS;
        solBadge.textContent = "Dialog open";
        setRichText(
          probCaption,
          "Try Android Back, Xbox\u00a0[[B]], or VoiceOver Z-scrub above — they emit a platform `CloseRequest`, not a synthetic `Escape` key.",
        );
        setRichText(
          solCaption,
          'Native `<dialog>` and `popover="auto"` receive platform close gestures directly (and `CloseWatcher` covers custom surfaces where supported).',
        );
      } else {
        probBadge.className = BADGE_FAIL;
        probBadge.textContent = `Stuck open · ${lastPlatformChannel} ignored`;
        setRichText(
          probCaption,
          `${lastPlatformChannel} fired no \`keydown === "Escape"\` event, so the custom \`<div>\` stays trapped on screen.`,
        );
        solBadge.className = BADGE_PASS;
        solBadge.textContent = `Dismissed via ${lastPlatformChannel}`;
        setRichText(
          solClosed,
          `Dismissed cleanly by the browser’s native \`CloseRequest\` channel (${lastPlatformChannel}).`,
        );
      }
    };

    const reset = (mode: DismissMode) => {
      dismissMode = mode;
      probOpen = true;
      solOpen = true;
      solComposing = mode === "ime";
      render("initial");
    };

    for (const radio of modeRadios) {
      radio.addEventListener("change", () => {
        if (radio.checked) reset(radio.value as DismissMode);
      });
    }

    escBtn.addEventListener("click", () => {
      if (dismissMode === "desktop") {
        probOpen = false;
        solOpen = false;
      } else if (dismissMode === "ime") {
        probOpen = false;
        if (solComposing) {
          solComposing = false;
        } else {
          solOpen = false;
        }
      }
      render("fired");
    });

    for (const btn of platformBtns) {
      btn.addEventListener("click", () => {
        lastPlatformChannel = btn.dataset.closeChannel ?? "Platform Back";
        solOpen = false;
        render("fired");
      });
    }

    resetBtn.addEventListener("click", () => reset(dismissMode));

    this.#onPageShow = () => {
      const checked = modeRadios.find((r) => r.checked);
      if (checked) reset(checked.value as DismissMode);
    };
    window.addEventListener("pageshow", this.#onPageShow);

    reset("desktop");
  }

  disconnectedCallback(): void {
    if (this.#onPageShow) {
      window.removeEventListener("pageshow", this.#onPageShow);
      this.#onPageShow = null;
    }
  }
}
