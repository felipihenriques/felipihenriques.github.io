import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(process.cwd());
const errors = [];
const warnings = [];

function checkExists(relPath, origin) {
  if (!relPath || /^(https?:|mailto:|data:|#)/i.test(relPath)) return;
  const clean = relPath.split("?")[0].split("#")[0];
  const full = path.resolve(ROOT, clean);
  if (!fs.existsSync(full)) {
    errors.push(`Missing file "${clean}" referenced in ${origin}`);
  }
}

// 1. Validate JS syntax with `node --check`
const jsFiles = [
  "src/data/portfolio.js",
  "src/js/neural-map.js",
  "src/js/app.js",
  "src/js/bg-futuristic-webgl.js",
  "src/js/portal-warp-webgl.js",
  "src/js/neural-webgl.js",
  "src/js/eclipse.js",
  "src/js/robot-3d.js"
];
for (const file of jsFiles) {
  const full = path.resolve(ROOT, file);
  if (!fs.existsSync(full)) {
    errors.push(`Missing JS file: ${file}`);
    continue;
  }
  try {
    execFileSync(process.execPath, ["--check", full], { stdio: "pipe" });
  } catch (err) {
    errors.push(`Syntax error in ${file}: ${err.stderr?.toString() || err.message}`);
  }
}

// 2. Parse index.html local asset references & duplicate IDs
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
for (const match of html.matchAll(/(?:src|href)=["']([^"']+)["']/gi)) {
  checkExists(match[1], "index.html");
}

const idCounts = new Map();
for (const match of html.matchAll(/\bid=["']([^"']+)["']/g)) {
  const id = match[1];
  idCounts.set(id, (idCounts.get(id) || 0) + 1);
}
for (const [id, count] of idCounts.entries()) {
  if (count > 1) errors.push(`Duplicate HTML id="#${id}" (${count} occurrences)`);
}

// 3. Evaluate portfolio.js and verify PT/EN parity & asset paths
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "src/data/portfolio.js"), "utf8"), sandbox);
const i18n = sandbox.window.PORTFOLIO_I18N;
if (!i18n || !i18n.pt || !i18n.en) {
  errors.push("PORTFOLIO_I18N must define both `pt` and `en` bundles.");
} else {
  const ptUiKeys = Object.keys(i18n.pt.ui || {}).sort();
  const enUiKeys = Object.keys(i18n.en.ui || {}).sort();
  for (const k of ptUiKeys) {
    if (!enUiKeys.includes(k)) errors.push(`Missing EN ui key: "${k}"`);
  }
  for (const k of enUiKeys) {
    if (!ptUiKeys.includes(k)) warnings.push(`Missing PT ui key: "${k}"`);
  }

  for (const lang of ["pt", "en"]) {
    const bundle = i18n[lang];
    checkExists(bundle.hero?.avatarSrc, `portfolio.js[${lang}].hero.avatarSrc`);
    checkExists(bundle.hero?.robotSrc, `portfolio.js[${lang}].hero.robotSrc`);
    checkExists(bundle.hero?.brainVideoSrc, `portfolio.js[${lang}].hero.brainVideoSrc`);
    checkExists(bundle.hero?.brainSrc, `portfolio.js[${lang}].hero.brainSrc`);
    checkExists(bundle.sections?.sobre?.credential?.badgeSrc, `portfolio.js[${lang}].sobre.credential.badgeSrc`);
    for (const extra of bundle.sections?.sobre?.extraCredentials || []) {
      checkExists(extra?.badgeSrc, `portfolio.js[${lang}].sobre.extraCredentials.badgeSrc`);
    }
    for (const proj of bundle.sections?.projetos?.items || []) {
      for (const img of proj.images || []) {
        checkExists(img.src, `portfolio.js[${lang}].projetos["${proj.title}"].images`);
      }
    }
  }
}

console.log(`Checked ${jsFiles.length} JS modules, ${idCounts.size} HTML IDs, and all i18n asset paths.`);
if (warnings.length) {
  console.warn("Warnings:\n - " + warnings.join("\n - "));
}
if (errors.length) {
  console.error("Audit FAILED:\n - " + errors.join("\n - "));
  process.exit(1);
}
console.log("Asset & parity audit PASSED cleanly.");
