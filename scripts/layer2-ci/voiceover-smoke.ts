#!/usr/bin/env node
/**
 * Layer 2 Automated Desktop AT Smoke Runner — macOS VoiceOver (via Guidepup + real Safari).
 *
 * Designed to run nightly / on-demand on GitHub Actions `macos-latest` after
 * `guidepup/setup-action`. Serves `layer2/dist/`, opens the rig in real Safari,
 * starts VoiceOver, traverses stations, captures spoken output, and writes
 * `layer2/reports/ci-voiceover-smoke.{json,md}`.
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createLayer2Server } from "../../layer2/serve.ts";

interface GuidepupVoiceOver {
  start(): Promise<void>;
  stop(): Promise<void>;
  next(): Promise<void>;
  act(): Promise<void>;
  interact(): Promise<void>;
  spokenPhraseLog(): Promise<string[]>;
  clearSpokenPhraseLog(): Promise<void>;
}

interface GuidepupModule {
  voiceOver: GuidepupVoiceOver;
  macOSActivate?: (applicationName: string) => Promise<void>;
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "../..");
const distDir = path.resolve(rootDir, "layer2/dist");
const reportsDir = path.resolve(rootDir, "layer2/reports");

async function loadGuidepup(): Promise<GuidepupModule> {
  const modName = "@guidepup/guidepup";
  return (await import(modName)) as GuidepupModule;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main(): Promise<void> {
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error(
      `Missing ${path.join(distDir, "index.html")}. Run \`pnpm layer2:build\` first.`,
    );
  }

  const { voiceOver, macOSActivate } = await loadGuidepup();
  const server = createLayer2Server({ distDir, reportsDir });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
  const port = (server.address() as AddressInfo).port;
  const url = `http://127.0.0.1:${port}/#station-T-HERO-SMOKE`;

  let spoken: string[] = [];
  try {
    execFileSync("open", ["-a", "Safari", url]);
    await sleep(2500);
    if (typeof macOSActivate === "function") {
      await macOSActivate("Safari");
    }

    await voiceOver.start();
    try {
      await voiceOver.clearSpokenPhraseLog();
      await sleep(1000);
      for (let i = 0; i < 12; i++) {
        await voiceOver.next();
        await sleep(300);
      }
      spoken = await voiceOver.spokenPhraseLog();
    } finally {
      await voiceOver.stop();
    }
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  fs.mkdirSync(reportsDir, { recursive: true });
  const generatedAt = new Date().toISOString();
  const joined = spoken.join(" | ").toLowerCase();
  const ok =
    spoken.length > 0 &&
    (joined.includes("layer 2") ||
      joined.includes("station") ||
      joined.includes("follow") ||
      joined.includes("investigation"));

  const report = {
    runner: "macos-voiceover-guidepup-safari",
    generatedAt,
    buildSha: process.env.GITHUB_SHA ?? "local",
    ok,
    utteranceCount: spoken.length,
    spoken,
  };
  fs.writeFileSync(
    path.join(reportsDir, "ci-voiceover-smoke.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

  const md = [
    `### macOS VoiceOver + Safari (CI Guidepup) — ${generatedAt.slice(0, 10)}`,
    "",
    `- **Build SHA:** \`${report.buildSha}\``,
    `- **Verdict:** **${ok ? "Pass" : "Fail"}** (${spoken.length} utterance(s))`,
    "",
    "```",
    ...(spoken.length > 0 ? spoken : ["(no utterances captured)"]),
    "```",
  ].join("\n");
  fs.writeFileSync(
    path.join(reportsDir, "ci-voiceover-smoke.md"),
    `${md}\n`,
    "utf8",
  );

  console.log(md);
  if (!ok) {
    console.error("VoiceOver smoke did not capture expected rig utterances.");
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
