import { createReadStream, existsSync } from "node:fs";
import { stat } from "node:fs/promises";
import http from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import serverEntry from "./dist/server/server.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const clientDir = resolve(__dirname, "dist/client");
const port = Number(process.env.PORT || 3000);
const host = process.env.HOST || "127.0.0.1";

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function sendNodeResponse(res, response) {
  res.statusCode = response.status;
  response.headers.forEach((value, key) => {
    res.setHeader(key, value);
  });

  if (!response.body) {
    res.end();
    return;
  }

  const reader = response.body.getReader();

  async function pump() {
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) res.write(Buffer.from(value));
      }
      res.end();
    } catch (error) {
      res.destroy(error);
    }
  }

  void pump();
}

async function tryServeStatic(req, res, url) {
  if (!url.pathname.startsWith("/assets/")) return false;

  const requestedPath = normalize(decodeURIComponent(url.pathname));
  const filePath = resolve(join(clientDir, requestedPath));
  if (!filePath.startsWith(clientDir) || !existsSync(filePath)) return false;

  const fileStat = await stat(filePath);
  if (!fileStat.isFile()) return false;

  res.statusCode = 200;
  res.setHeader("content-type", mimeTypes[extname(filePath)] || "application/octet-stream");
  res.setHeader("cache-control", "public, max-age=31536000, immutable");
  createReadStream(filePath).pipe(res);
  return true;
}

function getRequestBody(req) {
  if (req.method === "GET" || req.method === "HEAD") return undefined;
  return req;
}

const server = http.createServer(async (req, res) => {
  try {
    const protocol = req.headers["x-forwarded-proto"] || "https";
    const hostHeader = req.headers.host || "jms.jaydeneducationalcentre.sc.ke";
    const url = new URL(req.url || "/", `${protocol}://${hostHeader}`);

    if (await tryServeStatic(req, res, url)) return;

    const request = new Request(url, {
      method: req.method,
      headers: req.headers,
      body: getRequestBody(req),
      duplex: "half",
    });

    const response = await serverEntry.fetch(request, process.env, {});
    sendNodeResponse(res, response);
  } catch (error) {
    console.error(error);
    res.statusCode = 500;
    res.setHeader("content-type", "text/plain; charset=utf-8");
    res.end("Server error");
  }
});

server.listen(port, host, () => {
  console.log(`JEC Nairobi app listening on ${host}:${port}`);
});
