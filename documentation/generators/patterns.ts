import { loadDocsMarkdown, type GeneratorContext } from "./source-doc.ts";

function insertAfterSectionIntro(
  markdown: string,
  headingPrefix: string,
  widgetMarkup: string,
): string {
  const headingIdx = markdown.indexOf(headingPrefix);
  if (headingIdx === -1) {
    throw new Error(
      `Could not locate "${headingPrefix}" in docs/PATTERNS.md while generating patterns chapter.`,
    );
  }
  const nextSubOrRule = markdown.indexOf("\n\n", headingIdx);
  if (nextSubOrRule === -1) {
    return `${markdown}\n\n${widgetMarkup}\n`;
  }
  // Insert right after the opening paragraph under the section heading
  const afterIntro = markdown.indexOf("\n\n", nextSubOrRule + 2);
  const insertPos = afterIntro === -1 ? markdown.length : afterIntro;
  return `${markdown.slice(0, insertPos)}\n\n${widgetMarkup}${markdown.slice(insertPos)}`;
}

export default function generatePatterns({
  repository,
}: GeneratorContext): string {
  let md = loadDocsMarkdown(repository, "PATTERNS.md");

  // Proof 3.2: Overlays & Platform Close Requests (IME / Android Back / Xbox B / VoiceOver Z-scrub)
  md = insertAfterSectionIntro(
    md,
    "## 2. Overlays and Platform Close Requests",
    "<axm-dismiss-proof></axm-dismiss-proof>",
  );

  // Proof 3.4: Focus Continuity & Reorder Boundary (Trigger disappears on resize + List boundary aria-disabled)
  md = insertAfterSectionIntro(
    md,
    "## 5. List Reordering Without Losing Focus",
    'Try both focus-continuity failure modes below — trigger disappearance on resize (§3) and native `disabled` at a list boundary (§5):\n\n<axm-focus-proof scene="trigger"></axm-focus-proof>',
  );

  // Proof 3.3: Exploration vs. Commitment (Mouse / Keyboard / D-pad)
  md = insertAfterSectionIntro(
    md,
    "## 6. Exploration vs. Commitment",
    "<axm-explore-proof></axm-explore-proof>",
  );

  return `${md.trimEnd()}\n\n<script type="module" src="../_media/documentation/components/interaction-proofs.js"></script>\n`;
}
