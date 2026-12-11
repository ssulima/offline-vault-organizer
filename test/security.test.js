"use strict";
/*
 * Security regression tests:
 *  - key derivation and EncString against test vectors from the official clients' own tests
 *  - Bitwarden's accepted KDF ranges still open (compatibility must not break)
 *  - limits and validation of hostile input, including a seeded fuzz run
 *  - zeroing of key material
 */
const test = require("node:test");
const assert = require("node:assert/strict");

globalThis.hashwasm = require("../vendor/hash-wasm-argon2.umd.min.js");
require("../src/kdf.js");
const Cr = require("../src/crypto.js");
const V = require("../src/validate.js");
const M = require("../src/model.js");
const { individualVault, orgVault } = require("./fixtures.js");

const te = new TextEncoder();
const hex = (u8) => Buffer.from(u8).toString("hex");

// ---------------------------------------------------------------- official vectors

// bitwarden/sdk-internal, crates/bitwarden-wasm-internal/src/pure_crypto.rs (tests
// test_derive_pbkdf2_output, test_derived_argon2_output, test_symmetric_decrypt).
const SDK_PBKDF2 = [129, 57, 137, 140, 156, 220, 110, 212, 201, 255, 52, 182, 22, 206, 221, 66, 136, 199, 181,
  89, 252, 175, 82, 168, 79, 204, 88, 174, 166, 60, 52, 79];
const SDK_ARGON2ID = [221, 57, 158, 206, 27, 154, 188, 170, 33, 198, 250, 144, 191, 231, 29, 74, 201, 102, 253,
  77, 8, 128, 173, 111, 217, 41, 125, 9, 156, 52, 112, 140];
const SDK_KEY = [81, 142, 1, 228, 222, 3, 3, 133, 34, 176, 35, 66, 150, 6, 109, 70, 190, 149, 47, 47, 89,
  23, 144, 87, 92, 46, 220, 13, 148, 106, 162, 234, 202, 139, 136, 33, 16, 200, 8, 73, 176,
  172, 185, 187, 224, 10, 65, 223, 228, 54, 92, 181, 8, 213, 162, 221, 117, 254, 245, 111,
  55, 211, 77, 29];
const SDK_ENCSTRING = "2.Dh7AFLXR+LXcxUaO5cRjpg==|uXyhubjAoNH8lTdy/zgJDQ==|cHEMboj0MYsU5yDRQ1rLCgxcjNbKRc1PWKuv8bpU5pM=";

test("official vector: PBKDF2-SHA256, 600000 iterations", async () => {
  const out = await globalThis.Ovo.kdf.derive(te.encode("test_password"), te.encode("test_email@example.com"),
    { kdfType: 0, kdfIterations: 600000 });
  assert.equal(hex(out), hex(SDK_PBKDF2));
});

test("official vector: Argon2id t=3, m=64 MiB, p=4 (salt is hashed with SHA-256)", async () => {
  const out = await globalThis.Ovo.kdf.derive(te.encode("test_password"), te.encode("test_email@example.com"),
    { kdfType: 1, kdfIterations: 3, kdfMemory: 64, kdfParallelism: 4 });
  assert.equal(hex(out), hex(SDK_ARGON2ID));
});

test("official vector: EncString type 2 decrypts with the official key", async () => {
  const key = { encKey: Uint8Array.from(SDK_KEY.slice(0, 32)), macKey: Uint8Array.from(SDK_KEY.slice(32)) };
  assert.equal(await Cr.decryptString(SDK_ENCSTRING, key), "test");
  const tampered = SDK_ENCSTRING.replace("cHEMboj0", "cHEMboj1");
  await assert.rejects(Cr.decryptString(tampered, key), Cr.WrongPasswordError);
});

// ---------------------------------------------------------------- compatibility of accepted KDF ranges

test("every setting the official clients can produce is accepted (boundaries included)", () => {
  for (const cfg of [
    { kdfType: 0, kdfIterations: 5000 }, { kdfType: 0, kdfIterations: 600000 }, { kdfType: 0, kdfIterations: 2000000 },
    { kdfType: 1, kdfIterations: 2, kdfMemory: 16, kdfParallelism: 1 },
    { kdfType: 1, kdfIterations: 3, kdfMemory: 64, kdfParallelism: 4 },
    { kdfType: 1, kdfIterations: 10, kdfMemory: 1024, kdfParallelism: 16 },
  ]) assert.doesNotThrow(() => Cr.validateKdf(cfg), JSON.stringify(cfg));
  for (const cfg of [
    { kdfType: 0, kdfIterations: 4999 }, { kdfType: 0, kdfIterations: 2000001 }, { kdfType: 0, kdfIterations: 1.5 },
    { kdfType: 1, kdfIterations: 1, kdfMemory: 16, kdfParallelism: 1 },
    { kdfType: 1, kdfIterations: 2, kdfMemory: 1025, kdfParallelism: 1 },
    { kdfType: 1, kdfIterations: 2, kdfMemory: 16, kdfParallelism: 17 },
    { kdfType: 1, kdfIterations: 2, kdfMemory: "16", kdfParallelism: 1 },
    { kdfType: 2, kdfIterations: 1 }, null,
  ]) assert.throws(() => Cr.validateKdf(cfg), Cr.KdfError, JSON.stringify(cfg));
  assert.equal(Cr.kdfCostMiB({ kdfType: 1, kdfMemory: 512 }), 512);
});

// ---------------------------------------------------------------- zeroing

test("password bytes, KDF output and keys are zeroed after use", async () => {
  const seen = {};
  Cr.setKdfRunner(async (pw, salt, kdf) => {
    seen.pw = pw; seen.salt = salt;
    seen.material = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
    return seen.material;
  });
  try {
    const key = await Cr.deriveExportKey("secret password", "salt", { kdfType: 0, kdfIterations: 5000 });
    assert.ok(seen.pw.every((b) => b === 0), "password bytes zeroed");
    assert.ok(seen.salt.every((b) => b === 0), "salt bytes zeroed");
    assert.ok(seen.material.every((b) => b === 0), "KDF output zeroed");
    assert.ok(key.encKey.some((b) => b !== 0));
    Cr.wipeKey(key);
    assert.ok(key.encKey.every((b) => b === 0) && key.macKey.every((b) => b === 0), "wipeKey zeroes both keys");
  } finally {
    Cr.setKdfRunner((pw, salt, kdf) => globalThis.Ovo.kdf.derive(pw, salt, kdf));
  }
});

test("a cancelled derivation propagates and leaves no key behind", async () => {
  Cr.setKdfRunner(async () => { throw new Error("cancelled"); });
  try {
    await assert.rejects(Cr.decryptExport(
      { encrypted: true, passwordProtected: true, salt: "s", kdfType: 0, kdfIterations: 5000, encKeyValidation_DO_NOT_EDIT: "2.a|b|c", data: "2.a|b|c" }, "pw"), /cancelled/);
  } finally {
    Cr.setKdfRunner((pw, salt, kdf) => globalThis.Ovo.kdf.derive(pw, salt, kdf));
  }
});

// ---------------------------------------------------------------- limits and validation

test("valid fixtures pass validation (individual and organization)", () => {
  assert.deepEqual(V.validateExport(individualVault()).errors, []);
  assert.deepEqual(V.validateExport(orgVault()).errors, []);
});

test("file size limit", () => {
  assert.equal(V.checkFileSize(V.LIMITS.fileBytes), null);
  assert.equal(V.checkFileSize(V.LIMITS.fileBytes + 1).code, "tooLarge");
});

test("item, nesting and per-item limits", () => {
  const many = { items: Array.from({ length: V.LIMITS.items + 1 }, (_, i) => ({ id: "i" + i, type: 2, name: "x" })) };
  assert.equal(V.validateExport(many).ok, false);

  let deep = []; for (let i = 0; i < 50000; i++) deep = [deep];
  const r = V.validateExport({ items: [], extra: deep });
  assert.equal(r.ok, false);
  assert.match(r.errors[0].message, /nesting/);

  const v = individualVault();
  v.items[0].fields = Array.from({ length: V.LIMITS.perItem + 1 }, () => ({ name: "a", value: "b", type: 0 }));
  assert.equal(V.validateExport(v).ok, false);
});

test("structure problems are reported", () => {
  const bad = (mutate, re) => {
    const v = individualVault();
    mutate(v);
    const r = V.validateExport(v);
    assert.equal(r.ok, false, String(re));
    assert.match(JSON.stringify(r.errors), re);
  };
  bad((v) => { v.items[0].id = 5; }, /id/);
  bad((v) => { v.items[1].id = v.items[0].id; }, /duplicate/);
  bad((v) => { v.items[0].type = 99; }, /type/);
  bad((v) => { v.items[0].name = { a: 1 }; }, /name/);
  bad((v) => { v.items[0].folderId = 7; }, /folderId/);
  bad((v) => { v.items[0].fields = "x"; }, /fields/);
  bad((v) => { v.items[0].fields[0] = 5; }, /fields\[0\]/);
  bad((v) => { v.items[0].login.uris = [{ uri: 5 }]; }, /uri/);
  bad((v) => { v.items[0].login.username = 5; }, /username/);
  bad((v) => { v.items[2].card.number = []; }, /number/);
  bad((v) => { v.folders[0].name = 3; }, /name/);
  bad((v) => { v.folders = {}; }, /folders/);
  bad((v) => { v.items = null; }, /items/);
  bad((v) => { v.encrypted = true; }, /encrypted/);
  for (const nonObject of [null, 5, "x", [], true]) assert.equal(V.validateExport(nonObject).ok, false);
});

test("tolerant of what official exports may contain: nulls, missing optional fields, extra properties", () => {
  const v = individualVault();
  v.items[0].notes = null; delete v.items[0].reprompt; v.items[0].futureThing = { a: [1, 2] };
  v.items[1].fields = null; v.items[1].passwordHistory = null; delete v.items[1].collectionIds;
  v.items.push({ id: "min", type: 2, name: "minimal" });
  assert.equal(V.validateExport(v).ok, true);
});

// Seeded fuzz: random hostile mutations of valid vaults. Whatever the input, validateExport
// must not throw, and anything it accepts must survive the model operations without throwing.
const { rng, mutatedVault } = require("./fuzz.js");

test("fuzz: validation never throws and accepted vaults survive model operations", () => {
  const rand = rng(12345);
  let accepted = 0, rejected = 0;
  for (let n = 0; n < 1500; n++) {
    const doc = mutatedVault(rand);
    let result;
    assert.doesNotThrow(() => { result = V.validateExport(doc); });
    if (!result.ok) { rejected++; assert.ok(result.errors.length > 0 && result.errors.length <= V.LIMITS.errors); continue; }
    accepted++;
    assert.doesNotThrow(() => {
      M.ensureContainers(doc);
      M.buildTree(doc);
      for (const it of doc.items) M.itemContainers(doc, it);
      const target = M.createContainer(doc, "Fuzz/Target");
      M.moveItems(doc, doc.items.map((i) => i.id), target.id, "add");
      M.renamePath(doc, "Fuzz", "Fuzz2");
      M.deletePath(doc, "Fuzz2");
      M.validateVault(doc);
      JSON.stringify(doc);
    });
  }
  assert.ok(accepted > 50 && rejected > 50, `fuzz covered both outcomes (accepted ${accepted}, rejected ${rejected})`);
});

test("prototype pollution through the file is not possible", () => {
  const doc = JSON.parse('{"items":[{"id":"a","type":2,"name":"x","__proto__":{"polluted":true},"constructor":{"prototype":{"p":1}}}]}');
  V.validateExport(doc);
  M.ensureContainers(doc);
  M.buildTree(doc);
  assert.equal({}.polluted, undefined);
  assert.equal({}.p, undefined);
});
