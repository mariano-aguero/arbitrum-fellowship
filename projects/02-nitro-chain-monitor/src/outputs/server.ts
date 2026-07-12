import { readFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import type { Metrics } from "../snapshot.js";

const here = dirname(fileURLToPath(import.meta.url));
const DIST = join(here, "..", "..", "dashboard", "dist");

const MIME: Record<string, string> = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".ico": "image/x-icon",
};

function serveStatic(url: string, res: ServerResponse): void {
  const clean = url.split("?")[0] || "/";
  const path = clean === "/" ? "/index.html" : clean;
  const filePath = normalize(join(DIST, path));
  if (!filePath.startsWith(DIST)) {
    res.writeHead(403);
    res.end();
    return;
  }
  try {
    const data = readFileSync(filePath);
    res.writeHead(200, { "Content-Type": MIME[extname(filePath)] ?? "application/octet-stream" });
    res.end(data);
  } catch {
    try {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(readFileSync(join(DIST, "index.html")));
    } catch {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(
        "<h1>Dashboard not built</h1><p>Run <code>npm --prefix dashboard run build</code>, " +
          "or <code>npm --prefix dashboard run dev</code> for the live dev server.</p>",
      );
    }
  }
}

export function makeServerOutput(port: number, label: string) {
  const clients = new Set<ServerResponse>();

  const server = createServer((req, res) => {
    if (req.url?.split("?")[0] === "/events") {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      });
      res.write(`event: meta\ndata: ${JSON.stringify({ label })}\n\n`);
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    serveStatic(req.url ?? "/", res);
  });

  server.listen(port);

  const send = (m: Metrics) => {
    const payload = JSON.stringify(m, (_k, v) =>
      typeof v === "bigint" ? v.toString() : v,
    );
    for (const res of clients) res.write(`data: ${payload}\n\n`);
  };

  return { send, close: () => server.close() };
}
