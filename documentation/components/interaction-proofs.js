var ea=`/* Generated from @design-axioms/color \u2014 do not edit by hand. */
@layer axm-proofs.tokens, axm-proofs.surfaces, axm-proofs.states, axm-proofs.utilities, axm-proofs.sim, axm-proofs.regimes;

/* Hue/chroma properties \u2014 inheriting */
@property --axm-hue {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

@property --axm-chroma {
  syntax: "<number>";
  inherits: true;
  initial-value: 0;
}

@layer axm-proofs.tokens {
  /* Root \u2014 color-scheme drives light-dark() */
  .axm-proof {
    color-scheme: inherit;
    --axm-hue: 0;
    --axm-chroma: 0;
    --axm-key-brand-hue: 288.0332;
    --axm-key-brand-chroma: 0.1790;
    --axm-key-accent-hue: 221.7231;
    --axm-key-accent-chroma: 0.1109;
    --axm-key-success-hue: 149.5793;
    --axm-key-success-chroma: 0.1920;
    --axm-key-warning-hue: 86.0468;
    --axm-key-warning-chroma: 0.1617;
    --axm-key-error-hue: 25.3313;
    --axm-key-error-chroma: 0.2078;
  }
}

/* Engine \u2014 computation layer */
/* Surface paint: oklch(lightness, tapered-chroma, hue) */
/* Taper: min(chroma, chroma \xD7 (1 - |2L - 1|)) \u2014 \xA75 safe bicone */
/* Text: inherits from nearest surface context */

@layer axm-proofs.surfaces {
  /* Surface classes */

  .surface-page {
    --axm-surface: light-dark(oklch(0.9750 calc(var(--axm-chroma) * (1 - abs(2 * 0.9750 - 1))) var(--axm-hue)), oklch(0.1000 calc(var(--axm-chroma) * (1 - abs(2 * 0.1000 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.2024 calc(var(--axm-chroma) * (1 - abs(2 * 0.2024 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.3072 calc(var(--axm-chroma) * (1 - abs(2 * 0.3072 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.3658 calc(var(--axm-chroma) * (1 - abs(2 * 0.3658 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.5000 calc(var(--axm-chroma) * (1 - abs(2 * 0.5000 - 1))) var(--axm-hue)), oklch(0.8406 calc(var(--axm-chroma) * (1 - abs(2 * 0.8406 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.9112 calc(var(--axm-chroma) * (1 - abs(2 * 0.9112 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.8030 calc(var(--axm-chroma) * (1 - abs(2 * 0.8030 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.4585 calc(var(--axm-chroma) * (1 - abs(2 * 0.4585 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
  }

  .surface-workspace {
    --axm-surface: light-dark(oklch(0.9550 calc(var(--axm-chroma) * (1 - abs(2 * 0.9550 - 1))) var(--axm-hue)), oklch(0.1800 calc(var(--axm-chroma) * (1 - abs(2 * 0.1800 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.2286 calc(var(--axm-chroma) * (1 - abs(2 * 0.2286 - 1))) var(--axm-hue)), oklch(0.9446 calc(var(--axm-chroma) * (1 - abs(2 * 0.9446 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.3191 calc(var(--axm-chroma) * (1 - abs(2 * 0.3191 - 1))) var(--axm-hue)), oklch(0.9204 calc(var(--axm-chroma) * (1 - abs(2 * 0.9204 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.4658 calc(var(--axm-chroma) * (1 - abs(2 * 0.4658 - 1))) var(--axm-hue)), oklch(0.8437 calc(var(--axm-chroma) * (1 - abs(2 * 0.8437 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.8899 calc(var(--axm-chroma) * (1 - abs(2 * 0.8899 - 1))) var(--axm-hue)), oklch(0.3961 calc(var(--axm-chroma) * (1 - abs(2 * 0.3961 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.7778 calc(var(--axm-chroma) * (1 - abs(2 * 0.7778 - 1))) var(--axm-hue)), oklch(0.5710 calc(var(--axm-chroma) * (1 - abs(2 * 0.5710 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.4220 calc(var(--axm-chroma) * (1 - abs(2 * 0.4220 - 1))) var(--axm-hue)), oklch(0.8715 calc(var(--axm-chroma) * (1 - abs(2 * 0.8715 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    box-shadow: inset 0 0 0 1px var(--axm-border-decorative, currentColor);
  }

  .surface-card {
    --axm-surface: light-dark(oklch(0.9000 calc(var(--axm-chroma) * (1 - abs(2 * 0.9000 - 1))) var(--axm-hue)), oklch(0.2500 calc(var(--axm-chroma) * (1 - abs(2 * 0.2500 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9746 calc(var(--axm-chroma) * (1 - abs(2 * 0.9746 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9536 calc(var(--axm-chroma) * (1 - abs(2 * 0.9536 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9295 calc(var(--axm-chroma) * (1 - abs(2 * 0.9295 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.3696 calc(var(--axm-chroma) * (1 - abs(2 * 0.3696 - 1))) var(--axm-hue)), oklch(0.8530 calc(var(--axm-chroma) * (1 - abs(2 * 0.8530 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.8343 calc(var(--axm-chroma) * (1 - abs(2 * 0.8343 - 1))) var(--axm-hue)), oklch(0.4147 calc(var(--axm-chroma) * (1 - abs(2 * 0.4147 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.7170 calc(var(--axm-chroma) * (1 - abs(2 * 0.7170 - 1))) var(--axm-hue)), oklch(0.5847 calc(var(--axm-chroma) * (1 - abs(2 * 0.5847 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.3111 calc(var(--axm-chroma) * (1 - abs(2 * 0.3111 - 1))) var(--axm-hue)), oklch(0.8808 calc(var(--axm-chroma) * (1 - abs(2 * 0.8808 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    box-shadow: inset 0 0 0 1px var(--axm-border-decorative, currentColor);
  }

  .surface-action {
    --axm-surface: light-dark(oklch(0.9000 calc(var(--axm-chroma) * (1 - abs(2 * 0.9000 - 1))) var(--axm-hue)), oklch(0.2500 calc(var(--axm-chroma) * (1 - abs(2 * 0.2500 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9896 calc(var(--axm-chroma) * (1 - abs(2 * 0.9896 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9687 calc(var(--axm-chroma) * (1 - abs(2 * 0.9687 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9446 calc(var(--axm-chroma) * (1 - abs(2 * 0.9446 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.3309 calc(var(--axm-chroma) * (1 - abs(2 * 0.3309 - 1))) var(--axm-hue)), oklch(0.8715 calc(var(--axm-chroma) * (1 - abs(2 * 0.8715 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.8156 calc(var(--axm-chroma) * (1 - abs(2 * 0.8156 - 1))) var(--axm-hue)), oklch(0.4478 calc(var(--axm-chroma) * (1 - abs(2 * 0.4478 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.6943 calc(var(--axm-chroma) * (1 - abs(2 * 0.6943 - 1))) var(--axm-hue)), oklch(0.6084 calc(var(--axm-chroma) * (1 - abs(2 * 0.6084 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.2540 calc(var(--axm-chroma) * (1 - abs(2 * 0.2540 - 1))) var(--axm-hue)), oklch(0.8961 calc(var(--axm-chroma) * (1 - abs(2 * 0.8961 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    box-shadow: inset 0 0 0 1px var(--axm-border-decorative, currentColor);
  }

  .surface-spotlight {
    --axm-surface: light-dark(oklch(0.9000 calc(var(--axm-chroma) * (1 - abs(2 * 0.9000 - 1))) var(--axm-hue)), oklch(0.1000 calc(var(--axm-chroma) * (1 - abs(2 * 0.1000 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.3696 calc(var(--axm-chroma) * (1 - abs(2 * 0.3696 - 1))) var(--axm-hue)), oklch(0.8406 calc(var(--axm-chroma) * (1 - abs(2 * 0.8406 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.8343 calc(var(--axm-chroma) * (1 - abs(2 * 0.8343 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.7170 calc(var(--axm-chroma) * (1 - abs(2 * 0.7170 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.3111 calc(var(--axm-chroma) * (1 - abs(2 * 0.3111 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    color-scheme: dark;
  }

  .surface-spotlight-card {
    --axm-surface: light-dark(oklch(0.8800 calc(var(--axm-chroma) * (1 - abs(2 * 0.8800 - 1))) var(--axm-hue)), oklch(0.1200 calc(var(--axm-chroma) * (1 - abs(2 * 0.1200 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.3231 calc(var(--axm-chroma) * (1 - abs(2 * 0.3231 - 1))) var(--axm-hue)), oklch(0.8406 calc(var(--axm-chroma) * (1 - abs(2 * 0.8406 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.8124 calc(var(--axm-chroma) * (1 - abs(2 * 0.8124 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.6911 calc(var(--axm-chroma) * (1 - abs(2 * 0.6911 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.2414 calc(var(--axm-chroma) * (1 - abs(2 * 0.2414 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    box-shadow: inset 0 0 0 1px var(--axm-border-decorative, currentColor);
    color-scheme: dark;
  }

  .surface-spotlight-action {
    --axm-surface: light-dark(oklch(0.8800 calc(var(--axm-chroma) * (1 - abs(2 * 0.8800 - 1))) var(--axm-hue)), oklch(0.1200 calc(var(--axm-chroma) * (1 - abs(2 * 0.1200 - 1))) var(--axm-hue)));
    --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9806 calc(var(--axm-chroma) * (1 - abs(2 * 0.9806 - 1))) var(--axm-hue)));
    --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9566 calc(var(--axm-chroma) * (1 - abs(2 * 0.9566 - 1))) var(--axm-hue)));
    --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9325 calc(var(--axm-chroma) * (1 - abs(2 * 0.9325 - 1))) var(--axm-hue)));
    --axm-text-subtlest: light-dark(oklch(0.2748 calc(var(--axm-chroma) * (1 - abs(2 * 0.2748 - 1))) var(--axm-hue)), oklch(0.8591 calc(var(--axm-chroma) * (1 - abs(2 * 0.8591 - 1))) var(--axm-hue)));
    --axm-border-decorative: light-dark(oklch(0.7904 calc(var(--axm-chroma) * (1 - abs(2 * 0.7904 - 1))) var(--axm-hue)), oklch(0.4225 calc(var(--axm-chroma) * (1 - abs(2 * 0.4225 - 1))) var(--axm-hue)));
    --axm-border-interactive: light-dark(oklch(0.6681 calc(var(--axm-chroma) * (1 - abs(2 * 0.6681 - 1))) var(--axm-hue)), oklch(0.5915 calc(var(--axm-chroma) * (1 - abs(2 * 0.5915 - 1))) var(--axm-hue)));
    --axm-border-critical: light-dark(oklch(0.0000 calc(var(--axm-chroma) * (1 - abs(2 * 0.0000 - 1))) var(--axm-hue)), oklch(0.8838 calc(var(--axm-chroma) * (1 - abs(2 * 0.8838 - 1))) var(--axm-hue)));
    background: var(--axm-surface);
    box-shadow: inset 0 0 0 1px var(--axm-border-decorative, currentColor);
    color-scheme: dark;
  }
}

@layer axm-proofs.states {
  /* Surface states */

  .surface-card:where(:hover) {
    --axm-surface: light-dark(oklch(0.8500 calc(var(--axm-chroma) * (1 - abs(2 * 0.8500 - 1))) var(--axm-hue)), oklch(0.3200 calc(var(--axm-chroma) * (1 - abs(2 * 0.3200 - 1))) var(--axm-hue)));
  }

  .surface-card:where(:active) {
    --axm-surface: light-dark(oklch(0.7800 calc(var(--axm-chroma) * (1 - abs(2 * 0.7800 - 1))) var(--axm-hue)), oklch(0.4000 calc(var(--axm-chroma) * (1 - abs(2 * 0.4000 - 1))) var(--axm-hue)));
  }

  .surface-action:where(:hover) {
    --axm-surface: light-dark(oklch(0.8500 calc(var(--axm-chroma) * (1 - abs(2 * 0.8500 - 1))) var(--axm-hue)), oklch(0.3200 calc(var(--axm-chroma) * (1 - abs(2 * 0.3200 - 1))) var(--axm-hue)));
  }

  .surface-action:where(:active) {
    --axm-surface: light-dark(oklch(0.7800 calc(var(--axm-chroma) * (1 - abs(2 * 0.7800 - 1))) var(--axm-hue)), oklch(0.4000 calc(var(--axm-chroma) * (1 - abs(2 * 0.4000 - 1))) var(--axm-hue)));
  }
}

@layer axm-proofs.utilities {
  /* Text utilities \u2014 consume nearest surface context */
  .text-high { color: var(--axm-text-high); }
  .text-strong { color: var(--axm-text-strong); }
  .text-subtle { color: var(--axm-text-subtle); }
  .text-subtlest { color: var(--axm-text-subtlest); }
  .text-link { color: var(--axm-text-link, var(--axm-text-strong)); text-decoration: underline; }
  .text-disabled { color: var(--axm-text-disabled, var(--axm-text-subtlest)); }
}

@layer axm-proofs.utilities {
  /* Border utilities \u2014 consume nearest surface context */
  .border-decorative { border-color: var(--axm-border-decorative); }
  .border-interactive { border-color: var(--axm-border-interactive); }
  .border-critical { border-color: var(--axm-border-critical); }
}

@layer axm-proofs.utilities {
  /* Hue utilities \u2014 atmosphere modifiers */

  .hue-brand {
    --axm-hue: var(--axm-key-brand-hue);
    --axm-chroma: var(--axm-key-brand-chroma);
  }

  .hue-accent {
    --axm-hue: var(--axm-key-accent-hue);
    --axm-chroma: var(--axm-key-accent-chroma);
  }

  .hue-success {
    --axm-hue: var(--axm-key-success-hue);
    --axm-chroma: var(--axm-key-success-chroma);
  }

  .hue-warning {
    --axm-hue: var(--axm-key-warning-hue);
    --axm-chroma: var(--axm-key-warning-chroma);
  }

  .hue-error {
    --axm-hue: var(--axm-key-error-hue);
    --axm-chroma: var(--axm-key-error-chroma);
  }
}

@layer axm-proofs.regimes {
  /* High contrast \u2014 re-solved with tighter targets/scale */
  @media (prefers-contrast: more), (prefers-contrast: custom) {
    .surface-page {
      --axm-surface: light-dark(oklch(0.9900 calc(var(--axm-chroma) * (1 - abs(2 * 0.9900 - 1))) var(--axm-hue)), oklch(0.0400 calc(var(--axm-chroma) * (1 - abs(2 * 0.0400 - 1))) var(--axm-hue)));
      --axm-text-high: light-dark(oklch(0.2748 calc(var(--axm-chroma) * (1 - abs(2 * 0.2748 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-strong: light-dark(oklch(0.2748 calc(var(--axm-chroma) * (1 - abs(2 * 0.2748 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-subtle: light-dark(oklch(0.3426 calc(var(--axm-chroma) * (1 - abs(2 * 0.3426 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
      --axm-text-subtlest: light-dark(oklch(0.3961 calc(var(--axm-chroma) * (1 - abs(2 * 0.3961 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
      --axm-border-decorative: light-dark(oklch(0.9264 calc(var(--axm-chroma) * (1 - abs(2 * 0.9264 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
      --axm-border-interactive: light-dark(oklch(0.8187 calc(var(--axm-chroma) * (1 - abs(2 * 0.8187 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
      --axm-border-critical: light-dark(oklch(0.4837 calc(var(--axm-chroma) * (1 - abs(2 * 0.4837 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    }
    .surface-workspace {
      --axm-surface: light-dark(oklch(0.9820 calc(var(--axm-chroma) * (1 - abs(2 * 0.9820 - 1))) var(--axm-hue)), oklch(0.0720 calc(var(--axm-chroma) * (1 - abs(2 * 0.0720 - 1))) var(--axm-hue)));
      --axm-text-high: light-dark(oklch(0.2372 calc(var(--axm-chroma) * (1 - abs(2 * 0.2372 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-strong: light-dark(oklch(0.2372 calc(var(--axm-chroma) * (1 - abs(2 * 0.2372 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-subtle: light-dark(oklch(0.3231 calc(var(--axm-chroma) * (1 - abs(2 * 0.3231 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
      --axm-text-subtlest: light-dark(oklch(0.3772 calc(var(--axm-chroma) * (1 - abs(2 * 0.3772 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
      --axm-border-decorative: light-dark(oklch(0.9173 calc(var(--axm-chroma) * (1 - abs(2 * 0.9173 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
      --axm-border-interactive: light-dark(oklch(0.8093 calc(var(--axm-chroma) * (1 - abs(2 * 0.8093 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
      --axm-border-critical: light-dark(oklch(0.4693 calc(var(--axm-chroma) * (1 - abs(2 * 0.4693 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    }
    .surface-card {
      --axm-surface: light-dark(oklch(0.9600 calc(var(--axm-chroma) * (1 - abs(2 * 0.9600 - 1))) var(--axm-hue)), oklch(0.1000 calc(var(--axm-chroma) * (1 - abs(2 * 0.1000 - 1))) var(--axm-hue)));
      --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9657 calc(var(--axm-chroma) * (1 - abs(2 * 0.9657 - 1))) var(--axm-hue)));
      --axm-text-subtle: light-dark(oklch(0.2541 calc(var(--axm-chroma) * (1 - abs(2 * 0.2541 - 1))) var(--axm-hue)), oklch(0.9416 calc(var(--axm-chroma) * (1 - abs(2 * 0.9416 - 1))) var(--axm-hue)));
      --axm-text-subtlest: light-dark(oklch(0.3309 calc(var(--axm-chroma) * (1 - abs(2 * 0.3309 - 1))) var(--axm-hue)), oklch(0.9174 calc(var(--axm-chroma) * (1 - abs(2 * 0.9174 - 1))) var(--axm-hue)));
      --axm-border-decorative: light-dark(oklch(0.8960 calc(var(--axm-chroma) * (1 - abs(2 * 0.8960 - 1))) var(--axm-hue)), oklch(0.3886 calc(var(--axm-chroma) * (1 - abs(2 * 0.3886 - 1))) var(--axm-hue)));
      --axm-border-interactive: light-dark(oklch(0.7873 calc(var(--axm-chroma) * (1 - abs(2 * 0.7873 - 1))) var(--axm-hue)), oklch(0.5642 calc(var(--axm-chroma) * (1 - abs(2 * 0.5642 - 1))) var(--axm-hue)));
      --axm-border-critical: light-dark(oklch(0.4331 calc(var(--axm-chroma) * (1 - abs(2 * 0.4331 - 1))) var(--axm-hue)), oklch(0.8685 calc(var(--axm-chroma) * (1 - abs(2 * 0.8685 - 1))) var(--axm-hue)));
    }
    .surface-action {
      --axm-surface: light-dark(oklch(0.9600 calc(var(--axm-chroma) * (1 - abs(2 * 0.9600 - 1))) var(--axm-hue)), oklch(0.1000 calc(var(--axm-chroma) * (1 - abs(2 * 0.1000 - 1))) var(--axm-hue)));
      --axm-text-high: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9806 calc(var(--axm-chroma) * (1 - abs(2 * 0.9806 - 1))) var(--axm-hue)));
      --axm-text-strong: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9806 calc(var(--axm-chroma) * (1 - abs(2 * 0.9806 - 1))) var(--axm-hue)));
      --axm-text-subtle: light-dark(oklch(0.1661 calc(var(--axm-chroma) * (1 - abs(2 * 0.1661 - 1))) var(--axm-hue)), oklch(0.9566 calc(var(--axm-chroma) * (1 - abs(2 * 0.9566 - 1))) var(--axm-hue)));
      --axm-text-subtlest: light-dark(oklch(0.2830 calc(var(--axm-chroma) * (1 - abs(2 * 0.2830 - 1))) var(--axm-hue)), oklch(0.9325 calc(var(--axm-chroma) * (1 - abs(2 * 0.9325 - 1))) var(--axm-hue)));
      --axm-border-decorative: light-dark(oklch(0.8776 calc(var(--axm-chroma) * (1 - abs(2 * 0.8776 - 1))) var(--axm-hue)), oklch(0.4221 calc(var(--axm-chroma) * (1 - abs(2 * 0.4221 - 1))) var(--axm-hue)));
      --axm-border-interactive: light-dark(oklch(0.7651 calc(var(--axm-chroma) * (1 - abs(2 * 0.7651 - 1))) var(--axm-hue)), oklch(0.5915 calc(var(--axm-chroma) * (1 - abs(2 * 0.5915 - 1))) var(--axm-hue)));
      --axm-border-critical: light-dark(oklch(0.3997 calc(var(--axm-chroma) * (1 - abs(2 * 0.3997 - 1))) var(--axm-hue)), oklch(0.8838 calc(var(--axm-chroma) * (1 - abs(2 * 0.8838 - 1))) var(--axm-hue)));
    }
  }
}

@layer axm-proofs.regimes {
  /* Forced colors \u2014 cede to OS palette per surface role */
  @media (forced-colors: active) {
    .surface-page {
      --axm-surface: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: CanvasText;
      --axm-border-critical: CanvasText;
    }
    .surface-workspace {
      --axm-surface: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: CanvasText;
      --axm-border-critical: CanvasText;
      box-shadow: none;
      border: 1px solid var(--axm-border-decorative, CanvasText);
    }
    .surface-card {
      --axm-surface: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: CanvasText;
      --axm-border-critical: CanvasText;
      box-shadow: none;
      border: 1px solid var(--axm-border-decorative, CanvasText);
    }
    .surface-action {
      --axm-surface: ButtonFace;
      --axm-text-high: ButtonText;
      --axm-text-strong: ButtonText;
      --axm-text-subtle: ButtonText;
      --axm-text-subtlest: ButtonText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: ButtonBorder;
      --axm-border-critical: CanvasText;
      box-shadow: none;
      border: 1px solid var(--axm-border-interactive, ButtonBorder);
    }
    .surface-spotlight {
      --axm-surface: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: CanvasText;
      --axm-border-critical: CanvasText;
    }
    .surface-spotlight-card {
      --axm-surface: Canvas;
      --axm-text-high: CanvasText;
      --axm-text-strong: CanvasText;
      --axm-text-subtle: CanvasText;
      --axm-text-subtlest: CanvasText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: CanvasText;
      --axm-border-critical: CanvasText;
      box-shadow: none;
      border: 1px solid var(--axm-border-decorative, CanvasText);
    }
    .surface-spotlight-action {
      --axm-surface: ButtonFace;
      --axm-text-high: ButtonText;
      --axm-text-strong: ButtonText;
      --axm-text-subtle: ButtonText;
      --axm-text-subtlest: ButtonText;
      --axm-text-link: LinkText;
      --axm-text-disabled: GrayText;
      --axm-border-decorative: CanvasText;
      --axm-border-interactive: ButtonBorder;
      --axm-border-critical: CanvasText;
      box-shadow: none;
      border: 1px solid var(--axm-border-interactive, ButtonBorder);
    }
    [aria-disabled="true"] {
      color: GrayText;
      border-color: GrayText;
    }
  }
}
`;var ta=`/* Scoped styles for interactive pattern proofs in @design-axioms/interaction docs.
 * Uses neutral @design-axioms/color surfaces (.surface-workspace, .surface-card,
 * .surface-page, .surface-action) and solved status hues (.hue-success, .hue-error). */

.axm-proof {
  display: block;
  margin-block: 1.5rem;
  padding: 1.15rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.6rem;
  font-family: inherit;
  line-height: 1.5;
}

.axm-proof *,
.axm-proof *::before,
.axm-proof *::after {
  box-sizing: border-box;
}

.axm-proof [hidden] {
  display: none !important;
}

.axm-proof-header {
  display: grid;
  gap: 0.35rem;
  margin-block-end: 0.9rem;
}

.axm-proof-kicker {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.axm-proof-title {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 650;
  line-height: 1.25;
}

.axm-proof-lead {
  margin: 0;
  font-size: 0.9rem;
  max-inline-size: 64ch;
}

.axm-proof-conditions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.7rem 0.9rem;
  margin-block: 0.85rem 1rem;
}

.axm-sr-only {
  position: absolute;
  inline-size: 1px;
  block-size: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.axm-nowrap {
  white-space: nowrap;
}

/* Native full-hit-area <input type="radio"> segmented fieldset */
.axm-proof fieldset.axm-radio-segmented {
  border: 0;
  margin: 0;
  padding: 0;
  min-inline-size: 0;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}

.axm-seg-radio {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: 36px;
  padding: 0.25rem 0.72rem;
  border-radius: 999px;
  border: 1px solid var(--axm-border-interactive, currentColor);
  background: transparent;
  color: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.axm-seg-radio input[type="radio"] {
  appearance: none;
  -webkit-appearance: none;
  position: absolute;
  inset: 0;
  margin: 0;
  border-radius: inherit;
  cursor: pointer;
}

.axm-seg-radio:hover {
  border-color: currentColor;
}

.axm-seg-radio:has(input:checked) {
  border: 2px solid currentColor;
  font-weight: 650;
  background: color-mix(in oklch, currentColor 9%, transparent);
}

.axm-seg-radio input[type="radio"]:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}

/* Tactile hardware & platform gesture buttons */
.axm-platform-pad,
.axm-platform-gestures {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.axm-proof button {
  font-family: inherit;
  cursor: pointer;
}

.axm-proof button:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}

.axm-hw-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-block-size: 36px;
  padding: 0.25rem 0.72rem 0.25rem 0.5rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.4rem;
  font-size: 0.8rem;
  font-weight: 550;
  box-shadow: 0 2px 0 color-mix(in oklch, currentColor 18%, transparent);
  transition:
    transform 0.08s,
    box-shadow 0.08s;
  white-space: nowrap;
}

.axm-hw-btn:active {
  transform: translateY(1px);
  box-shadow: 0 1px 0 color-mix(in oklch, currentColor 18%, transparent);
}

.axm-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-block-size: 36px;
  padding: 0.35rem 0.75rem;
  border-radius: 0.35rem;
  border-width: 1px;
  border-style: solid;
  font-size: 0.82rem;
  font-weight: 550;
  text-decoration: none;
  white-space: nowrap;
}

.axm-mini-btn[aria-pressed="true"],
.axm-mini-btn[aria-selected="true"] {
  border-width: 2px;
  font-weight: 650;
}

.axm-mini-btn[aria-disabled="true"],
.axm-mini-btn:disabled {
  opacity: 0.55;
  cursor: not-allowed;
}

.axm-keycap-face,
.axm-inline-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font:
    600 0.72rem/1.15 ui-monospace,
    SFMono-Regular,
    Menlo,
    monospace;
  padding: 0.16rem 0.4rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.28rem;
  box-shadow: 0 1.5px 0 color-mix(in oklch, currentColor 22%, transparent);
}

.axm-inline-kbd {
  vertical-align: baseline;
  padding: 0.06rem 0.32rem;
  font-size: 0.78em;
  font-style: normal;
  white-space: nowrap;
}

.axm-hw-icon {
  inline-size: 16px;
  block-size: 16px;
  flex-shrink: 0;
}

.axm-dpad-glyph {
  inline-size: 20px;
  block-size: 20px;
  flex-shrink: 0;
}

.axm-dpad-pip {
  fill: var(--axm-surface, Canvas);
}

.axm-xbox-b-cap,
.axm-xbox-a-cap {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  inline-size: 20px;
  block-size: 20px;
  border-radius: 50%;
  font:
    700 0.72rem/1 ui-sans-serif,
    system-ui,
    sans-serif;
  color: #ffffff;
  box-shadow: inset 0 -1.5px 0 rgb(0 0 0 / 28%);
  flex-shrink: 0;
}

.axm-xbox-b-cap {
  background: oklch(
    0.54 var(--axm-key-error-chroma, 0.2) var(--axm-key-error-hue, 25)
  );
}

.axm-xbox-a-cap {
  background: oklch(
    0.5 var(--axm-key-success-chroma, 0.17) var(--axm-key-success-hue, 150)
  );
}

.axm-dpad-cluster {
  display: inline-flex;
  align-items: stretch;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.4rem;
  overflow: hidden;
  box-shadow: 0 2px 0 color-mix(in oklch, currentColor 18%, transparent);
}

.axm-tab-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.35rem;
  min-block-size: 36px;
  padding: 0 0.65rem;
  border: 0;
  background: transparent;
  font:
    600 0.76rem/1 ui-monospace,
    SFMono-Regular,
    Menlo,
    monospace;
  white-space: nowrap;
}

.axm-tab-btn + .axm-tab-btn {
  border-inline-start-width: 1px;
  border-inline-start-style: solid;
}

.axm-tab-btn:hover {
  background: color-mix(in oklch, currentColor 8%, transparent);
}

.axm-tab-btn:active {
  background: color-mix(in oklch, currentColor 13%, transparent);
}

/* Problem vs. Solution 2-up comparison cards */
.axm-compare-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 17.5rem), 1fr));
  gap: 1rem;
  align-items: stretch;
}

.axm-compare-card {
  border-width: 1px;
  border-style: solid;
  border-radius: 0.55rem;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  min-inline-size: 0;
}

.axm-compare-head {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: flex-start;
  gap: 0.4rem;
}

.axm-compare-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 0.75rem;
  flex-wrap: wrap;
}

.axm-card-subhead {
  margin: 0;
  font-size: 0.94rem;
  font-weight: 650;
  line-height: 1.3;
}

.axm-proof-desc,
.axm-mod-caption {
  margin: 0;
  font-size: 0.84rem;
  line-height: 1.5;
}

.axm-mono {
  margin: 0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.76rem;
  line-height: 1.45;
}

.axm-eyebrow {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.72rem;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.07em;
}

.axm-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.3em;
  padding: 0.16rem 0.58rem;
  border-radius: 999px;
  border-width: 1px;
  border-style: solid;
  font:
    600 0.72rem/1.4 ui-monospace,
    SFMono-Regular,
    Menlo,
    monospace;
}

/* Proof 3.2: Dismissal & CJK IME visual stage */
.axm-dismiss-stage {
  border-width: 1px;
  border-style: solid;
  border-radius: 0.45rem;
  padding: 0.85rem 0.95rem;
  min-block-size: 7.2rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.axm-dismiss-dialog {
  display: grid;
  gap: 0.55rem;
}

.axm-ime-field {
  border-width: 1px;
  border-style: solid;
  border-radius: 0.35rem;
  padding: 0.5rem 0.65rem;
  font-size: 0.84rem;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.axm-ime-comp {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem;
}

.axm-ime-underline {
  text-decoration: underline wavy currentColor;
  text-underline-offset: 3px;
  font-weight: 600;
}

.axm-ime-cand {
  font-size: 0.74rem;
  padding: 0.1rem 0.42rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.3rem;
}

.axm-dismiss-closed-msg {
  margin: 0;
  font-size: 0.84rem;
  font-style: italic;
}

/* Proof 3.3: Explore vs. commit environment list */
.axm-env-card {
  border-width: 1px;
  border-style: solid;
  border-radius: 0.45rem;
  padding: 0.85rem;
}

.axm-env-list {
  display: grid;
  gap: 0.55rem;
  margin-block-start: 0.6rem;
}

.axm-env-opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-block-size: 38px;
  padding: 0.4rem 0.72rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.35rem;
  font-size: 0.84rem;
  text-align: start;
}

.axm-env-opt[aria-pressed="true"] {
  border-width: 2px;
  font-weight: 650;
}

.axm-env-opt[data-scan-focus="true"] {
  outline: 2px dashed currentColor;
  outline-offset: 2px;
}

/* Proof 3.4: Anchored popover & queue reorder list */
.axm-anchored-card {
  anchor-scope: --axm-proof-row;
}

.axm-anchor-row {
  anchor-name: --axm-proof-row;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
  align-items: center;
}

.axm-picker-popover {
  margin: 0;
  inset: auto;
  position: fixed;
  position-anchor: --axm-proof-row;
  position-area: block-end span-inline-end;
  margin-block-start: 0.45rem;
  position-try-fallbacks:
    flip-block,
    flip-inline,
    flip-block flip-inline;
  padding: 0.8rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.5rem;
  min-inline-size: min(17rem, calc(100vw - 2rem));
  max-inline-size: min(24rem, calc(100vw - 2rem));
  box-shadow: 0 12px 28px rgb(0 0 0 / 18%);
}

.axm-popover-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
  margin-block-start: 0.6rem;
}

.axm-queue-list {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  list-style: none;
  margin: 0;
  padding: 0;
}

.axm-queue-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.65rem;
  padding: 0.6rem 0.8rem;
  border-width: 1px;
  border-style: solid;
  border-radius: 0.45rem;
  font-size: 0.85rem;
}

.axm-queue-actions {
  display: inline-flex;
  align-items: center;
  gap: 0.55rem;
}

/* Coarse pointer expansion */
@media (pointer: coarse) {
  .axm-seg-radio,
  .axm-hw-btn,
  .axm-mini-btn,
  .axm-tab-btn,
  .axm-env-opt {
    min-block-size: 44px;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .axm-proof,
  .axm-proof *,
  .axm-proof *::before,
  .axm-proof *::after {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }

  .axm-hw-btn:active {
    transform: none;
  }
}

/* Windows High Contrast / Forced Colors */
@media (forced-colors: active) {
  .axm-proof,
  .axm-compare-card,
  .axm-dismiss-stage,
  .axm-env-card,
  .axm-picker-popover,
  .axm-queue-item,
  .axm-keycap-face,
  .axm-inline-kbd,
  .axm-dpad-cluster {
    border: 1px solid CanvasText;
    box-shadow: none;
  }

  .axm-badge {
    border: 1px solid CanvasText;
  }

  .axm-badge-pass {
    border: 2px solid Highlight;
  }

  .axm-badge-fail {
    border: 2px dashed CanvasText;
  }

  .axm-seg-radio:has(input:checked) {
    background: Highlight;
    color: HighlightText;
    border-color: Highlight;
  }

  .axm-mini-btn[aria-disabled="true"],
  .axm-mini-btn:disabled {
    opacity: 1;
    color: GrayText;
    border-color: GrayText;
  }

  .axm-dpad-pip {
    fill: Canvas;
  }

  .axm-xbox-b-cap,
  .axm-xbox-a-cap {
    border: 1px solid CanvasText;
  }

  .axm-env-opt[data-scan-focus="true"],
  .axm-proof button:focus-visible,
  .axm-seg-radio input[type="radio"]:focus-visible {
    outline: 2px solid Highlight;
    outline-offset: 2px;
  }
}
`;function u(m,r){let c=document.createDocumentFragment(),a=/(`[^`]+`|\[\[[^\]]+\]\])/g,b=0,v;for(;(v=a.exec(r))!==null;){v.index>b&&c.append(document.createTextNode(r.slice(b,v.index)));let i=v[0];if(i.startsWith("`")){let C=document.createElement("code");C.textContent=i.slice(1,-1),c.append(C)}else{let C=document.createElement("kbd");C.className="axm-inline-kbd surface-card text-high border-interactive",C.textContent=i.slice(2,-2),c.append(C)}b=v.index+i.length}b<r.length&&c.append(document.createTextNode(r.slice(b))),m.replaceChildren(c)}var ia=0,X=class extends HTMLElement{#e=!1;#a=null;connectedCallback(){if(this.#e)return;this.#e=!0;let r=`axm-dismiss-${++ia}`,c=`${r}-mode`;this.classList.add("axm-proof","surface-page","text-high","border-decorative"),this.setAttribute("data-proof","dismiss"),this.innerHTML=`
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
            <input type="radio" name="${c}" value="desktop" checked autocomplete="off" />
            <span>Desktop Escape</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${c}" value="ime" autocomplete="off" />
            <span>Typing with IME (CJK)</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${c}" value="platform" autocomplete="off" />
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
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-prob-title">
          <div class="axm-compare-head">
            <h4 id="${r}-prob-title" class="axm-card-subhead">Problem: raw <code>keydown === "Escape"</code></h4>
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

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-sol-title">
          <div class="axm-compare-head">
            <h4 id="${r}-sol-title" class="axm-card-subhead">Solution: native <code>&lt;dialog&gt;</code> / <code>CloseRequest</code></h4>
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
    `;let a=t=>{let d=this.querySelector(`[data-role="${t}"]`);if(!d)throw new Error(`Missing [data-role="${t}"] in <axm-dismiss-proof>`);return d},b=[...this.querySelectorAll(`input[name="${c}"]`)],v=a("esc-btn"),i=a("esc-label"),C=a("platform-btns"),z=[...C.querySelectorAll("[data-close-channel]")],I=a("reset-btn"),p=a("prob-badge"),O=a("prob-dialog"),_=a("prob-ime"),F=a("prob-closed"),S=a("prob-caption"),x=a("sol-badge"),H=a("sol-dialog"),j=a("sol-ime"),D=a("sol-closed"),A=a("sol-caption"),M="axm-badge surface-page text-strong border-decorative",w="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive",U="axm-badge axm-badge-fail surface-card hue-error text-high border-interactive",g="desktop",f=!0,k=!0,L=!1,B="Android Back",G=t=>{for(let d of b)d.checked=d.value===g;if(v.hidden=g==="platform",C.hidden=g!=="platform",O.hidden=!f,F.hidden=f,_.hidden=!(f&&g==="ime"),H.hidden=!k,D.hidden=k,j.hidden=!(k&&L),g==="desktop"){i.textContent="Dismiss",t==="initial"?(p.className=M,p.textContent="Dialog open",x.className=w,x.textContent="Dialog open",u(S,'Raw `keydown === "Escape"` closes the custom `<div>` cleanly on a US desktop keyboard.'),u(A,'Native `<dialog>` and `popover="auto"` also close cleanly when you press [[Esc]] \u2014 with zero custom `Escape` listener.')):(p.className=M,p.textContent="Closed on Escape",u(F,"Dialog closed \u2014 works on an English desktop keyboard."),x.className=w,x.textContent="Closed cleanly",u(D,"Dialog closed via native `CloseRequest`."));return}if(g==="ime"){i.textContent=L?"Cancel \u65E5\u672C\u8A9E menu":"Dismiss dialog",t==="initial"?(p.className=M,p.textContent="Composing \u306B\u307B\u3093\u3054",x.className=w,x.textContent="Composing \u306B\u307B\u3093\u3054",u(S,"Pressing [[Esc]] here is meant to dismiss the \u65E5\u672C\u8A9E IME candidate menu \u2014 not close the dialog."),u(A,"Native `<dialog>` (and any handler checking `e.isComposing`) lets the browser cancel the IME candidate menu first without closing the dialog.")):(f||(p.className=U,p.textContent="Dialog closed \xB7 draft lost",u(F,'Raw `keydown === "Escape"` ignored `e.isComposing`, closed the dialog, and wiped the note.')),k&&!L?(x.className=w,x.textContent="IME canceled \xB7 draft kept",u(A,"First [[Esc]] canceled only the IME composition. Press [[Esc]] a second time to dismiss the dialog.")):k||(x.className=w,x.textContent="Closed on 2nd Escape",u(D,"Composition had already finished, so the second [[Esc]] dismissed the dialog cleanly.")));return}t==="initial"?(p.className=M,p.textContent="Dialog open",x.className=w,x.textContent="Dialog open",u(S,"Try Android Back, Xbox\xA0[[B]], or VoiceOver Z-scrub above \u2014 they emit a platform `CloseRequest`, not a synthetic `Escape` key."),u(A,'Native `<dialog>` and `popover="auto"` receive platform close gestures directly (and `CloseWatcher` covers custom surfaces where supported).')):(p.className=U,p.textContent=`Stuck open \xB7 ${B} ignored`,u(S,`${B} fired no \`keydown === "Escape"\` event, so the custom \`<div>\` stays trapped on screen.`),x.className=w,x.textContent=`Dismissed via ${B}`,u(D,`Dismissed cleanly by the browser\u2019s native \`CloseRequest\` channel (${B}).`))},h=t=>{g=t,f=!0,k=!0,L=t==="ime",G("initial")};for(let t of b)t.addEventListener("change",()=>{t.checked&&h(t.value)});v.addEventListener("click",()=>{g==="desktop"?(f=!1,k=!1):g==="ime"&&(f=!1,L?L=!1:k=!1),G("fired")});for(let t of z)t.addEventListener("click",()=>{B=t.dataset.closeChannel??"Platform Back",k=!1,G("fired")});I.addEventListener("click",()=>h(g)),this.#a=()=>{let t=b.find(d=>d.checked);t&&h(t.value)},window.addEventListener("pageshow",this.#a),h("desktop")}disconnectedCallback(){this.#a&&(window.removeEventListener("pageshow",this.#a),this.#a=null)}};var Z=["Production","Staging","Preview"],na=0,J=class extends HTMLElement{#e=!1;#a=null;connectedCallback(){if(this.#e)return;this.#e=!0;let r=`axm-explore-${++na}`,c=`${r}-mode`;this.classList.add("axm-proof","surface-page","text-high","border-decorative"),this.setAttribute("data-proof","explore"),this.innerHTML=`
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
            <input type="radio" name="${c}" value="mouse" checked autocomplete="off" />
            <span>Mouse</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${c}" value="keyboard" autocomplete="off" />
            <span>Keyboard</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${c}" value="controller" autocomplete="off" />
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
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-prob-title">
          <div class="axm-compare-head">
            <h4 id="${r}-prob-title" class="axm-card-subhead">Problem: switches on <code>focus</code></h4>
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

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-sol-title">
          <div class="axm-compare-head">
            <h4 id="${r}-sol-title" class="axm-card-subhead">Solution: switches on activation</h4>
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
    `;let a=n=>{let e=this.querySelector(`[data-role="${n}"]`);if(!e)throw new Error(`Missing [data-role="${n}"] in <axm-explore-proof>`);return e},b=[...this.querySelectorAll(`input[name="${c}"]`)],v=a("hint"),i=a("kbd-controls"),C=a("ctrl-controls"),z=a("tab-prev"),I=a("tab-next"),p=a("enter-btn"),O=a("kbd-reset"),_=a("dpad-prev"),F=a("dpad-next"),S=a("commit-btn"),x=a("ctrl-reset"),H=a("prob-badge"),j=a("prob-active"),D=a("prob-list"),A=a("prob-caption"),M=a("sol-badge"),w=a("sol-active"),U=a("sol-list"),g=a("sol-caption"),f=[...D.querySelectorAll("[data-env]")],k=[...U.querySelectorAll("[data-env]")],L="axm-badge surface-page text-strong border-decorative",B="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive",G="axm-badge axm-badge-fail surface-card hue-error text-high border-interactive",h="mouse",t=0,d="Production",y="Production",$=0,P=!1,N=()=>{for(let l of b)l.checked=l.value===h;v.hidden=h!=="mouse",i.hidden=h!=="keyboard",C.hidden=h!=="controller",j.textContent=`Active: ${d}`,w.textContent=`Active: ${y}`;let n=h!=="mouse";if(f.forEach((l,E)=>{let V=l.dataset.env;l.setAttribute("aria-pressed",String(V===d)),l.dataset.scanFocus=String(n&&E===t)}),k.forEach((l,E)=>{let V=l.dataset.env;l.setAttribute("aria-pressed",String(V===y)),l.dataset.scanFocus=String(n&&E===t)}),h==="mouse"){v.textContent="Both cards behave identically with a mouse \u2014 try Keyboard or D-pad / Controller to see them diverge.",H.className=L,H.textContent=d==="Production"?"Same on mouse":`Same on mouse \xB7 ${d}`,M.className=B,M.textContent=y==="Production"?"Same on mouse":`Same on mouse \xB7 ${y}`,u(A,"Behaves identically with a mouse: moving the pointer over Staging never fires `focus`, so clicking Preview hides the bug."),u(g,"Behaves identically with a mouse, because switching waits for explicit activation (`click`, [[Enter]], [[A]]) \u2014 never `focus`.");return}let e=Z[t],o=h==="keyboard"?"[[Enter]]":"[[A]]",s=h==="keyboard"?"Step with [[Tab]] / [[Shift+Tab]]: moving focus immediately mutates the active query target.":"Step with D-pad Up / Down: moving focus immediately mutates the active query target.";$>0?(H.className=G,H.textContent=`${$} unintended switch${$===1?"":"es"}`):(H.className=L,H.textContent="Step focus to reach Preview"),M.className=B,M.textContent=P?`Committed ${y} explicitly`:`0 unintended switches \xB7 viewing ${e}`,u(A,$>0?`Stepping focus across options fired ${$} live environment switch${$===1?"":"es"} before you ever pressed ${o}.`:s),u(g,P?`Browsing left the active target untouched until you explicitly committed ${y}.`:`Focus moved to ${e} while Active stays ${y}. Press ${o} to commit it.`)},T=()=>{t=0,d="Production",y="Production",$=0,P=!1,N()},R=n=>{t=(t+n+Z.length)%Z.length;let e=Z[t];e!==d&&(d=e,$+=1),P=!1,N()},q=()=>{let n=Z[t];d=n,y=n,P=!0,N()};for(let n of b)n.addEventListener("change",()=>{n.checked&&(h=n.value,T())});z.addEventListener("click",()=>R(-1)),I.addEventListener("click",()=>R(1)),p.addEventListener("click",q),O.addEventListener("click",T),_.addEventListener("click",()=>R(-1)),F.addEventListener("click",()=>R(1)),S.addEventListener("click",q),x.addEventListener("click",T),f.forEach((n,e)=>{n.addEventListener("focus",()=>{if(h==="mouse")return;let o=n.dataset.env;t=e,o!==d&&(d=o,$+=1),N()}),n.addEventListener("click",()=>{d=n.dataset.env,t=e,N()})}),k.forEach((n,e)=>{n.addEventListener("focus",()=>{h!=="mouse"&&(t=e,P=!1,N())}),n.addEventListener("click",()=>{y=n.dataset.env,t=e,P=!0,N()})}),this.#a=()=>{let n=b.find(e=>e.checked);n&&(h=n.value,T())},window.addEventListener("pageshow",this.#a),T()}disconnectedCallback(){this.#a&&(window.removeEventListener("pageshow",this.#a),this.#a=null)}};var la=0;function Q(m,r){if(!m||m===document.body||m===document.documentElement)return"document.body";let c=m.tagName.toLowerCase();if(c==="button"||c==="a"||c==="input"||c==="select"||c==="textarea"||r&&r.contains(m)){let a=(m.textContent??"").replace(/\s+/g," ").trim();if(a)return a.length>32?`${a.slice(0,31)}\u2026`:a}return m.id?`<${c}#${m.id}>`:`<${c}>`}function ra(m,r,c){let a=m;if(typeof a.moveBefore=="function")try{a.moveBefore(r,c);return}catch{}m.insertBefore(r,c)}var Y=class extends HTMLElement{#e=!1;#a=null;connectedCallback(){if(this.#e)return;this.#e=!0;let r=`axm-focus-${++la}`,c=`${r}-scene`,a=this.getAttribute("scene")==="boundary"?"boundary":"trigger",b=`${r}-prob-popover`,v=`${r}-sol-popover`;this.classList.add("axm-proof","surface-page","text-high","border-decorative"),this.setAttribute("data-proof","focus"),this.innerHTML=`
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
            <input type="radio" name="${c}" value="trigger" ${a==="trigger"?"checked":""} autocomplete="off" />
            <span>Trigger disappears on resize</span>
          </label>
          <label class="axm-seg-radio">
            <input type="radio" name="${c}" value="boundary" ${a==="boundary"?"checked":""} autocomplete="off" />
            <span>Button disables at list boundary</span>
          </label>
        </fieldset>
      </div>

      <!-- Scenario A: Trigger disappears while popover is open -->
      <div class="axm-compare-grid" data-role="scene-trigger" ${a!=="trigger"?"hidden":""}>
        <article class="axm-compare-card surface-workspace text-high border-decorative axm-anchored-card" aria-labelledby="${r}-trig-prob-title">
          <div class="axm-compare-head">
            <h4 id="${r}-trig-prob-title" class="axm-card-subhead">Problem: invoker-only restore</h4>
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
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-prob-more" popovertarget="${b}">
              More
            </button>
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-prob-widen" aria-pressed="false">
              Hide More (widen row)
            </button>
          </div>
          <div id="${b}" class="axm-picker-popover surface-card text-high border-interactive" popover="auto" role="region" aria-label="Problem overflow menu">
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

        <article class="axm-compare-card surface-workspace text-high border-decorative axm-anchored-card" aria-labelledby="${r}-trig-sol-title">
          <div class="axm-compare-head">
            <h4 id="${r}-trig-sol-title" class="axm-card-subhead">Solution: operation-specific fallback</h4>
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
            <button type="button" class="axm-mini-btn surface-action text-high border-interactive" data-role="trig-sol-more" popovertarget="${v}">
              More
            </button>
            <button type="button" class="axm-mini-btn surface-card text-high border-interactive" data-role="trig-sol-widen" aria-pressed="false">
              Hide More (widen row)
            </button>
          </div>
          <div id="${v}" class="axm-picker-popover surface-card text-high border-interactive" popover="auto" role="group" aria-label="Solution overflow menu">
            <p class="axm-proof-desc text-strong">
              Hide <strong>More</strong> while open, then press
              <kbd class="axm-inline-kbd surface-card text-high border-interactive">Esc</kbd>
              or click <strong>Close</strong>:
            </p>
            <div class="axm-popover-actions">
              <button type="button" class="axm-mini-btn surface-workspace text-high border-interactive" data-role="trig-sol-pop-hide" aria-pressed="false">
                Hide More (widen row)
              </button>
              <button type="button" class="axm-mini-btn surface-action text-high border-interactive" data-role="trig-sol-close" popovertarget="${v}" popovertargetaction="hide" autofocus>
                Close
              </button>
            </div>
          </div>
          <p class="axm-mono text-subtle" data-role="trig-sol-focus">activeElement: (waiting)</p>
        </article>
      </div>

      <!-- Scenario B: Button disables when reaching list boundary -->
      <div class="axm-compare-grid" data-role="scene-boundary" ${a!=="boundary"?"hidden":""}>
        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-bnd-prob-title">
          <div class="axm-compare-head">
            <h4 id="${r}-bnd-prob-title" class="axm-card-subhead">Problem: naive reorder</h4>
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

        <article class="axm-compare-card surface-workspace text-high border-decorative" aria-labelledby="${r}-bnd-sol-title">
          <div class="axm-compare-head">
            <h4 id="${r}-bnd-sol-title" class="axm-card-subhead">Solution: move neighbour + <code>aria-disabled</code></h4>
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
    `;let i=e=>{let o=this.querySelector(`[data-role="${e}"]`);if(!o)throw new Error(`Missing [data-role="${e}"] in <axm-focus-proof>`);return o},C="axm-badge surface-page text-strong border-decorative",z="axm-badge axm-badge-pass surface-card hue-success text-high border-interactive",I="axm-badge axm-badge-fail surface-card hue-error text-high border-interactive",p=[...this.querySelectorAll(`input[name="${c}"]`)],O=i("scene-trigger"),_=i("scene-boundary"),F=e=>{for(let o of p)o.checked=o.value===e;O.hidden=e!=="trigger",_.hidden=e!=="boundary"};for(let e of p)e.addEventListener("change",()=>{e.checked&&F(e.value)});let S=i("trig-prob-more"),x=i("trig-prob-widen"),H=i("trig-prob-pop-hide"),j=this.querySelector(`#${b}`),D=i("trig-prob-close"),A=i("trig-prob-focus"),M=i("trig-prob-badge"),w=!1,U=()=>{w=!w,S.hidden=w,x.setAttribute("aria-pressed",String(w)),H.setAttribute("aria-pressed",String(w))};x.addEventListener("mousedown",e=>e.preventDefault()),x.addEventListener("click",U),H.addEventListener("click",U),D.addEventListener("click",()=>j.hidePopover?.()),j.addEventListener("toggle",e=>{let o=e;if(o.newState==="open")D.focus({preventScroll:!0});else if(o.newState==="closed"){S.focus({preventScroll:!0}),(S.hidden||document.activeElement!==S)&&(document.activeElement?.blur?.(),document.body.focus?.());let s=document.activeElement,l=!s||s===document.body;A.textContent=`activeElement: ${l?"document.body (LOST)":"More"}`,M.className=l?I:C,M.textContent=l?"Focus dropped to body":"Returned to More (still visible)"}});let g=i("trig-sol-session"),f=i("trig-sol-more"),k=i("trig-sol-widen"),L=i("trig-sol-pop-hide"),B=this.querySelector(`#${v}`),G=i("trig-sol-focus"),h=i("trig-sol-badge"),t=!1,d=()=>{t=!t,f.hidden=t,k.setAttribute("aria-pressed",String(t)),L.setAttribute("aria-pressed",String(t))};k.addEventListener("mousedown",e=>e.preventDefault()),k.addEventListener("click",d),L.addEventListener("click",d),f.addEventListener("click",()=>{f.focus({preventScroll:!0})}),B.addEventListener("toggle",e=>{if(e.newState!=="closed")return;let s=document.activeElement;(!s||s===document.body||s===document.documentElement||B.contains(s))&&(f.hidden?g:f).focus({preventScroll:!0});let E=document.activeElement,V=Q(E,g.parentElement??void 0);G.textContent=`activeElement: ${V}`,h.className=z,h.textContent=`Focus -> ${V}`});let y=i("naive-list"),$=i("bnd-prob-focus"),P=i("bnd-prob-badge"),N=()=>{let e=[...y.querySelectorAll("[data-naive-item]")];e.forEach((o,s)=>{let l=o.querySelector("[data-naive-up]"),E=o.querySelector("[data-naive-down]");l&&(l.disabled=s===0),E&&(E.disabled=s===e.length-1)})};y.addEventListener("click",e=>{let o=e.target?.closest("button");if(!o)return;let s=o.closest("[data-naive-item]");s&&(o.hasAttribute("data-naive-up")&&s.previousElementSibling?y.insertBefore(s,s.previousElementSibling):o.hasAttribute("data-naive-down")&&s.nextElementSibling&&y.insertBefore(s.nextElementSibling,s),N(),requestAnimationFrame(()=>{let l=document.activeElement,E=!l||l===document.body;$.textContent=`activeElement: ${E?"document.body (LOST)":Q(l,y)}`,P.className=E?I:C,P.textContent=E?"Focus dropped to body":"Still focused"}))});let T=i("reorder-list"),R=i("reorder-status"),q=i("reorder-badge"),n=()=>{let e=[...T.querySelectorAll("[data-reorder-item]")];e.forEach((o,s)=>{o.querySelector("[data-reorder-up]")?.setAttribute("aria-disabled",String(s===0)),o.querySelector("[data-reorder-down]")?.setAttribute("aria-disabled",String(s===e.length-1))})};T.addEventListener("click",e=>{let o=e.target?.closest("[data-reorder-up], [data-reorder-down]"),s=o?.closest("[data-reorder-item]");if(!o||!s||s.parentElement!==T)return;o.focus({preventScroll:!0});let l=s.dataset.reorderLabel??"Step";if(o.hasAttribute("data-reorder-up")){let W=s.previousElementSibling;if(!W){R.textContent=`${l} is already first.`,q.className=z,q.textContent="Already first \xB7 focus kept";return}ra(T,W,s.nextElementSibling)}else{let W=s.nextElementSibling;if(!W){R.textContent=`${l} is already last.`,q.className=z,q.textContent="Already last \xB7 focus kept";return}ra(T,W,s)}n();let E=[...T.querySelectorAll("[data-reorder-item]")],V=E.indexOf(s)+1;R.textContent=`Moved "${l}" to position ${V} of ${E.length}.`;let K=document.activeElement,aa=!!(K&&T.contains(K));q.className=aa?z:I,q.textContent=aa?`Focus kept on ${Q(K,T)}`:`Focus -> ${Q(K)}`}),this.#a=()=>{let e=p.find(o=>o.checked);e&&F(e.value)},window.addEventListener("pageshow",this.#a)}disconnectedCallback(){this.#a&&(window.removeEventListener("pageshow",this.#a),this.#a=null)}};var oa="axm-interaction-proofs-style";function da(){if(typeof document>"u"||document.getElementById(oa))return;let m=document.createElement("style");m.id=oa,m.textContent=`${ea}
${ta}`,document.head.append(m)}da();typeof customElements<"u"&&(customElements.get("axm-dismiss-proof")||customElements.define("axm-dismiss-proof",X),customElements.get("axm-explore-proof")||customElements.define("axm-explore-proof",J),customElements.get("axm-focus-proof")||customElements.define("axm-focus-proof",Y));
