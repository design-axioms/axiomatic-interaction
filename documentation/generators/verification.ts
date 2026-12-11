import { loadDocsMarkdown, type GeneratorContext } from "./source-doc.ts";

export default function generateVerification({
  repository,
}: GeneratorContext): string {
  return loadDocsMarkdown(repository, "LAYER-2-EVIDENCE.md");
}
