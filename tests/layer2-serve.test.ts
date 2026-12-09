import assert from "node:assert/strict";
import fs from "node:fs";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { createLayer2Server } from "../layer2/serve.ts";

describe("layer2/serve.ts POST /api/report write-back endpoint", () => {
  let tmpDir: string;
  let distDir: string;
  let reportsDir: string;
  let server: ReturnType<typeof createLayer2Server>;
  let baseUrl: string;

  before(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "axm-layer2-serve-"));
    distDir = path.join(tmpDir, "dist");
    reportsDir = path.join(tmpDir, "reports");
    fs.mkdirSync(distDir, { recursive: true });
    fs.writeFileSync(
      path.join(distDir, "index.html"),
      "<!doctype html><title>Rig</title>",
      "utf8",
    );

    server = createLayer2Server({ distDir, reportsDir });
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("saves submitted JSON and Markdown reports into reportsDir with sanitized platform slug", async () => {
    const markdown =
      "### Xbox Edge — 2026-12-08\n\n| Station | Verdict |\n| `T-CLOSE-REQ` | **Pass** |";
    const res = await fetch(`${baseUrl}/api/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        platform: "Xbox Edge / ../evil",
        markdown,
        report: {
          profile: "Xbox Edge",
          stations: { "T-CLOSE-REQ": { verdict: "Pass" } },
        },
      }),
    });
    assert.equal(res.status, 200);
    const body = (await res.json()) as {
      ok: boolean;
      markdownFile: string;
      jsonFile: string;
      markdownPath: string;
    };
    assert.equal(body.ok, true);
    assert.match(body.markdownFile, /xbox-edge-evil\.md$/);
    assert.match(body.jsonFile, /xbox-edge-evil\.json$/);
    assert.ok(body.markdownPath.startsWith("layer2/reports/"));

    const savedMd = fs.readFileSync(
      path.join(reportsDir, body.markdownFile),
      "utf8",
    );
    assert.equal(savedMd.trim(), markdown);

    const savedJson = JSON.parse(
      fs.readFileSync(path.join(reportsDir, body.jsonFile), "utf8"),
    ) as { platform: string; markdown: string };
    assert.equal(savedJson.platform, "Xbox Edge / ../evil");
    assert.equal(savedJson.markdown, markdown);
  });

  it("rejects empty markdown with 400 and GET /api/report with 405", async () => {
    const badRes = await fetch(`${baseUrl}/api/report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ platform: "Android", markdown: "   " }),
    });
    assert.equal(badRes.status, 400);

    const getRes = await fetch(`${baseUrl}/api/report`);
    assert.equal(getRes.status, 405);
  });
});
