// Opens every built page in Chrome at desktop and phone width and fails if:
//   - text is too close to its background color to read (under 3:1 contrast)
//   - the page scrolls sideways
//   - a stylesheet, script, image or other file from this site doesn't load
//
// Usage: npm run build && npm run check:pages
// Needs Google Chrome installed. Requests to other sites are blocked, so the
// result doesn't depend on them (gallery photos and widgets aren't checked).
// Text on top of a photo is compared with the background color behind the
// photo, because the photo itself can't be measured.
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";

const DIST = path.resolve("dist");
const MIN_CONTRAST = 3;
const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900 },
  { name: "phone", width: 390, height: 844 },
];
const TABS_PER_VIEWPORT = 3;

const BLANK_IMAGE = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".svg": "image/svg+xml",
};

if (!fs.existsSync(path.join(DIST, "index.html"))) {
  console.error("No dist/ folder found. Run `npm run build` first.");
  process.exit(1);
}

const pages = fs
  .readdirSync(DIST, { recursive: true })
  .map((f) => f.split(path.sep).join("/"))
  .filter((f) => f === "404.html" || f === "index.html" || f.endsWith("/index.html"))
  // redirect stubs have nothing to look at
  .filter((f) => !/http-equiv="refresh"/i.test(fs.readFileSync(path.join(DIST, f), "utf8")))
  .map((f) => "/" + f.replace(/index\.html$/, ""))
  .sort();

const server = http.createServer((req, res) => {
  let file = path.join(DIST, decodeURIComponent(new URL(req.url, "http://localhost").pathname));
  if (file.startsWith(DIST) && fs.existsSync(file) && fs.statSync(file).isDirectory()) {
    file = path.join(file, "index.html");
  }
  if (!file.startsWith(DIST) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = `http://127.0.0.1:${server.address().port}`;

// Runs inside the page.
function inspect(minContrast) {
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  // Any CSS color (oklch included) to [r, g, b, alpha 0-1]
  const rgba = (color) => {
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const blend = (top, alpha, under) => under.map((v, i) => v * (1 - alpha) + top[i] * alpha);
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  const unreadable = new Map();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = walker.currentNode.data.trim();
    const el = walker.currentNode.parentElement;
    // Skip emoji and punctuation: they have their own colors or are decoration
    if (!/[\p{L}\p{N}]/u.test(text) || el.closest("script, style, noscript")) continue;
    if (!el.getClientRects().length || getComputedStyle(el).visibility !== "visible") continue;

    const layers = [];
    for (let n = el; n; n = n.parentElement) {
      const layer = rgba(getComputedStyle(n).backgroundColor);
      if (layer[3] > 0) layers.push(layer);
      if (layer[3] === 1) break;
    }
    let bg = [255, 255, 255];
    for (const layer of layers.reverse()) bg = blend(layer, layer[3], bg);

    const color = rgba(getComputedStyle(el).color);
    const [a, b] = [luminance(blend(color, color[3], bg)), luminance(bg)];
    const contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (contrast < minContrast) {
      const tag = el.tagName.toLowerCase();
      const seen = unreadable.get(tag) ?? { count: 0, contrast, text: text.slice(0, 50) };
      seen.count++;
      unreadable.set(tag, seen);
    }
  }

  const root = document.documentElement;
  return {
    unreadable: [...unreadable].map(([tag, v]) => ({ tag, ...v })),
    overflow: root.scrollWidth - root.clientWidth,
  };
}

const problems = [];
const browser = await chromium.launch({ channel: "chrome" });

async function checkPages(viewport, urls) {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: "reduce",
  });
  await context.route("**/*", (route) => {
    const url = route.request().url();
    if (url.startsWith(origin) || url.startsWith("data:")) return route.continue();
    // Stand in for images on other sites: a broken image is laid out differently
    if (route.request().resourceType() === "image") {
      return route.fulfill({ contentType: "image/gif", body: BLANK_IMAGE });
    }
    return route.abort();
  });
  const tab = await context.newPage();
  let current = "";
  const report = (message) => problems.push(`${current} (${viewport.name}): ${message}`);
  tab.on("response", (res) => {
    const { pathname } = new URL(res.url());
    // /api/* is answered by the Worker, which isn't running here
    if (res.status() >= 400 && !pathname.startsWith("/api/")) report(`missing file ${pathname}`);
  });

  for (const url of urls) {
    current = url;
    await tab.goto(origin + url, { waitUntil: "load" });
    const { unreadable, overflow } = await tab.evaluate(inspect, MIN_CONTRAST);
    for (const u of unreadable) {
      report(`unreadable <${u.tag}> text, ${u.count} place(s), contrast ${u.contrast.toFixed(1)}:1, e.g. "${u.text}"`);
    }
    if (overflow > 0) report(`page scrolls sideways by ${overflow}px`);
  }
  await context.close();
}

try {
  await Promise.all(
    VIEWPORTS.flatMap((viewport) =>
      Array.from({ length: TABS_PER_VIEWPORT }, (_, i) =>
        checkPages(viewport, pages.filter((_, j) => j % TABS_PER_VIEWPORT === i)),
      ),
    ),
  );
} finally {
  await browser.close();
  server.close();
}

if (problems.length) {
  console.error(`Found ${problems.length} problem(s) on ${pages.length} pages:\n`);
  for (const p of problems.sort()) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`Checked ${pages.length} pages at ${VIEWPORTS.length} sizes. No problems found.`);
