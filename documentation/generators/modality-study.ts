import { loadDocsMarkdown, type GeneratorContext } from "./source-doc.ts";

export default function generateModalityStudy({
  repository,
}: GeneratorContext): string {
  const md = loadDocsMarkdown(repository, "MODALITY-STUDY.md");
  // Ensure dense citation links inside reference tables meet WCAG 2.5.8 (>= 24px target height)
  // without multi-line inline bounding-box overlap across adjacent links.
  const tableTargetCss = [
    "<style>",
    ".prose table td a {",
    "  display: inline-block;",
    "  min-block-size: 24px;",
    "  padding-block: 3px;",
    "  line-height: 1.35;",
    "  margin-block: 2px;",
    "}",
    "</style>",
  ].join("\n");
  return `${md.trimEnd()}\n\n${tableTargetCss}\n`;
}
