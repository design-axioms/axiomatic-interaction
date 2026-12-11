import fs from "node:fs";
import path from "node:path";

export interface GeneratorContext {
  readonly repository: string;
}

/**
 * Reads a canonical Markdown document from `docs/` and rewrites repository-relative
 * links so they resolve cleanly inside Typebook's `getting-started/*.html` section.
 */
export function loadDocsMarkdown(
  repository: string,
  docFilename: string,
): string {
  const fullPath = path.join(repository, "docs", docFilename);
  const raw = fs.readFileSync(fullPath, "utf8");

  return (
    raw
      // Cross-doc links between canonical docs/*.md files -> Typebook guide chapters
      .replace(/\]\(\.\/PATTERNS\.md(#[^)]+)?\)/g, "](patterns.md$1)")
      .replace(
        /\]\(\.\/LAYER-2-PROTOCOL\.md(#[^)]+)?\)/g,
        "](layer2-protocol.md$1)",
      )
      .replace(
        /\]\(\.\/LAYER-2-EVIDENCE\.md(#[^)]+)?\)/g,
        "](verification.md$1)",
      )
      .replace(
        /\]\(\.\/MODALITY-STUDY\.md(#[^)]+)?\)/g,
        "](modality-study.md$1)",
      )
      // Isolated Layer 2 rig link -> standalone /rig/index.html (resolved relative to page)
      .replace(/\]\(\.\.\/layer2\/index\.html\)/g, "](/rig/index.html)")
      // Directory link to scripts/layer2-ci/ -> concrete source file in Typebook Files view
      .replace(
        /\]\(\.\.\/scripts\/layer2-ci\/\)/g,
        "](../../scripts/layer2-ci/nvda-smoke.ts)",
      )
      // Repo-root source file links (from docs/ -> ../foo becomes ../../foo from documentation/guides/)
      .replace(/\]\(\.\.\/(packages|\.github|scripts|bin)\//g, "](../../$1/")
  );
}
