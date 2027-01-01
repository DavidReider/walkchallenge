// Local test server: node dev.mjs  (add --reset for fresh sample data)
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { handle } from "./netlify/lib/handle.mjs";

const FILE = new URL("./dev-data.json", import.meta.url);
const ROOT = new URL("./public", import.meta.url);
const TYPES = { html: "text/html", css: "text/css", js: "text/javascript" };

function sample() {
  const data = {};
  for (const [name, emoji] of [["David", "🏃"], ["Maya", "🦄"], ["Grandpa Joe", "🐢"], ["Priya", "🔥"], ["Sam", "🐕"]]) {
    const days = {}, base = 4000 + Math.random() * 6000;
    for (let d = new Date("2026-10-01T12:00Z"); d < new Date("2027-04-01"); d.setUTCDate(d.getUTCDate() + 1))
      days[d.toISOString().slice(0, 10)] = Math.round(base + Math.random() * 5000);
    data[encodeURIComponent(name.toLowerCase())] = { name, emoji, days };
  }
  return data;
}

if (process.argv.includes("--reset") || !existsSync(FILE)) writeFileSync(FILE, JSON.stringify(sample()));
const data = JSON.parse(readFileSync(FILE));
const save = () => writeFileSync(FILE, JSON.stringify(data));

// stands in for Netlify Blobs
const store = {
  list: async () => ({ blobs: Object.keys(data).map(key => ({ key })) }),
  get: async key => data[key] ? structuredClone(data[key]) : null,
  setJSON: async (key, value) => { data[key] = value; save(); },
  delete: async key => { delete data[key]; save(); }
};

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/steps") {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const request = new Request(url, { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
    const out = await handle(request, store, "test");
    res.writeHead(out.status, Object.fromEntries(out.headers));
    return res.end(await out.text());
  }
  const path = url.pathname === "/" ? "/index.html" : url.pathname;
  try {
    const file = await readFile(new URL(ROOT.href + path));
    res.writeHead(200, { "content-type": `${TYPES[path.split(".").pop()] || "application/octet-stream"}; charset=utf-8` });
    res.end(file);
  } catch {
    res.writeHead(404); res.end("Not found");
  }
}).listen(8888, () => console.log("Open http://localhost:8888/#test"));
