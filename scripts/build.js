#!/usr/bin/env node
/*
 * Build script: inlines the sources into ONE self-contained HTML file.
 *
 *   node scripts/build.js            -> dist/offline-vault-organizer.html
 *
 * No dependencies. The script only reads files from this repository and writes dist/.
 * It computes SHA-256 hashes of the inline <script> and <style> and puts them into the
 * Content-Security-Policy, so the browser will run exactly this code and nothing else
 * (no 'unsafe-inline', no eval, no remote sources).
 */
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const root = path.resolve(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

// Load order matters: later modules use earlier ones at call time, main.js starts the app.
const SCRIPTS = [
  "vendor/hash-wasm-argon2.umd.min.js",
  "src/crypto.js",
  "src/model.js",
  "src/ui/i18n.js",
  "src/ui/dom.js",
  "src/ui/dialogs.js",
  "src/ui/session.js",
  "src/ui/files.js",
  "src/ui/tree.js",
  "src/ui/list.js",
  "src/ui/editor.js",
  "src/ui/main.js",
];

const hash = (s) => "'sha256-" + crypto.createHash("sha256").update(s, "utf8").digest("base64") + "'";

// Each file is wrapped so a stray `module` check in a library cannot leak, and so the
// bundle is easy to read: "/* ==== file ==== */" markers show where each module starts.
const script = SCRIPTS.map((f) => `/* ==== ${f} ==== */\n${read(f).replace(/<\/script/gi, "<\\/script")}`).join("\n;\n");
const style = read("src/style.css");

const csp = [
  "default-src 'none'",
  `script-src ${hash(script)} 'wasm-unsafe-eval'`,
  `style-src ${hash(style)}`,
  "img-src 'none'",
  "font-src 'none'",
  "connect-src 'none'",
  "media-src 'none'",
  "object-src 'none'",
  "child-src 'none'",
  "worker-src 'none'",
  "manifest-src 'none'",
  "form-action 'none'",
  "base-uri 'none'",
  "require-trusted-types-for 'script'",
].join("; ");

const html = read("src/index.template.html")
  .replace("{{CSP}}", () => csp)
  .replace("{{STYLE}}", () => style)
  .replace("{{SCRIPT}}", () => script);

const out = path.join(root, "dist", "offline-vault-organizer.html");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
const digest = crypto.createHash("sha256").update(html).digest("hex");
console.log(`wrote ${path.relative(root, out)} (${html.length} bytes)\nsha256 ${digest}`);
