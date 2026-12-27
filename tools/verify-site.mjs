import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const PLAYWRIGHT_PATH =
  "C:/Users/feeli/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright";
const { chromium } = require(PLAYWRIGHT_PATH);

const ROOT = path.resolve(process.cwd());
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".glb": "model/gltf-binary",
  ".mp4": "video/mp4",
  ".txt": "text/plain; charset=utf-8"
};

function startServer() {
  const server = http.createServer((req, res) => {
    const urlPath = (req.url || "/").split("?")[0];
    const rel = urlPath === "/" ? "index.html" : decodeURIComponent(urlPath.replace(/^\/+/, ""));
    const fullPath = path.resolve(ROOT, rel);
    if (!fullPath.startsWith(ROOT)) {
      res.writeHead(403);
      return res.end("Forbidden");
    }
    fs.stat(fullPath, (err, stats) => {
      if (err || !stats.isFile()) {
        res.writeHead(404);
        return res.end("Not found");
      }
      const ext = path.extname(fullPath).toLowerCase();
      const ct = MIME[ext] || "application/octet-stream";
      const range = req.headers.range;
      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
        if (Number.isNaN(start) || start >= stats.size || end >= stats.size) {
          res.writeHead(416, { "Content-Range": `bytes */${stats.size}` });
          return res.end();
        }
        res.writeHead(206, {
          "Content-Range": `bytes ${start}-${end}/${stats.size}`,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Content-Type": ct,
          "Cache-Control": "no-store"
        });
        fs.createReadStream(fullPath, { start, end }).pipe(res);
      } else {
        res.writeHead(200, {
          "Accept-Ranges": "bytes",
          "Content-Length": stats.size,
          "Content-Type": ct,
          "Cache-Control": "no-store"
        });
        fs.createReadStream(fullPath).pipe(res);
      }
    });
  });

  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

async function runTests() {
  const { server, url } = await startServer();
  const browser = await chromium.launch({ channel: "msedge", headless: true });

  const errors = [];
  const failedReqs = [];

  try {
    // 1. Desktop 1440x900 full end-to-end flow
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(`console.error: ${msg.text()}`);
    });
    page.on("response", (res) => {
      if (res.status() >= 400) failedReqs.push(`${res.status()} ${res.url()}`);
    });

    async function safeClick(sel) {
      const loc = page.locator(sel).first();
      await loc.waitFor({ state: "visible", timeout: 8000 });
      await loc.click({ force: true });
    }

    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#intro-portal-enter-btn", { state: "visible" });
    await page.waitForTimeout(350);
    await safeClick("#intro-portal-enter-btn");
    await page.waitForSelector("#intro-portal", { state: "hidden", timeout: 10000 });
    await page.waitForTimeout(600);

    // Check glossy obsidian crimson robot & original brain video active
    const robotSrc = await page.getAttribute("#robot-image", "src");
    assert.equal(robotSrc, "assets/images/robot-obsidian-crimson-4k.png?v=20261222");
    const brainSrc = await page.getAttribute("#hologram-brain-video", "src");
    assert.equal(brainSrc, "assets/videos/hologram-brain.mp4");
    const heroOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    );
    assert.ok(heroOverflow, "Desktop 1440x900 should have zero horizontal overflow");

    // Copy developer.py code card
    await safeClick("#copy-code-btn");
    await page.waitForTimeout(150);
    const copyLabel = (await page.textContent("#copy-code-btn")).trim();
    assert.ok(copyLabel.includes("Copiado"), `Expected copied feedback, got: ${copyLabel}`);

    // Open neural network via brain hotspot (which floats smoothly with ambient idle motion)
    await safeClick("#brain-hotspot");
    await page.waitForTimeout(450);
    assert.equal(await page.getAttribute("body", "data-scene-state"), "open");
    assert.equal(await page.locator("#network-nodes-layer .fan-node").count(), 6);

    // Verify expanding click ripple wave element & equalizer bars exist cleanly
    assert.equal(await page.locator("#sound-toggle-btn .sound-eq i").count(), 3);

    // Open "habilidades" via neural node & test filter pills
    await safeClick('#network-nodes-layer [data-section="habilidades"]');
    await page.waitForTimeout(700);
    assert.equal(await page.getAttribute("body", "data-scene-state"), "section");
    assert.equal(await page.locator("#panel-quick-nav").isVisible(), false);
    assert.equal(await page.locator("#panel-footer-stepper").count(), 0);

    // Verify solid opaque crimson-obsidian panel background (no bleed-through)
    const panelBg = await page.locator("#section-panel").evaluate(
      (el) => getComputedStyle(el).backgroundColor
    );
    assert.equal(panelBg, "rgb(15, 3, 5)", `Expected opaque panel background #0f0305, got ${panelBg}`);

    await safeClick('[data-skill-filter="g0"]');
    await page.waitForTimeout(120);
    assert.equal(await page.locator(".info-card.is-filtered-out").count(), 2);
    await safeClick('[data-skill-filter="all"]');

    // Verify interactive Engineering & 3D Effects Lab tabs + copy inside Habilidades
    assert.equal(await page.locator("#eng-lab .eng-tab-btn").count(), 3);
    await safeClick('[data-eng-copy="0"]');
    await page.waitForTimeout(120);
    assert.ok((await page.textContent('[data-eng-copy="0"]')).includes("Copiado"));
    await safeClick('[data-eng-tab="stack"]');
    assert.equal(await page.locator("#eng-lab .eng-stack-table tbody tr").count(), 6);
    await safeClick('[data-eng-tab="arch"]');
    assert.equal(await page.locator("#eng-lab .eng-arch-grid").count(), 1);
    await safeClick('[data-eng-tab="effects"]');

    // Open "lideranca" via top nav & test accordion toggle
    await safeClick('#primary-nav [data-nav-section="lideranca"]');
    await page.waitForTimeout(700);
    const secondAccBtn = page.locator(".accordion-trigger").nth(1);
    await secondAccBtn.click({ force: true });
    assert.equal(await secondAccBtn.getAttribute("aria-expanded"), "true");

    // Open "projetos" via top nav & test Lightbox + 2x Zoom
    await safeClick('#primary-nav [data-nav-section="projetos"]');
    await page.waitForTimeout(700);
    await page.locator(".project-thumb-btn").first().click({ force: true });
    await page.waitForSelector("#image-lightbox", { state: "visible" });
    await safeClick("#lightbox-zoom-btn");
    assert.equal(await page.getAttribute("#lightbox-zoom-btn", "aria-pressed"), "true");
    await safeClick("#lightbox-next-btn");
    assert.equal(await page.textContent("#lightbox-counter"), "2 / 3");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#image-lightbox", { state: "hidden" });

    // Open "contato" via top nav & test Copy channel button
    await safeClick('#primary-nav [data-nav-section="contato"]');
    await page.waitForTimeout(700);
    const copyEmailBtn = page.locator("[data-copy-value]").first();
    await copyEmailBtn.click({ force: true });
    await page.waitForTimeout(100);
    assert.ok((await copyEmailBtn.textContent()).includes("Copiado"));

    // Return to network, close back to idle
    await safeClick("#back-to-network-btn");
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    assert.equal(await page.getAttribute("body", "data-scene-state"), "idle");

    // Open section from top nav & verify smart "Voltar ao início" label
    await safeClick('#primary-nav [data-nav-section="sobre"]');
    await page.waitForSelector("#section-panel-backdrop.is-open", { state: "visible", timeout: 8000 });
    await page.waitForTimeout(250);
    const backLblNav = (await page.textContent("#back-to-network-label")).trim();
    assert.equal(backLblNav, "Voltar ao início");
    await safeClick("#back-to-network-btn");
    await page.waitForFunction(() => document.body.getAttribute("data-scene-state") === "idle", null, {
      timeout: 6000
    });
    assert.equal(await page.getAttribute("body", "data-scene-state"), "idle");

    // Confirm #palette-toggle-btn is hidden visually while Ctrl+K keyboard shortcut opens palette
    assert.equal(await page.locator("#palette-toggle-btn").isVisible(), false);
    await page.keyboard.press("Control+k");
    await page.waitForSelector("#command-palette-backdrop", { state: "visible" });
    await page.fill("#command-palette-input", "AWS");
    await page.keyboard.press("Escape");
    await page.waitForSelector("#command-palette-backdrop", { state: "hidden" });

    // Test Sound toggle & PT <-> EN switch
    await safeClick("#sound-toggle-btn");
    assert.equal(await page.getAttribute("#sound-toggle-btn", "aria-pressed"), "false");
    await safeClick("#lang-toggle-btn");
    await page.waitForTimeout(200);
    assert.equal(await page.getAttribute("html", "lang"), "en");
    await safeClick("#lang-toggle-btn");
    await page.waitForTimeout(200);
    assert.equal(await page.getAttribute("html", "lang"), "pt-BR");

    // 2. Tablet 900x1100 & Mobile 390x844 overflow checks
    for (const vp of [
      { name: "tablet", width: 900, height: 1100 },
      { name: "mobile", width: 390, height: 844 }
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(350);
      const ok = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
      assert.ok(ok, `Viewport ${vp.name} (${vp.width}x${vp.height}) should have zero horizontal overflow`);
    }

    assert.equal(errors.length, 0, `Browser errors found:\n${errors.join("\n")}`);
    assert.equal(failedReqs.length, 0, `Failed HTTP responses:\n${failedReqs.join("\n")}`);

    console.log("All automated E2E checks PASSED (Desktop 1440x900, Tablet 900x1100, Mobile 390x844, 0 errors).");
  } finally {
    await browser.close();
    server.close();
  }
}

runTests().catch((err) => {
  console.error("E2E test suite FAILED:", err);
  process.exit(1);
});
