import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const defaultDistDir = path.resolve(__dirname, "dist");
const defaultReportsDir = path.resolve(__dirname, "reports");
const MAX_REPORT_BYTES = 512 * 1024;

const MIME_TYPES: Readonly<Record<string, string>> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function parsePort(argv: readonly string[]): number {
  const portFlagIdx = argv.indexOf("--port");
  if (portFlagIdx !== -1) {
    const raw = argv[portFlagIdx + 1];
    const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
    if (Number.isInteger(parsed) && parsed > 0 && parsed <= 65535) {
      return parsed;
    }
  }
  const envPort = process.env.PORT
    ? Number.parseInt(process.env.PORT, 10)
    : NaN;
  if (Number.isInteger(envPort) && envPort > 0 && envPort <= 65535) {
    return envPort;
  }
  return 4339;
}

function getLanIpv4Addresses(): readonly {
  readonly iface: string;
  readonly address: string;
}[] {
  const interfaces = os.networkInterfaces();
  const out: { readonly iface: string; readonly address: string }[] = [];
  for (const [iface, infos] of Object.entries(interfaces)) {
    if (!infos) continue;
    for (const info of infos) {
      if (info.family === "IPv4" && !info.internal) {
        out.push({ iface, address: info.address });
      }
    }
  }
  return out;
}

function slugifyPlatform(raw: unknown): string {
  const str = typeof raw === "string" ? raw : "unknown";
  const slug = str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || "unknown";
}

function sendJson(
  res: http.ServerResponse,
  statusCode: number,
  body: Record<string, unknown>,
): void {
  const json = JSON.stringify(body);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(json);
}

export interface CreateLayer2ServerOptions {
  readonly distDir?: string | undefined;
  readonly reportsDir?: string | undefined;
}

export function createLayer2Server(
  options: CreateLayer2ServerOptions = {},
): http.Server {
  const distDir = path.resolve(options.distDir ?? defaultDistDir);
  const reportsDir = path.resolve(options.reportsDir ?? defaultReportsDir);

  return http.createServer((req, res) => {
    const rawUrlPath = (req.url ?? "/").split("?")[0] ?? "/";
    let decoded: string;
    try {
      decoded = decodeURIComponent(rawUrlPath);
    } catch {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    if (decoded === "/api/report") {
      if (req.method === "OPTIONS") {
        res.writeHead(204, {
          Allow: "POST, OPTIONS",
          "Cache-Control": "no-store",
        });
        res.end();
        return;
      }
      if (req.method !== "POST") {
        sendJson(res, 405, { ok: false, error: "Method Not Allowed" });
        return;
      }

      const chunks: Buffer[] = [];
      let totalBytes = 0;
      let aborted = false;

      req.on("data", (chunk: Buffer) => {
        if (aborted) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_REPORT_BYTES) {
          aborted = true;
          sendJson(res, 413, { ok: false, error: "Report payload too large" });
          req.destroy();
          return;
        }
        chunks.push(chunk);
      });

      req.on("end", () => {
        if (aborted) return;
        let payload: Record<string, unknown>;
        try {
          const parsed: unknown = JSON.parse(
            Buffer.concat(chunks).toString("utf8"),
          );
          if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
            sendJson(res, 400, {
              ok: false,
              error: "Expected a JSON object payload",
            });
            return;
          }
          payload = parsed as Record<string, unknown>;
        } catch {
          sendJson(res, 400, { ok: false, error: "Invalid JSON body" });
          return;
        }

        const markdown =
          typeof payload.markdown === "string" ? payload.markdown.trim() : "";
        if (!markdown) {
          sendJson(res, 400, {
            ok: false,
            error: "Missing non-empty 'markdown' field",
          });
          return;
        }

        const platform =
          typeof payload.platform === "string" && payload.platform.trim()
            ? payload.platform.trim()
            : "unknown";
        const platformSlug = slugifyPlatform(platform);
        const savedAt = new Date().toISOString();
        const stamp = savedAt.replace(/[:.]/g, "-");
        const baseName = `${stamp}-${platformSlug}`;
        const mdFile = `${baseName}.md`;
        const jsonFile = `${baseName}.json`;
        const mdFullPath = path.resolve(reportsDir, mdFile);
        const jsonFullPath = path.resolve(reportsDir, jsonFile);

        if (
          !mdFullPath.startsWith(reportsDir + path.sep) ||
          !jsonFullPath.startsWith(reportsDir + path.sep)
        ) {
          sendJson(res, 403, { ok: false, error: "Invalid report path" });
          return;
        }

        try {
          fs.mkdirSync(reportsDir, { recursive: true });
          fs.writeFileSync(mdFullPath, `${markdown}\n`, "utf8");
          fs.writeFileSync(
            jsonFullPath,
            `${JSON.stringify(
              {
                savedAt,
                platform,
                report: payload.report ?? null,
                markdown,
              },
              null,
              2,
            )}\n`,
            "utf8",
          );
          console.log(
            `[layer2] Saved report for "${platform}" -> layer2/reports/${mdFile}`,
          );
          sendJson(res, 200, {
            ok: true,
            savedAt,
            platform,
            markdownFile: mdFile,
            jsonFile,
            markdownPath: `layer2/reports/${mdFile}`,
            jsonPath: `layer2/reports/${jsonFile}`,
          });
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: `Failed to save report: ${err instanceof Error ? err.message : String(err)}`,
          });
        }
      });
      return;
    }

    const relPath =
      decoded === "/" ? "index.html" : decoded.replace(/^\/+/, "");
    const resolved = path.resolve(distDir, relPath);

    if (!resolved.startsWith(distDir + path.sep) && resolved !== distDir) {
      res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Forbidden");
      return;
    }

    let filePath = resolved;
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] ?? "application/octet-stream";

    res.writeHead(200, {
      "Content-Type": contentType,
      "Cache-Control": "no-store",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

const isMain =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]!) === fileURLToPath(import.meta.url);

if (isMain) {
  if (!fs.existsSync(path.join(defaultDistDir, "index.html"))) {
    console.error(
      `Missing built Layer 2 bundle at ${path.join(defaultDistDir, "index.html")}.\nRun "pnpm layer2:build" first.`,
    );
    process.exit(1);
  }

  const port = parsePort(process.argv.slice(2));
  const host = "0.0.0.0";
  const server = createLayer2Server();

  server.listen(port, host, () => {
    const lanUrls = getLanIpv4Addresses();
    console.log("\nAxiomatic Pillar 3 — Layer 2 Qualification Rig");
    console.log(`Serving: ${defaultDistDir}`);
    console.log(`  Local: http://127.0.0.1:${port}/`);
    if (lanUrls.length > 0) {
      for (const entry of lanUrls) {
        console.log(`  LAN (${entry.iface}): http://${entry.address}:${port}/`);
      }
    } else {
      console.log("  LAN:   (no non-internal IPv4 interfaces detected)");
    }
    console.log(
      `  Write-back: POST /api/report -> ${defaultReportsDir}/<timestamp>-<platform>.{md,json}`,
    );
    console.log(
      "\nOpen a LAN URL from iOS, Android, Xbox Edge, or Windows on the same network.",
    );
    console.log("Press Ctrl+C to stop.\n");
  });

  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
