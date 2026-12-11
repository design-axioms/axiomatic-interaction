/**
 * Safely renders inline prose containing backtick-wrapped code (`foo()`) and
 * double-bracketed keycaps ([[Esc]]) into real <code> / <kbd> DOM nodes.
 * Uses only createElement / textContent (zero innerHTML).
 */
export function setRichText(el: HTMLElement, text: string): void {
  const frag = document.createDocumentFragment();
  const re = /(`[^`]+`|\[\[[^\]]+\]\])/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      frag.append(document.createTextNode(text.slice(last, match.index)));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      const code = document.createElement("code");
      code.textContent = token.slice(1, -1);
      frag.append(code);
    } else {
      const kbd = document.createElement("kbd");
      kbd.className =
        "axm-inline-kbd surface-card text-high border-interactive";
      kbd.textContent = token.slice(2, -2);
      frag.append(kbd);
    }
    last = match.index + token.length;
  }
  if (last < text.length) {
    frag.append(document.createTextNode(text.slice(last)));
  }
  el.replaceChildren(frag);
}
