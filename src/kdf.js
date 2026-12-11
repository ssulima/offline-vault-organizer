/*
 * Module: kdf.js  (global: Ovo.kdf)
 *
 * Purpose
 *   The slow, memory-hungry part of the export format: turning a password into 32 bytes of
 *   key material with PBKDF2-SHA256 (WebCrypto) or Argon2id (vendored hash-wasm).
 *   No DOM, no state.
 *
 * Where it runs
 *   In the browser this file runs inside a Web Worker (see ui/kdf-client.js and kdf-worker.js),
 *   so the page stays responsive, the user can cancel, and cancelling frees the Argon2 memory
 *   at once by terminating the worker. In Node (tests) it is called directly.
 *   The worker bundle is: vendor/hash-wasm-argon2.umd.min.js + kdf.js + kdf-worker.js.
 *
 * Format (bitwarden/sdk-internal: bitwarden-crypto/src/keys/kdf.rs)
 *   PBKDF2   : PBKDF2-HMAC-SHA256(password, salt, iterations, 32 bytes)
 *   Argon2id : Argon2id v1.3(password, SHA-256(salt), t=iterations, m=memory MiB, p=parallelism, 32 bytes)
 *   `salt` is the UTF-8 bytes of the salt *string* of the file (not the decoded base64).
 *
 * Parameters must already be validated (see Ovo.crypto.validateKdf); this module trusts them.
 */
(function (root) {
  "use strict";

  /**
   * @param {Uint8Array} password  UTF-8 password bytes (caller wipes them)
   * @param {Uint8Array} salt      UTF-8 bytes of the salt string
   * @param {{kdfType:number,kdfIterations:number,kdfMemory?:number,kdfParallelism?:number}} kdf
   * @returns {Promise<Uint8Array>} 32 bytes of key material (caller wipes them)
   */
  async function derive(password, salt, kdf) {
    const subtle = root.crypto && root.crypto.subtle;
    if (!subtle) throw new Error("WebCrypto is not available. Open the file directly from disk in a modern browser.");
    if (kdf.kdfType === 0) {
      const base = await subtle.importKey("raw", password, "PBKDF2", false, ["deriveBits"]);
      const bits = await subtle.deriveBits(
        { name: "PBKDF2", hash: "SHA-256", salt, iterations: kdf.kdfIterations }, base, 256);
      return new Uint8Array(bits);
    }
    if (kdf.kdfType !== 1) throw new Error("Unknown KDF type.");
    const hw = root.hashwasm;
    if (!hw || typeof hw.argon2id !== "function") throw new Error("Argon2id implementation is not loaded.");
    const saltHash = new Uint8Array(await subtle.digest("SHA-256", salt));
    const out = await hw.argon2id({
      password,
      salt: saltHash,
      iterations: kdf.kdfIterations,
      memorySize: kdf.kdfMemory * 1024, // MiB -> KiB
      parallelism: kdf.kdfParallelism,
      hashLength: 32,
      outputType: "binary",
    });
    return new Uint8Array(out);
  }

  (root.Ovo = root.Ovo || {}).kdf = Object.freeze({ derive });
  if (typeof module !== "undefined" && module.exports) module.exports = { derive };
})(typeof globalThis !== "undefined" ? globalThis : this);
