/*
 * Module: crypto.js  (global: Ovo.crypto)
 *
 * Purpose
 *   Reads and writes the JSON export format of the Bitwarden password manager,
 *   including password-protected encrypted exports. No DOM access, no I/O.
 *
 * Format, as implemented by the official open-source clients
 *   (bitwarden/clients: BaseVaultExportService.buildPasswordExport,
 *    BitwardenPasswordProtectedImporter, DefaultKeyGenerationService.stretchKey,
 *    password-protected-kdf-config.ts; bitwarden/sdk-internal: bitwarden-crypto/src/keys/kdf.rs):
 *
 *   salt      = base64(16 random bytes); the base64 *string* (UTF-8) is the KDF salt
 *   PBKDF2    : key = PBKDF2-HMAC-SHA256(password, salt, iterations, 32 bytes)
 *   Argon2id  : key = Argon2id v1.3(password, SHA-256(salt), t=iterations,
 *                                   m=kdfMemory MiB, p=kdfParallelism, 32 bytes)
 *   stretch   : encKey = HKDF-Expand-SHA256(key, "enc", 32)
 *               macKey = HKDF-Expand-SHA256(key, "mac", 32)
 *   EncString : "2." + b64(iv) + "|" + b64(AES-256-CBC/PKCS7(encKey, iv, data))
 *                      + "|" + b64(HMAC-SHA256(macKey, iv || ciphertext))
 *   file      : { encrypted, passwordProtected, salt, kdfType, kdfIterations,
 *                 [kdfMemory, kdfParallelism], encKeyValidation_DO_NOT_EDIT, data }
 *               encKeyValidation = EncString(random UUID); data = EncString(plain export JSON)
 *
 * Security notes
 *   - All primitives except Argon2id come from the browser's WebCrypto.
 *   - Argon2id comes from the vendored hash-wasm build (vendor/), loaded before this file.
 *   - KDF parameters from a file are validated against the same bounds as the official
 *     importer *before* any derivation, so a hostile file cannot request e.g. 100 GB of RAM.
 *   - The MAC is verified (WebCrypto HMAC verify) before anything is decrypted.
 *   - Intermediate key material is zeroed after use where the API allows it.
 *
 * Public API: see the `api` object at the end of the file.
 * Runs in browsers and in Node >= 20 (used by the tests).
 */
(function (root) {
  "use strict";

  const subtle = () => {
    const c = root.crypto;
    if (!c || !c.subtle) {
      throw new Error("WebCrypto is not available. Open the file directly from disk in a modern browser.");
    }
    return c.subtle;
  };

  const KdfType = Object.freeze({ PBKDF2_SHA256: 0, Argon2id: 1 });

  // Bounds the official importer accepts (password-protected-kdf-config.ts).
  const KDF_BOUNDS = Object.freeze({
    pbkdf2Iterations: [5000, 2000000],
    argon2Iterations: [2, 10],
    argon2Memory: [16, 1024], // MiB
    argon2Parallelism: [1, 16],
  });

  // Defaults the official clients use for new accounts.
  const KDF_DEFAULTS = Object.freeze({
    pbkdf2: { kdfType: 0, kdfIterations: 600000 },
    argon2id: { kdfType: 1, kdfIterations: 6, kdfMemory: 32, kdfParallelism: 4 },
  });
  const Ovo = (root.Ovo = root.Ovo || {});

  // ---------------------------------------------------------------- bytes

  const te = new TextEncoder();
  const td = new TextDecoder("utf-8", { fatal: true });

  function bytesToB64(bytes) {
    let bin = "";
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function concat(a, b) {
    const out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  function randomBytes(n) {
    const out = new Uint8Array(n);
    root.crypto.getRandomValues(out);
    return out;
  }

  function newGuid() {
    if (root.crypto.randomUUID) return root.crypto.randomUUID();
    const b = randomBytes(16);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
  }

  // ---------------------------------------------------------------- KDF

  function isInt(v) {
    return typeof v === "number" && Number.isInteger(v);
  }

  function inRange(v, [lo, hi]) {
    return isInt(v) && v >= lo && v <= hi;
  }

  /** Returns a normalized KDF config, or throws if the parameters are out of the accepted bounds. */
  function validateKdf(cfg) {
    if (!cfg) throw new KdfError("Missing KDF settings.");
    if (cfg.kdfType === KdfType.PBKDF2_SHA256) {
      if (!inRange(cfg.kdfIterations, KDF_BOUNDS.pbkdf2Iterations)) {
        throw new KdfError(`PBKDF2 iterations must be an integer between ${KDF_BOUNDS.pbkdf2Iterations.join(" and ")}.`);
      }
      return { kdfType: 0, kdfIterations: cfg.kdfIterations };
    }
    if (cfg.kdfType === KdfType.Argon2id) {
      if (!inRange(cfg.kdfIterations, KDF_BOUNDS.argon2Iterations) ||
          !inRange(cfg.kdfMemory, KDF_BOUNDS.argon2Memory) ||
          !inRange(cfg.kdfParallelism, KDF_BOUNDS.argon2Parallelism)) {
        throw new KdfError("Argon2id settings are outside the accepted range " +
          `(iterations ${KDF_BOUNDS.argon2Iterations.join("-")}, memory ${KDF_BOUNDS.argon2Memory.join("-")} MiB, ` +
          `parallelism ${KDF_BOUNDS.argon2Parallelism.join("-")}).`);
      }
      return { kdfType: 1, kdfIterations: cfg.kdfIterations, kdfMemory: cfg.kdfMemory, kdfParallelism: cfg.kdfParallelism };
    }
    throw new KdfError("Unknown key derivation function type: " + String(cfg.kdfType));
  }

  class KdfError extends Error {}
  class WrongPasswordError extends Error {}
  class FormatError extends Error {}

  async function deriveMaterial(password, salt, kdf) {
    const pw = te.encode(password);
    const saltBytes = te.encode(salt);
    if (kdf.kdfType === KdfType.PBKDF2_SHA256) {
      const base = await subtle().importKey("raw", pw, "PBKDF2", false, ["deriveBits"]);
      const bits = await subtle().deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt: saltBytes, iterations: kdf.kdfIterations }, base, 256);
      return new Uint8Array(bits);
    }
    const hw = root.hashwasm;
    if (!hw || typeof hw.argon2id !== "function") throw new Error("Argon2id implementation is not loaded.");
    const saltHash = new Uint8Array(await subtle().digest("SHA-256", saltBytes));
    const out = await hw.argon2id({
      password: pw,
      salt: saltHash,
      iterations: kdf.kdfIterations,
      memorySize: kdf.kdfMemory * 1024, // KiB
      parallelism: kdf.kdfParallelism,
      hashLength: 32,
      outputType: "binary",
    });
    return new Uint8Array(out);
  }

  async function hkdfExpand32(prk, info) {
    // RFC 5869 expand step; one block is enough for 32 bytes with SHA-256.
    const k = await subtle().importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const t1 = await subtle().sign("HMAC", k, concat(te.encode(info), new Uint8Array([1])));
    return new Uint8Array(t1);
  }

  /** Derives the 64-byte stretched key: { encKey, macKey } as raw bytes. */
  async function deriveExportKey(password, salt, kdf) {
    const material = await deriveMaterial(password, salt, validateKdf(kdf));
    const encKey = await hkdfExpand32(material, "enc");
    const macKey = await hkdfExpand32(material, "mac");
    material.fill(0);
    return { encKey, macKey };
  }

  // ---------------------------------------------------------------- EncString (type 2)

  async function encryptString(plaintext, key) {
    const iv = randomBytes(16);
    const ek = await subtle().importKey("raw", key.encKey, { name: "AES-CBC" }, false, ["encrypt"]);
    const ct = new Uint8Array(await subtle().encrypt({ name: "AES-CBC", iv }, ek, te.encode(plaintext)));
    const mk = await subtle().importKey("raw", key.macKey, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    const mac = new Uint8Array(await subtle().sign("HMAC", mk, concat(iv, ct)));
    return `2.${bytesToB64(iv)}|${bytesToB64(ct)}|${bytesToB64(mac)}`;
  }

  function parseEncString(s) {
    if (typeof s !== "string") throw new FormatError("Encrypted value is not a string.");
    const dot = s.indexOf(".");
    if (dot < 0 || s.slice(0, dot) !== "2") {
      throw new FormatError("Unsupported encryption type (expected type 2, AES-CBC-256 + HMAC-SHA256).");
    }
    const parts = s.slice(dot + 1).split("|");
    if (parts.length !== 3) throw new FormatError("Malformed encrypted value.");
    try {
      return { iv: b64ToBytes(parts[0]), ct: b64ToBytes(parts[1]), mac: b64ToBytes(parts[2]) };
    } catch (e) {
      throw new FormatError("Malformed base64 in encrypted value.");
    }
  }

  async function decryptString(encString, key) {
    const { iv, ct, mac } = parseEncString(encString);
    const mk = await subtle().importKey("raw", key.macKey, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const ok = await subtle().verify("HMAC", mk, mac, concat(iv, ct));
    if (!ok) throw new WrongPasswordError("MAC check failed (wrong password or damaged file).");
    const ek = await subtle().importKey("raw", key.encKey, { name: "AES-CBC" }, false, ["decrypt"]);
    const pt = await subtle().decrypt({ name: "AES-CBC", iv }, ek, ct);
    return td.decode(pt);
  }

  // ---------------------------------------------------------------- file formats

  /**
   * Classifies a parsed JSON file.
   * @returns "password" | "account" | "plain" | "unknown"
   */
  function detectFormat(doc) {
    if (!doc || typeof doc !== "object" || Array.isArray(doc)) return "unknown";
    if (doc.encrypted === true && doc.passwordProtected === true) return "password";
    if (doc.encrypted === true) return "account";
    if (Array.isArray(doc.items)) return "plain";
    return "unknown";
  }

  function kdfFromFile(doc) {
    const cfg = { kdfType: doc.kdfType, kdfIterations: doc.kdfIterations };
    if (doc.kdfType === KdfType.Argon2id) {
      cfg.kdfMemory = doc.kdfMemory;
      cfg.kdfParallelism = doc.kdfParallelism;
    }
    return validateKdf(cfg);
  }

  /**
   * Decrypts a password-protected export.
   * @returns {{ text: string, vault: object, kdf: object }}
   */
  async function decryptExport(doc, password) {
    if (detectFormat(doc) !== "password") throw new FormatError("Not a password-protected export.");
    for (const k of ["salt", "encKeyValidation_DO_NOT_EDIT", "data"]) {
      if (!doc[k] || typeof doc[k] !== "string") throw new FormatError(`Missing field "${k}".`);
    }
    if (!password) throw new WrongPasswordError("Password is empty.");
    const kdf = kdfFromFile(doc); // validate before spending CPU/RAM on derivation
    const key = await deriveExportKey(password, doc.salt, kdf);
    try {
      await decryptString(doc.encKeyValidation_DO_NOT_EDIT, key);
    } catch (e) {
      if (e instanceof FormatError) throw e;
      throw new WrongPasswordError("Wrong password.");
    }
    const text = await decryptString(doc.data, key);
    let vault;
    try {
      vault = JSON.parse(text);
    } catch (e) {
      throw new FormatError("Decrypted content is not valid JSON.");
    }
    if (detectFormat(vault) !== "plain") throw new FormatError("Decrypted content is not a vault export.");
    return { text, vault, kdf };
  }

  /** Builds a password-protected export (object, not yet serialized) from a plain vault object. */
  async function encryptExport(vault, password, kdfCfg) {
    if (!password) throw new Error("Password is empty.");
    const kdf = validateKdf(kdfCfg);
    const salt = bytesToB64(randomBytes(16));
    const key = await deriveExportKey(password, salt, kdf);
    const doc = {
      encrypted: true,
      passwordProtected: true,
      salt,
      kdfType: kdf.kdfType,
      kdfIterations: kdf.kdfIterations,
    };
    if (kdf.kdfType === KdfType.Argon2id) {
      doc.kdfMemory = kdf.kdfMemory;
      doc.kdfParallelism = kdf.kdfParallelism;
    }
    doc.encKeyValidation_DO_NOT_EDIT = await encryptString(newGuid(), key);
    doc.data = await encryptString(serializePlain(vault), key);
    return doc;
  }

  function serializePlain(vault) {
    return JSON.stringify(vault, null, "  ");
  }

  function serializeEncrypted(doc) {
    return JSON.stringify(doc, null, "  ");
  }

  const api = {
    KdfType, KDF_BOUNDS, KDF_DEFAULTS, KdfError, WrongPasswordError, FormatError,
    bytesToB64, b64ToBytes, newGuid, validateKdf, deriveExportKey, encryptString, decryptString,
    detectFormat, kdfFromFile, decryptExport, encryptExport, serializePlain, serializeEncrypted,
  };
  Ovo.crypto = Object.freeze(api);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
