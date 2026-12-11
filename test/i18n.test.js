/*
 * Tests for the translations: every language has exactly the keys of English, the same
 * {placeholders}, no empty texts, and every glossary term has a definition and a name.
 */
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

globalThis.Ovo = {};
require("../src/ui/i18n.js");
const root = path.join(__dirname, "..", "src", "ui", "lang");
for (const f of fs.readdirSync(root).filter((x) => x.endsWith(".js")).sort()) require(path.join(root, f));
for (const f of fs.readdirSync(path.join(root, "glossary")).filter((x) => x.endsWith(".js")).sort()) require(path.join(root, "glossary", f));

const I = globalThis.Ovo.i18n;
const en = I.strings("en");
const holders = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");

test("the language menu lists the expected languages", () => {
  assert.deepEqual(I.languages, ["en", "pl", "de", "fr", "es", "it", "pt", "nl", "uk", "zh", "ja"]);
});

for (const code of ["pl", "de", "fr", "es", "it", "pt", "nl", "uk", "zh", "ja"]) {
  test(`language ${code}: same keys, same placeholders, no empty texts`, () => {
    const s = I.strings(code);
    assert.deepEqual(Object.keys(s).filter((k) => !(k in en)), [], "keys missing in English");
    assert.deepEqual(Object.keys(en).filter((k) => !(k in s)), [], "keys missing in " + code);
    for (const k of Object.keys(en)) {
      assert.ok(typeof s[k] === "string" && s[k].trim() !== "", `${code}.${k} is empty`);
      assert.equal(holders(s[k]), holders(en[k]), `${code}.${k} placeholders differ`);
    }
  });
}

test("every glossary term has a definition and a name in every language", () => {
  const ids = ["kdf", "argon2id", "pbkdf2", "iterations", "memory", "parallelism", "totp", "passkey", "csp", "accountRestricted", "reprompt", "uri", "collection"];
  for (const code of I.languages) for (const id of ids) {
    assert.ok(I.strings(code)["gl_" + id], `${code} gl_${id}`);
    assert.ok(I.strings(code)["gl_" + id + "_name"], `${code} gl_${id}_name`);
  }
});

test("language names are native and distinct", () => {
  const names = I.languages.map((c) => I.nameOf(c));
  assert.equal(new Set(names).size, names.length);
});
