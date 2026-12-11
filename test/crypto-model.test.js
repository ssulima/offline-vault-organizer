"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

// Use the exact vendored Argon2 build that ships inside the HTML file.
globalThis.hashwasm = require("../vendor/hash-wasm-argon2.umd.min.js");
require("../src/kdf.js");
const C = { ...require("../src/crypto.js"), ...require("../src/model.js") };
const { individualVault, orgVault } = require("./fixtures.js");

// Low-cost KDF settings keep the tests fast; they are still inside the accepted bounds.
const FAST_PBKDF2 = { kdfType: 0, kdfIterations: 5000 };
const FAST_ARGON = { kdfType: 1, kdfIterations: 2, kdfMemory: 16, kdfParallelism: 1 };

// Independent reference implementation with node:crypto (not WebCrypto), used to cross-check.
function refKey(password, salt, kdf) {
  let material;
  if (kdf.kdfType === 0) {
    material = crypto.pbkdf2Sync(Buffer.from(password, "utf8"), Buffer.from(salt, "utf8"), kdf.kdfIterations, 32, "sha256");
  } else {
    throw new Error("ref: argon2 handled separately");
  }
  return refStretch(material);
}
function refStretch(material) {
  const exp = (info) => crypto.createHmac("sha256", material).update(Buffer.concat([Buffer.from(info), Buffer.from([1])])).digest();
  return { enc: exp("enc"), mac: exp("mac") };
}
function refDecrypt(encString, key) {
  const [type, rest] = [encString.slice(0, 2), encString.slice(2)];
  assert.equal(type, "2.");
  const [iv, ct, mac] = rest.split("|").map((p) => Buffer.from(p, "base64"));
  const calc = crypto.createHmac("sha256", key.mac).update(Buffer.concat([iv, ct])).digest();
  assert.ok(crypto.timingSafeEqual(calc, mac), "reference MAC check");
  const d = crypto.createDecipheriv("aes-256-cbc", key.enc, iv);
  return Buffer.concat([d.update(ct), d.final()]).toString("utf8");
}
function refEncrypt(plain, key) {
  const iv = crypto.randomBytes(16);
  const c = crypto.createCipheriv("aes-256-cbc", key.enc, iv);
  const ct = Buffer.concat([c.update(Buffer.from(plain, "utf8")), c.final()]);
  const mac = crypto.createHmac("sha256", key.mac).update(Buffer.concat([iv, ct])).digest();
  return `2.${iv.toString("base64")}|${ct.toString("base64")}|${mac.toString("base64")}`;
}

test("HKDF-Expand matches RFC 5869 test case 1 expand step (first 32 bytes)", async () => {
  // RFC 5869 A.1: PRK and info given; OKM first 32 bytes.
  const prk = Buffer.from("077709362c2e32df0ddc3f0dc47bba6390b6c73bb50f9c3122ec844ad7c2b3e5", "hex");
  const info = Buffer.from("f0f1f2f3f4f5f6f7f8f9", "hex");
  const t1 = crypto.createHmac("sha256", prk).update(Buffer.concat([info, Buffer.from([1])])).digest("hex");
  assert.equal(t1, "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf");
});

test("PBKDF2 export: our encryption is readable by the node:crypto reference", async () => {
  const vault = individualVault();
  const doc = await C.encryptExport(vault, "pässwörd", FAST_PBKDF2);
  assert.deepEqual(Object.keys(doc), ["encrypted", "passwordProtected", "salt", "kdfType", "kdfIterations", "encKeyValidation_DO_NOT_EDIT", "data"]);
  assert.equal(Buffer.from(doc.salt, "base64").length, 16);
  const key = refKey("pässwörd", doc.salt, FAST_PBKDF2);
  assert.match(refDecrypt(doc.encKeyValidation_DO_NOT_EDIT, key), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual(JSON.parse(refDecrypt(doc.data, key)), vault);
});

test("PBKDF2 export: reference-encrypted file is readable by our decryption", async () => {
  const vault = individualVault();
  const salt = crypto.randomBytes(16).toString("base64");
  const key = refKey("s3cret", salt, FAST_PBKDF2);
  const doc = {
    encrypted: true, passwordProtected: true, salt, kdfType: 0, kdfIterations: 5000,
    encKeyValidation_DO_NOT_EDIT: refEncrypt(crypto.randomUUID(), key),
    data: refEncrypt(JSON.stringify(vault, null, "  "), key),
  };
  const out = await C.decryptExport(JSON.parse(JSON.stringify(doc)), "s3cret");
  assert.deepEqual(out.vault, vault);
  assert.deepEqual(out.kdf, { kdfType: 0, kdfIterations: 5000 });
});

test("Argon2id export round-trip, and the salt is SHA-256 hashed before Argon2", async () => {
  const vault = individualVault();
  const doc = await C.encryptExport(vault, "argon-pass", FAST_ARGON);
  assert.equal(doc.kdfMemory, 16);
  assert.equal(doc.kdfParallelism, 1);
  const out = await C.decryptExport(doc, "argon-pass");
  assert.deepEqual(out.vault, vault);

  // Reproduce key derivation independently: argon2id(pw, sha256(saltString)).
  const saltHash = crypto.createHash("sha256").update(doc.salt, "utf8").digest();
  const material = await globalThis.hashwasm.argon2id({
    password: "argon-pass", salt: saltHash, iterations: 2, memorySize: 16 * 1024, parallelism: 1, hashLength: 32, outputType: "binary",
  });
  const key = refStretch(Buffer.from(material));
  assert.deepEqual(JSON.parse(refDecrypt(doc.data, key)), vault);
});

test("wrong password is reported as WrongPasswordError", async () => {
  const doc = await C.encryptExport(individualVault(), "right", FAST_PBKDF2);
  await assert.rejects(C.decryptExport(doc, "wrong"), C.WrongPasswordError);
});

test("tampered ciphertext is rejected by the MAC check", async () => {
  const doc = await C.encryptExport(individualVault(), "pw", FAST_PBKDF2);
  const [head, ct, mac] = doc.data.split("|");
  const bytes = Buffer.from(ct, "base64");
  bytes[0] ^= 1;
  doc.data = [head, bytes.toString("base64"), mac].join("|");
  await assert.rejects(C.decryptExport(doc, "pw"), C.WrongPasswordError);
});

test("out-of-bounds KDF parameters are refused before any derivation", async () => {
  const doc = await C.encryptExport(individualVault(), "pw", FAST_PBKDF2);
  await assert.rejects(C.decryptExport({ ...doc, kdfIterations: 10 }, "pw"), C.KdfError);
  await assert.rejects(C.decryptExport({ ...doc, kdfType: 1, kdfIterations: 3, kdfMemory: 999999, kdfParallelism: 4 }, "pw"), C.KdfError);
  await assert.rejects(C.decryptExport({ ...doc, kdfType: 7 }, "pw"), C.KdfError);
});

test("format detection", () => {
  assert.equal(C.detectFormat(individualVault()), "plain");
  assert.equal(C.detectFormat({ encrypted: true, passwordProtected: true }), "password");
  assert.equal(C.detectFormat({ encrypted: true, encKeyValidation_DO_NOT_EDIT: "2.x", items: [] }), "account");
  assert.equal(C.detectFormat([]), "unknown");
  assert.equal(C.detectFormat({ foo: 1 }), "unknown");
});

test("plain round-trip keeps every field byte for byte", () => {
  const v = individualVault();
  const text = C.serializePlain(v);
  assert.equal(C.serializePlain(JSON.parse(text)), text);
  assert.deepEqual(JSON.parse(text).items[0].someFutureField, { nested: [1, 2, 3] });
});

test("moving items only touches folderId", () => {
  const v = individualVault();
  const before = JSON.parse(JSON.stringify(v));
  const n = C.moveItems(v, ["a0000000-0000-4000-8000-000000000001", "a0000000-0000-4000-8000-000000000002"], "f0000000-0000-4000-8000-000000000003");
  assert.equal(n, 2);
  for (let i = 0; i < v.items.length; i++) {
    const a = { ...v.items[i] }; const b = { ...before.items[i] };
    delete a.folderId; delete b.folderId;
    assert.deepEqual(a, b);
  }
  assert.equal(v.items[0].folderId, "f0000000-0000-4000-8000-000000000003");
  C.moveItems(v, ["a0000000-0000-4000-8000-000000000001"], null);
  assert.equal(v.items[0].folderId, null);
});

test("folder tree, rename with subfolders, move and delete", () => {
  const v = individualVault();
  const tree = C.buildTree(v);
  assert.deepEqual(tree.children.map((n) => n.name), ["Personal", "Work"]);
  assert.deepEqual(tree.children[1].children.map((n) => n.path), ["Work/Servers"]);

  assert.equal(C.renamePath(v, "Work", "Job"), 2);
  assert.deepEqual(v.folders.map((f) => f.name), ["Job", "Job/Servers", "Personal"]);
  assert.throws(() => C.renamePath(v, "Job", "Job/Inner"));

  C.movePath(v, "Job/Servers", "Personal");
  assert.deepEqual(v.folders.map((f) => f.name), ["Job", "Personal/Servers", "Personal"]);

  const r = C.deletePath(v, "Personal");
  assert.deepEqual(r, { containers: 2, items: 2 });
  assert.deepEqual(v.folders.map((f) => f.name), ["Job"]);
  assert.equal(v.items.length, 5, "items are never deleted with a folder");
  assert.equal(v.items[2].folderId, null);
});

test("renaming onto an existing folder merges them", () => {
  const v = individualVault();
  C.renamePath(v, "Personal", "Work");
  assert.equal(v.folders.filter((f) => f.name === "Work").length, 1);
  assert.equal(v.items[2].folderId, "f0000000-0000-4000-8000-000000000001");
});

test("virtual parent folders become real when used as a target", () => {
  const v = individualVault();
  v.folders = [{ id: "x", name: "A/B" }];
  const tree = C.buildTree(v);
  assert.equal(tree.children[0].container, null);
  const id = C.containerIdForPath(v, "A");
  assert.ok(v.folders.find((f) => f.id === id && f.name === "A"));
});

test("organization export: collections move, add and remove", () => {
  const v = orgVault();
  assert.equal(C.containerKind(v), "collections");
  C.moveItems(v, ["b0000000-0000-4000-8000-000000000002"], "c0000000-0000-4000-8000-000000000002", "add");
  assert.deepEqual(v.items[1].collectionIds, ["c0000000-0000-4000-8000-000000000002"]);
  C.moveItems(v, ["b0000000-0000-4000-8000-000000000002"], "c0000000-0000-4000-8000-000000000001", "add");
  assert.equal(v.items[1].collectionIds.length, 2);
  C.moveItems(v, ["b0000000-0000-4000-8000-000000000002"], "c0000000-0000-4000-8000-000000000001", "move");
  assert.deepEqual(v.items[1].collectionIds, ["c0000000-0000-4000-8000-000000000001"]);
  C.removeFromContainer(v, ["b0000000-0000-4000-8000-000000000002"], "c0000000-0000-4000-8000-000000000001");
  assert.deepEqual(v.items[1].collectionIds, []);
  const c = C.createContainer(v, "New");
  assert.equal(c.organizationId, "00000000-0000-4000-8000-0000000000aa");
});

test("new items of every type are valid and editable", () => {
  const v = individualVault();
  for (const t of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const it = C.newItem(v, t, "f0000000-0000-4000-8000-000000000001");
    assert.ok(it[C.TYPE_PROP[t]], "has type object");
    assert.equal(it.folderId, "f0000000-0000-4000-8000-000000000001");
  }
  const dup = C.duplicateItem(v, "a0000000-0000-4000-8000-000000000001");
  assert.notEqual(dup.id, "a0000000-0000-4000-8000-000000000001");
  assert.deepEqual(dup.login.fido2Credentials, [], "passkeys are not duplicated");
  assert.equal(v.items[0].login.fido2Credentials.length, 1);
  assert.equal(C.deleteItems(v, [dup.id]), 1);
});

test("password history keeps the newest 5", () => {
  const it = { passwordHistory: null };
  for (let i = 0; i < 7; i++) C.pushPasswordHistory(it, "p" + i);
  assert.equal(it.passwordHistory.length, 5);
  assert.equal(it.passwordHistory[0].password, "p6");
});

test("validation flags missing names and dangling folders", () => {
  const v = individualVault();
  v.items[0].name = " ";
  v.items[1].folderId = "missing";
  const codes = C.validateVault(v).map((p) => p.code).sort();
  assert.deepEqual(codes, ["badFolder", "noName"]);
});

test("full flow: decrypt, reorganize, re-encrypt, decrypt again", async () => {
  const original = individualVault();
  const enc1 = await C.encryptExport(original, "pw", FAST_ARGON);
  const { vault, kdf } = await C.decryptExport(JSON.parse(C.serializeEncrypted(enc1)), "pw");
  C.moveItems(vault, ["a0000000-0000-4000-8000-000000000002"], "f0000000-0000-4000-8000-000000000001");
  vault.items[0].login.password = "new";
  const enc2 = await C.encryptExport(vault, "pw2", kdf);
  const back = (await C.decryptExport(JSON.parse(C.serializeEncrypted(enc2)), "pw2")).vault;
  assert.equal(back.items[1].folderId, "f0000000-0000-4000-8000-000000000001");
  assert.equal(back.items[0].login.password, "new");
  assert.deepEqual(back.items[0].login.fido2Credentials, original.items[0].login.fido2Credentials);
  assert.deepEqual(back.items[0].someFutureField, original.items[0].someFutureField);
});
