import {
  isElementVisible,
  isScrollableContainer,
  parseTabIndex,
} from "./dom.ts";
import type { RecoveredScrollRegion } from "./types.ts";

const excluded =
  '[hidden], [inert], [aria-hidden="true" i], axm-devtools, [data-axm-mechanical]';
const nativeStops =
  'button, input, select, textarea, a[href], iframe, [contenteditable]:not([contenteditable="false" i]), audio[controls], video[controls], details > summary:first-of-type';

// Follow slot assignment so a shadow scrollport sees its slotted controls,
// and the Tab probe visits those controls in the same order, exactly once.
function* elements(root: Element): Generator<Element> {
  yield root;
  const Slot = root.ownerDocument.defaultView?.HTMLSlotElement;
  if (Slot && root instanceof Slot && root.assignedNodes().length) {
    for (const child of root.assignedElements()) yield* elements(child);
    return;
  }
  for (const child of (root.shadowRoot ?? root).children)
    yield* elements(child);
}

function rendered(el: Element): boolean {
  for (let node: Element | null = el; node;) {
    if (node.matches(excluded)) return false;
    node =
      node.assignedSlot ??
      node.parentElement ??
      (node.getRootNode() as ShadowRoot).host;
  }
  return (
    el.getClientRects().length > 0 &&
    el.ownerDocument.defaultView?.getComputedStyle(el).visibility ===
      "visible" &&
    (typeof el.checkVisibility !== "function" ||
      el.checkVisibility({ visibilityProperty: true }))
  );
}

function sequential(el: Element, includeBareScrollports: boolean): boolean {
  // :disabled includes fieldset inheritance and the first legend exception.
  if (el.matches(':disabled, input[type="hidden" i]')) return false;
  const tabindex = parseTabIndex(el.getAttribute("tabindex"));
  if (tabindex !== null) return tabindex >= 0 && rendered(el);
  if (el.matches(nativeStops)) return rendered(el);
  // Layout will give the innermost bare scrollport a stop. It counts for
  // its ancestors, but isn't a reliable starting point for a real Tab walk.
  return includeBareScrollports && candidate(el);
}

function candidate(el: Element): el is HTMLElement {
  // Avoid style reads on every inline token in e.g. a syntax-highlighted listing.
  if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)
    return false;
  if (
    el.matches(`html, body, ${nativeStops}`) ||
    !isScrollableContainer(el) ||
    !isElementVisible(el) ||
    !rendered(el)
  )
    return false;
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function hasSequentialFocusableDescendant(region: HTMLElement): boolean {
  for (const el of elements(region)) {
    if (el !== region && sequential(el, true)) return true;
  }
  return false;
}

export function recoverScrollRegions(root: Element): RecoveredScrollRegion[] {
  const regions: RecoveredScrollRegion[] = [];
  for (const el of elements(root)) {
    if (!candidate(el)) continue;
    regions.push({
      el,
      tabindex: parseTabIndex(el.getAttribute("tabindex")),
      hasSequentialFocusableDescendant: hasSequentialFocusableDescendant(el),
    });
  }
  return regions;
}

/** Document-wide order: a probe's preceding stop can be outside the audit root. */
export function getScrollProbeOrder(doc: Document) {
  const order = [...elements(doc.documentElement)];
  const positiveTabindex = order.some(
    (el) => (parseTabIndex(el.getAttribute("tabindex")) ?? 0) > 0,
  );
  const stops = positiveTabindex
    ? []
    : order.filter((el) => sequential(el, false));
  return { order, positiveTabindex, stops };
}
