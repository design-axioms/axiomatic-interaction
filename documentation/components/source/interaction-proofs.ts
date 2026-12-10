import colorCss from "./color-tokens.generated.css";
import proofsCss from "./proofs.css";
import { AxmDismissProof } from "./dismiss-proof.ts";
import { AxmExploreProof } from "./explore-proof.ts";
import { AxmFocusProof } from "./focus-proof.ts";

const STYLE_ID = "axm-interaction-proofs-style";

function ensureProofStyles(): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `${colorCss}\n${proofsCss}`;
  document.head.append(style);
}

ensureProofStyles();

if (typeof customElements !== "undefined") {
  if (!customElements.get("axm-dismiss-proof")) {
    customElements.define("axm-dismiss-proof", AxmDismissProof);
  }
  if (!customElements.get("axm-explore-proof")) {
    customElements.define("axm-explore-proof", AxmExploreProof);
  }
  if (!customElements.get("axm-focus-proof")) {
    customElements.define("axm-focus-proof", AxmFocusProof);
  }
}
