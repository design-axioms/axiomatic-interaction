import { loadDocsMarkdown, type GeneratorContext } from "./source-doc.ts";

export default function generateLayer2Protocol({
  repository,
}: GeneratorContext): string {
  const md = loadDocsMarkdown(repository, "LAYER-2-PROTOCOL.md");
  const rigBanner = [
    "> [!NOTE]",
    "> **Launch the standalone 7-Station Rig:** [Open the isolated Layer 2 Qualification Rig](/rig/index.html) directly in this browser (zero Typebook shell or reactive color stylesheet, so assistive technology and close-request tests stay unconfounded). On hosted previews, **Copy Markdown** is live; for direct host write-back (`POST /api/report`), run `pnpm layer2:serve` locally.",
  ].join("\n");

  const firstRule = md.indexOf("\n---\n");
  if (firstRule === -1) {
    return `${md.trimEnd()}\n\n${rigBanner}\n`;
  }
  return `${md.slice(0, firstRule)}\n\n${rigBanner}${md.slice(firstRule)}`;
}
