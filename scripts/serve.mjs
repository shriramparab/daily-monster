import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const dist = new URL("../dist/", import.meta.url), types = { html: "text/html", js: "text/javascript", css: "text/css", woff2: "font/woff2", svg: "image/svg+xml" };
createServer(async (req, res) => {
  const path = new URL(req.url, "http://x").pathname.replace(/^\/$/, "/index.html");
  try { const body = await readFile(new URL("." + path, dist)); res.writeHead(200, { "content-type": types[path.split(".").pop()] ?? "text/plain", "cache-control": "no-store" }); res.end(body); }
  catch { res.writeHead(404); res.end("Not found"); }
}).listen(4173, "127.0.0.1", () => console.log("http://localhost:4173"));
