/*
 * Regenerates the screenshots in docs/img/ from the built file and a fake demo vault.
 *   npm run build && node test/screenshots.js
 * Only invented data below. Needs playwright-core and Chrome (CHROME_PATH to override).
 */
"use strict";
const path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { chromium } = require("playwright-core");

const FILE = "file://" + path.resolve(__dirname, "../dist/offline-vault-organizer.html");
const OUT = path.resolve(__dirname, "../docs/img");

const F = (n, name) => ({ id: `f0000000-0000-4000-8000-00000000000${n}`, name });
const base = (id, type, name, folder, extra = {}) => ({
  passwordHistory: null, revisionDate: "2026-01-10T10:00:00.000Z", creationDate: "2025-06-01T10:00:00.000Z",
  deletedDate: null, id: `a0000000-0000-4000-8000-0000000000${id}`, organizationId: null,
  folderId: folder ? `f0000000-0000-4000-8000-00000000000${folder}` : null, type, reprompt: 0, name,
  notes: null, favorite: false, fields: [], collectionIds: null, ...extra,
});
const login = (u, uris, extra) => ({ fido2Credentials: [], uris: uris.map((x) => ({ match: null, uri: x })), username: u, password: "demo-password-not-real", totp: null, ...extra });

const demo = {
  encrypted: false,
  folders: [F(1, "Personal"), F(2, "Personal/Shopping"), F(3, "Work"), F(4, "Work/Servers"), F(5, "Family")],
  items: [
    base("01", 1, "Example Mail", null, { favorite: true, login: login("demo.user@example.com", ["https://mail.example.com"]) }),
    base("02", 1, "Example Shop", 2, { login: login("demo.user", ["https://shop.example.com"]) }),
    base("03", 1, "Example Bank", 1, { reprompt: 1, login: login("demo.user", ["https://bank.example.com"]), notes: "Demo notes. Nothing here is real." }),
    base("04", 1, "Example Forum", null, { login: login("forum_demo", ["https://forum.example.com"]) }),
    base("05", 1, "Example Cloud Console", 3, { login: login("ops-demo", ["https://console.example.com"], { totp: "otpauth://totp/Demo?secret=AAAAAAAAAAAAAAAA" }),
      fields: [{ name: "Account ID", value: "000000000000", type: 0, linkedId: null }, { name: "Recovery code", value: "demo-0000", type: 1, linkedId: null }] }),
    base("06", 5, "demo-server-key", 4, { sshKey: { privateKey: "-----BEGIN DEMO KEY-----\nnot a real key\n-----END DEMO KEY-----", publicKey: "ssh-ed25519 AAAADEMO demo", keyFingerprint: "SHA256:DEMO0000" } }),
    base("07", 3, "Demo Visa", 1, { card: { cardholderName: "Demo Person", brand: "Visa", number: "4000000000000002", expMonth: "12", expYear: "2030", code: "000" } }),
    base("08", 2, "Wi-Fi at home", 5, { notes: "Network: demo-wifi\nPassword: demo-only", secureNote: { type: 0 } }),
    base("09", 4, "Demo Person", 5, { identity: { title: "Mx", firstName: "Demo", lastName: "Person", email: "demo.person@example.com", address1: "1 Example Street", city: "Exampleville", country: "ZZ" } }),
    base("10", 1, "Old Intranet", null, { login: login("demo", ["http://intranet.example.test"]) }),
    base("11", 1, "Example CI", 4, { login: login("ci-demo", ["https://ci.example.com"]) }),
  ],
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ovo-shot-"));
  const vaultPath = path.join(tmp, "demo-vault.json");
  fs.writeFileSync(vaultPath, JSON.stringify(demo));
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
  for (const lang of ["en", "pl"]) {
    const ctx = await browser.newContext({ viewport: { width: 1360, height: 820 }, locale: lang, colorScheme: "light", deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    await page.goto(FILE);
    await page.screenshot({ path: path.join(OUT, `start-${lang}.png`) });
    await page.setInputFiles("#file-input", vaultPath);
    await page.waitForSelector("#list .item");
    await page.locator("#toast").evaluate((el) => { el.hidden = true; });
    await page.click("#tree .node:has-text('Personal') >> nth=0");
    await page.locator("#list .item", { hasText: "Example Bank" }).click();
    await page.mouse.move(0, 0);
    await page.screenshot({ path: path.join(OUT, `main-${lang}.png`) });
    // dragging in progress is not capturable reliably; show the result of a multi-select instead
    await page.click("#tree .node.special >> nth=0");
    await page.locator("#list .item", { hasText: "Example Mail" }).click();
    await page.locator("#list .item", { hasText: "Example Forum" }).click({ modifiers: ["Control"] });
    await page.locator("#list .item", { hasText: "Old Intranet" }).click({ modifiers: ["Control"] });
    await page.mouse.move(0, 0);
    await page.screenshot({ path: path.join(OUT, `select-${lang}.png`) });
    await page.click("#btn-save-enc");
    await page.selectOption("#dlg-kdfType", "1");
    await page.waitForSelector("dialog[open]");
    await page.screenshot({ path: path.join(OUT, `encrypt-${lang}.png`) });
    await page.locator("dialog .term.badge").nth(1).hover();
    await page.screenshot({ path: path.join(OUT, `explain-${lang}.png`) });
    await page.keyboard.press("Escape");
    await ctx.close();
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log("screenshots written to", OUT);
})().catch((e) => { console.error(e); process.exit(1); });
