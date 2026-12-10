import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_CONFIG, generateCSS, solve } from "@design-axioms/color";
import { build } from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const sourceDir = path.join(rootDir, "documentation/components/source");
const outFile = path.join(
  rootDir,
  "documentation/components/interaction-proofs.js",
);
const generatedColorCssPath = path.join(
  sourceDir,
  "color-tokens.generated.css",
);

export async function buildDocsComponents(): Promise<void> {
  // Generate neutral @design-axioms/color tokens & status hues scoped to `.axm-proof`,
  // inheriting `color-scheme` from the host Typebook document so Light / Dark / System
  // switching stays unified without overriding global chrome.
  const solved = solve(DEFAULT_CONFIG);
  const rawColorCss = generateCSS(solved, {
    ...(DEFAULT_CONFIG.keyColors
      ? { keyColors: DEFAULT_CONFIG.keyColors }
      : {}),
    selector: ".axm-proof",
    layer: "axm-proofs",
  });
  const colorCss = rawColorCss.replace(
    /(\.axm-proof\s*\{\s*)color-scheme:\s*light;/,
    "$1color-scheme: inherit;",
  );

  fs.mkdirSync(sourceDir, { recursive: true });
  fs.writeFileSync(
    generatedColorCssPath,
    `/* Generated from @design-axioms/color — do not edit by hand. */\n${colorCss}\n`,
    "utf8",
  );

  await build({
    entryPoints: [path.join(sourceDir, "interaction-proofs.ts")],
    outfile: outFile,
    bundle: true,
    format: "esm",
    platform: "browser",
    target: "es2024",
    minify: true,
    loader: { ".css": "text" },
  });
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]!) === fileURLToPath(import.meta.url);

if (isMain) {
  await buildDocsComponents();
}
