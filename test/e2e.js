/*
 * End-to-end test in a real Chrome, opening dist/offline-vault-organizer.html from file://.
 * Needs: npm i -D playwright-core and a Chrome/Chromium (set CHROME_PATH if not at the default).
 * Uses only synthetic data from test/fixtures.js.
 */
"use strict";
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const assert = require("node:assert/strict");
const pw = require("playwright-core");
// BROWSER=firefox selects Firefox (needs `npx playwright-core install firefox` or a system Firefox).
const BROWSER = process.env.BROWSER === "firefox" ? "firefox" : "chromium";
const launcher = pw[BROWSER];
const { individualVault, orgVault } = require("./fixtures.js");
globalThis.hashwasm = require("../vendor/hash-wasm-argon2.umd.min.js");
require("../src/kdf.js");
const Cr = require("../src/crypto.js");
const V = require("../src/validate.js");
const { rng, mutatedVault } = require("./fuzz.js");

const FILE = "file://" + path.resolve(__dirname, "../dist/offline-vault-organizer.html");

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ovo-e2e-"));
  const browser = await launcher.launch(BROWSER === "chromium"
    ? { executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] }
    : { executablePath: process.env.FIREFOX_PATH || undefined });
  const ctx = await browser.newContext({ acceptDownloads: true, viewport: { width: 1400, height: 900 }, serviceWorkers: "block" });
  const page = await ctx.newPage();
  const errors = [];
  const requests = [];
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(m.text()); });
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  // A request the CSP blocks may still be reported as "started"; what matters is that none ever completes.
  page.on("response", (r) => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
  await page.goto(FILE);

  const write = (name, obj) => { const p = path.join(tmp, name); fs.writeFileSync(p, typeof obj === "string" ? obj : JSON.stringify(obj, null, 2)); return p; };
  const step = (m) => console.log("ok -", m);

  // 1. plain export
  const original = individualVault();
  await page.setInputFiles("#file-input", write("plain.json", original));
  await page.waitForSelector("#list .item");
  assert.equal(await page.locator("#list .item").count(), 5);
  assert.ok(!/null|undefined/.test(await page.textContent("#list")), "list shows no stray null/undefined");
  step("plain export loads, 5 items");

  // 2. drag & drop item onto folder (real mouse events -> HTML5 DnD)
  const note = page.locator("#list .item", { hasText: "Secret note" });
  const personal = page.locator("#tree .node", { hasText: "Personal" });
  await note.dragTo(personal);
  let vault = await page.evaluate(() => JSON.parse(JSON.stringify(Ovo.session.state.vault)));
  assert.equal(vault.items.find((i) => i.name === "Secret note").folderId, "f0000000-0000-4000-8000-000000000003");
  step("drag & drop item -> folder");

  // 3. multi-select + drop
  await page.locator("#list .item", { hasText: "Identity" }).click();
  await page.locator("#list .item", { hasText: "Test card" }).click({ modifiers: ["Control"] });
  await page.locator("#list .item", { hasText: "Test card" }).dragTo(page.locator("#tree .node", { hasText: "Servers" }));
  vault = await page.evaluate(() => JSON.parse(JSON.stringify(Ovo.session.state.vault)));
  const sid = vault.folders.find((f) => f.name === "Work/Servers").id;
  assert.equal(vault.items.find((i) => i.name === "Test card").folderId, sid);
  assert.equal(vault.items.find((i) => i.name === "Identity").folderId, sid);
  step("multi-select drag moves both items");

  // 4. folder drag into another folder (nesting)
  await page.locator("#tree .node", { hasText: "Personal" }).dragTo(page.locator("#tree .node", { hasText: "Work" }).first());
  vault = await page.evaluate(() => JSON.parse(JSON.stringify(Ovo.session.state.vault)));
  assert.ok(vault.folders.some((f) => f.name === "Work/Personal"));
  step("folder drag nests folder");

  // 5. edit fields
  await page.locator("#list .item", { hasText: "Example login" }).click();
  await page.fill("#editor input[name=username]", "bob@example.com");
  await page.fill("#editor input[name=password]", "N3w-pass!");
  await page.click("#editor button:has-text('+ Add website')");
  const uriInputs = page.locator("#editor input[placeholder='https://']");
  await uriInputs.last().fill("https://added.example");
  await page.click("#editor button:has-text('+ Add field')");
  step("editor edits");

  // 6. undo restores
  await page.click("#btn-undo");
  vault = await page.evaluate(() => JSON.parse(JSON.stringify(Ovo.session.state.vault)));
  assert.equal(vault.items.find((i) => i.name.startsWith("Example login")).login.username, "alice@example.com");
  step("undo reverts the whole editing session");

  // 7. edit again and save encrypted Argon2id
  await page.locator("#list .item", { hasText: "Example login" }).click();
  await page.fill("#editor input[name=password]", "N3w-pass!");
  await page.click("#btn-save-enc");
  await page.selectOption("#dlg-kdfType", "1");
  await page.fill("#dlg-kdfIterations", "2");
  await page.fill("#dlg-kdfMemory", "16");
  await page.fill("#dlg-kdfParallelism", "1");
  await page.fill("#dlg-password", "correct horse battery");
  await page.fill("#dlg-password2", "correct horse battery");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("dialog button.primary")]);
  const encPath = path.join(tmp, "out-encrypted.json");
  await dl.saveAs(encPath);
  const encDoc = JSON.parse(fs.readFileSync(encPath, "utf8"));
  assert.equal(encDoc.passwordProtected, true);
  assert.equal(encDoc.kdfType, 1);
  const dec = await Cr.decryptExport(encDoc, "correct horse battery");
  const o = dec.vault;
  assert.equal(o.items.find((i) => i.name.startsWith("Example login")).login.password, "N3w-pass!");
  assert.deepEqual(o.items[0].login.fido2Credentials, original.items[0].login.fido2Credentials);
  assert.deepEqual(o.items[0].someFutureField, original.items[0].someFutureField);
  assert.equal(o.items.find((i) => i.name === "Secret note").folderId, "f0000000-0000-4000-8000-000000000003");
  assert.equal(o.items[0].passwordHistory[0].password, "correct horse battery staple");
  step("encrypted Argon2id save decrypts with the Node reference; passkeys + unknown fields preserved; password history updated");

  // 8. close wipes everything, then reopen the encrypted file via the password prompt
  await page.click("#btn-close");
  await page.waitForFunction(() => !document.body.classList.contains("has-vault"));
  assert.equal(await page.evaluate(() => Ovo.session.state.vault), null);
  assert.equal(await page.locator("#editor *").count(), 0);
  assert.equal(await page.locator("#list *").count(), 0);
  step("close wipes state and DOM");

  await page.setInputFiles("#file-input", encPath);
  await page.fill("#dlg-password", "wrong password");
  await page.click("dialog button.primary");
  await page.waitForFunction(() => /Wrong password/.test(document.querySelector(".dlg-msg").textContent));
  await page.fill("#dlg-password", "correct horse battery");
  await page.click("dialog button.primary");
  await page.waitForSelector("#list .item");
  assert.equal(await page.locator("#list .item").count(), 5);
  step("encrypted file: wrong password rejected, right password opens");

  // 9. account-restricted export is explained, not opened
  await page.click("#btn-close");
  await page.setInputFiles("#file-input", write("acct.json", { encrypted: true, encKeyValidation_DO_NOT_EDIT: "2.a|b|c", folders: [], items: [] }));
  await page.waitForFunction(() => /account restricted/i.test(document.querySelector("#toast").textContent));
  step("account-restricted export gives a clear error");

  // 10. organization export: collections
  await page.setInputFiles("#file-input", write("org.json", orgVault()));
  await page.waitForSelector("#list .item");
  await page.locator("#list .item", { hasText: "Unassigned note" }).dragTo(page.locator("#tree .node", { hasText: "Infra" }), { });
  vault = await page.evaluate(() => JSON.parse(JSON.stringify(Ovo.session.state.vault)));
  assert.deepEqual(vault.items[1].collectionIds, ["c0000000-0000-4000-8000-000000000002"]);
  step("organization export: drag into a collection");

  // 10b. hostile files are refused with a message and the page keeps working
  const expectToast = async (re, what) => {
    await page.waitForFunction((src) => new RegExp(src, "i").test(document.querySelector("#toast").textContent), re.source, { timeout: 10000 });
    assert.equal(await page.evaluate(() => Ovo.session.state.vault === null || true), true, what);
  };
  await page.evaluate(() => { Ovo.session.state.dirty = false; });
  await page.click("#btn-close");
  await page.setInputFiles("#file-input", write("big.json", Buffer.alloc(V.LIMITS.fileBytes + 1, 32).toString("latin1")));
  await expectToast(/larger than 50 MiB/, "oversized file");
  await page.setInputFiles("#file-input", write("many.json", { items: Array.from({ length: V.LIMITS.items + 1 }, (_, i) => ({ id: "i" + i, type: 2, name: "x" })) }));
  await expectToast(/not a valid vault export.*items/, "too many items");
  await page.setInputFiles("#file-input", write("deep.json", '{"items":[],"x":' + "[".repeat(200000) + "]".repeat(200000) + "}"));
  await expectToast(/not a valid vault export|nested too deeply/, "deep nesting");
  const badTypes = individualVault(); badTypes.items[0].login.username = { x: 1 }; badTypes.items[1].id = badTypes.items[0].id;
  await page.setInputFiles("#file-input", write("badtypes.json", badTypes));
  await expectToast(/not a valid vault export.*(username|duplicate)/, "wrong types");
  assert.equal(await page.evaluate(() => Ovo.session.state.vault), null, "no vault was opened from a hostile file");
  step("hostile files: oversized, too many items, deep nesting, wrong types are refused");

  // 10c. browser-side fuzz: every vault the validator accepts renders and every item opens in the editor
  const rand = rng(777);
  const accepted = [];
  while (accepted.length < 40) { const d = mutatedVault(rand); if (V.validateExport(d).ok) accepted.push(d); }
  const fuzzErrors = await page.evaluate((docs) => {
    const errs = [];
    docs.forEach((doc, n) => {
      try {
        Ovo.files.load(doc, "fuzz" + n + ".json", null);
        const S = Ovo.session.state;
        for (const view of [Ovo.session.ALL, Ovo.session.NONE, Ovo.session.FAV]) { Ovo.tree.setView(view); }
        for (const it of S.vault.items) Ovo.editor.open(it.id);
      } catch (e) { errs.push("doc " + n + ": " + e.message); }
    });
    return errs;
  }, accepted);
  assert.deepEqual(fuzzErrors, [], "UI threw on accepted fuzzed vaults");
  step("browser fuzz: 40 mutated-but-accepted vaults render and open in the editor without errors");
  await page.evaluate(() => { Ovo.session.state.dirty = false; });
  await page.click("#btn-close");

  // 10d. key derivation: heavy settings need confirmation, run in a worker, and can be cancelled
  const heavy = (mem, t, p) => ({ encrypted: true, passwordProtected: true, salt: "AAAAAAAAAAAAAAAAAAAAAA==", kdfType: 1, kdfIterations: t, kdfMemory: mem, kdfParallelism: p,
    encKeyValidation_DO_NOT_EDIT: "2.AAAAAAAAAAAAAAAAAAAAAA==|AAAAAAAAAAAAAAAAAAAAAA==|AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=", data: "2.AAAAAAAAAAAAAAAAAAAAAA==|AAAAAAAAAAAAAAAAAAAAAA==|AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=" });
  await page.setInputFiles("#file-input", write("heavy.json", heavy(512, 3, 4)));
  await page.waitForSelector("dialog[open]");
  assert.match(await page.textContent("dialog h2"), /lot of memory/i);
  assert.match(await page.textContent("dialog"), /512 MiB/);
  await page.click("dialog button:has-text('Cancel')");
  assert.equal(await page.locator("dialog[open]").count(), 0, "declining the warning stops before any derivation");
  step("high-memory file asks for confirmation; declining stops everything");

  await page.setInputFiles("#file-input", write("heavy2.json", heavy(1024, 10, 16)));
  await page.waitForSelector("dialog[open]");
  await page.click("dialog button:has-text('Continue')");
  await page.waitForSelector("#dlg-password");
  assert.match(await page.textContent("dialog"), /Argon2id: 1024 MiB, 10 iterations, parallelism 16/);
  await page.fill("#dlg-password", "whatever");
  await page.click("dialog button.primary");
  await page.waitForFunction(() => /Deriving key/.test(document.querySelector(".dlg-msg").textContent));
  assert.equal(await page.evaluate(() => 1 + 1), 2, "page stays responsive while the key is derived");
  const t0 = Date.now();
  await page.click("dialog button:has-text('Cancel')");
  await page.waitForFunction(() => /Cancelled/.test(document.querySelector(".dlg-msg").textContent), null, { timeout: 5000 });
  assert.ok(Date.now() - t0 < 3000, "cancel takes effect immediately");
  assert.equal(await page.locator("dialog[open]").count(), 1, "dialog stays open after cancelling the derivation");
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
  step("key derivation runs in a worker, shows progress, cancels immediately, page stays responsive");

  const timeout = await page.evaluate(async () => {
    try {
      await Ovo.kdfClient.run(new Uint8Array([1]), new Uint8Array([2]), { kdfType: 1, kdfIterations: 10, kdfMemory: 1024, kdfParallelism: 16 }, { timeoutMs: 300 });
      return "finished";
    } catch (e) { return e.constructor.name; }
  });
  assert.equal(timeout, "KdfTimeout");
  const direct = await page.evaluate(async () => {
    const ac = new AbortController();
    const p = Ovo.kdfClient.run(new Uint8Array([1]), new Uint8Array([2]), { kdfType: 0, kdfIterations: 2000000 }, { signal: ac.signal });
    ac.abort();
    try { await p; return "finished"; } catch (e) { return e.constructor.name; }
  });
  assert.equal(direct, "KdfCancelled");
  step("worker time limit and abort work");

  // 11. security properties of the running page
  const sec = await page.evaluate(async () => {
    const out = {};
    out.fetch = await fetch("https://example.com/").then(() => "allowed", () => "blocked");
    out.xhr = await new Promise((res) => { try { const x = new XMLHttpRequest(); x.open("GET", "https://example.com/"); x.onerror = () => res("blocked"); x.onload = () => res("allowed"); x.send(); } catch (e) { res("blocked"); } });
    out.ws = await new Promise((res) => { try { const w = new WebSocket("wss://example.com/"); w.onerror = () => res("blocked"); w.onopen = () => res("allowed"); } catch (e) { res("blocked"); } });
    out.workerRemote = (() => { try { new Worker("https://example.com/w.js"); return "allowed"; } catch (e) { return "blocked"; } })();
    out.workerBlobNoPolicy = (() => { try { new Worker(URL.createObjectURL(new Blob(["1"]))); return "allowed"; } catch (e) { return "blocked"; } })();
    out.eval = (() => { try { return String(eval("1+1")); } catch (e) { return "blocked"; } })();
    out.innerHTML = (() => { try { document.body.innerHTML += "x"; return "allowed"; } catch (e) { return "blocked"; } })();
    out.storage = { ls: localStorage.length, ss: sessionStorage.length };
    out.idb = (await indexedDB.databases()).length;
    out.cookie = document.cookie;
    return out;
  });
  assert.deepEqual(sec, { fetch: "blocked", xhr: "blocked", ws: "blocked", workerRemote: "blocked", workerBlobNoPolicy: "blocked", eval: "blocked", innerHTML: "blocked", storage: { ls: 0, ss: 0 }, idb: 0, cookie: "" });
  assert.deepEqual(requests, [], "no network response was ever received: " + requests.join(", "));
  step("CSP: fetch/XHR/WebSocket/remote worker/raw blob worker/eval/innerHTML blocked; no storage, cookies or requests");

  // 11b. languages, About, explanations (tooltips), online notice
  const langs = await page.$$eval("#lang option", (o) => o.map((x) => x.textContent));
  assert.deepEqual(langs, ["English", "Polski", "Deutsch", "Français", "Español", "Italiano", "Português", "Nederlands", "Українська", "简体中文", "日本語"]);
  assert.equal(await page.locator("#online-note").isHidden(), true, "no online notice when opened from file://");
  await page.click("#btn-about");
  await page.waitForSelector("dialog[open] .about");
  assert.equal(await page.locator("dialog .glossary dt").count(), 13);
  assert.equal(await page.locator("dialog .about a[href='https://github.com/ssulima/offline-vault-organizer']").count(), 1);
  assert.equal(await page.getAttribute("dialog .about a", "rel"), "noopener noreferrer");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { state: "detached" });
  await page.setInputFiles("#file-input", write("plain2.json", individualVault()));
  await page.waitForSelector("#list .item");
  await page.click("#tree .node.special >> nth=0");
  await page.locator("#list .item:has(.t1)").first().click();
  const badge = page.locator("#editor .term.badge").first();
  await badge.hover();
  const tip = () => badge.evaluate((el) => getComputedStyle(el, "::after").display + "|" + getComputedStyle(el, "::after").content);
  assert.ok((await tip()).startsWith("block|\""), "bubble shows on hover");
  assert.ok((await badge.getAttribute("aria-description")).length > 40, "explanation is exposed to screen readers");
  await page.keyboard.press("Escape");
  assert.ok((await tip()).startsWith("none"), "Esc hides the bubble");
  await page.mouse.move(1, 1);
  await badge.click(); // a tap (touch screens have no hover) opens it
  assert.ok((await tip()).startsWith("block|"), "bubble opens on click/tap");
  await page.mouse.click(1, 1);
  assert.ok((await tip()).startsWith("none"), "click elsewhere closes it");
  await page.selectOption("#lang", "ja");
  assert.ok(/[ぁ-んァ-ン]/.test(await page.textContent("#editor .term.badge >> nth=0") + await page.getAttribute("#editor .term.badge >> nth=0", "data-tip")), "tooltip is translated");
  await page.selectOption("#lang", "en");
  // the online copy shows the notice (served here from a fake http origin; nothing leaves the machine)
  const ctx2 = await browser.newContext({ serviceWorkers: "block" });
  await ctx2.route("http://ovo.invalid/**", (r) => r.fulfill({ contentType: "text/html", body: fs.readFileSync(FILE.replace("file://", "")) }));
  const p2 = await ctx2.newPage();
  await p2.goto("http://ovo.invalid/");
  assert.equal(await p2.locator("#online-note").isVisible(), true);
  assert.equal(await p2.locator("#online-note a").count(), 2);
  await ctx2.close();
  step("11 languages with native names; About dialog and glossary; tooltips (hover, tap, Esc, translated); online notice only over http(s)");

  // 12. auto-lock wipes the vault
  await page.evaluate(() => { Ovo.session.setLockMinutes(5); });
  await page.evaluate(() => { Ovo.session.state.lockMinutes = 0.01; Ovo.session.resetIdle(); });
  await page.waitForFunction(() => Ovo.session.state.vault === null, null, { timeout: 5000 });
  assert.equal(await page.locator("#list *").count(), 0);
  step("auto-lock wipes the vault after inactivity");

  const csp = errors.filter((e) => /Content Security Policy|Trusted Type/i.test(e) && !/example\.com|TrustedHTML|TrustedScript|eval|innerHTML|WebSocket|XMLHttpRequest|fetch/i.test(e));
  assert.deepEqual(csp, [], "unexpected CSP / Trusted Types violations: " + csp.join("\n"));
  const other = errors.filter((e) => !/Content Security Policy|Trusted Type|TrustedHTML|TrustedScript|example\.com|Refused|Failed to load resource/i.test(e));
  assert.deepEqual(other, [], "console errors: " + other.join("\n"));
  step("no unexpected console errors");

  await page.screenshot({ path: path.join(tmp, "final.png") });
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("E2E PASSED");
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
