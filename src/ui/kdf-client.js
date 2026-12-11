/*
 * Module: ui/kdf-client.js  (global: Ovo.kdfClient)
 *
 * Purpose
 *   Runs the slow key derivation (Argon2id / PBKDF2) in a Web Worker and installs itself as
 *   the KDF runner of Ovo.crypto. Gives the UI what a long computation needs:
 *   cancelling (AbortSignal), a time limit, and readable errors.
 *
 * How the worker is made
 *   The worker code (vendor Argon2 + kdf.js + kdf-worker.js) is embedded in the page as an
 *   inert <script type="text/plain" id="kdf-worker-src">. It is turned into a Blob, started
 *   from a blob: URL, and terminated when the result arrives, on cancel, or on timeout.
 *   Terminating releases all of the Argon2 memory immediately.
 *
 * Security notes
 *   - CSP: `worker-src blob:` is the only thing this needs. The worker inherits the page's
 *     policy, so it cannot use the network either.
 *   - Trusted Types: Worker() is a script sink, so the URL goes through a policy that accepts
 *     exactly the blob: URL created here and nothing else.
 *   - Password and salt bytes are copied for the worker and transferred; the worker wipes its
 *     copies. The key material comes back as a transferred buffer.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const TIMEOUT_MS = 10 * 60 * 1000;

  class KdfCancelled extends Error {}
  class KdfTimeout extends Error {}
  class KdfResourceError extends Error {}
  class KdfUnavailable extends Error {}

  let policy = null;
  function scriptUrlPolicy() {
    if (policy) return policy;
    const tt = root.trustedTypes;
    policy = tt && tt.createPolicy
      ? tt.createPolicy("ovo-kdf-worker", { createScriptURL: (u) => {
        if (!/^blob:/.test(u)) throw new TypeError("Only blob: worker URLs are allowed.");
        return u;
      } })
      : { createScriptURL: (u) => u };
    return policy;
  }

  /** Looks like an out-of-memory failure of WebAssembly / the browser. */
  const isResourceError = (name, msg) =>
    /RangeError/.test(name) || /memory|allocate|out of|too large|WebAssembly/i.test(msg);

  /**
   * @param {Uint8Array} password
   * @param {Uint8Array} salt
   * @param {object} kdf validated KDF settings
   * @param {{signal?: AbortSignal, timeoutMs?: number}} [opts]
   * @returns {Promise<Uint8Array>} 32 bytes of key material
   */
  function run(password, salt, kdf, opts) {
    const { signal, timeoutMs = TIMEOUT_MS } = opts || {};
    return new Promise((resolve, reject) => {
      if (signal && signal.aborted) { reject(new KdfCancelled("Cancelled.")); return; }
      const src = document.getElementById("kdf-worker-src");
      if (!src || typeof Worker !== "function") { reject(new KdfUnavailable("Web Workers are not available.")); return; }
      let url = null;
      let worker = null;
      let timer = null;
      const cleanup = () => {
        clearTimeout(timer);
        if (signal) signal.removeEventListener("abort", onAbort);
        if (worker) worker.terminate();
        if (url) URL.revokeObjectURL(url);
        worker = url = null;
      };
      const fail = (e) => { cleanup(); reject(e); };
      const onAbort = () => fail(new KdfCancelled("Cancelled."));
      try {
        url = URL.createObjectURL(new Blob([src.textContent], { type: "text/javascript" }));
        worker = new Worker(scriptUrlPolicy().createScriptURL(url));
      } catch (e) {
        fail(new KdfUnavailable(e.message || "Could not start the worker."));
        return;
      }
      if (signal) signal.addEventListener("abort", onAbort);
      timer = setTimeout(() => fail(new KdfTimeout("Key derivation took too long.")), timeoutMs);
      worker.onmessage = (e) => {
        const d = e.data;
        if (d && d.ok) { const out = new Uint8Array(d.out); cleanup(); resolve(out); return; }
        const msg = (d && d.error) || "Key derivation failed.";
        fail(isResourceError((d && d.name) || "", msg) ? new KdfResourceError(msg) : new Error(msg));
      };
      worker.onerror = (e) => { e.preventDefault(); fail(new KdfResourceError(e.message || "The worker failed.")); };
      // Copies go to the worker so the caller can wipe its own arrays right away.
      const pw = password.slice();
      const sl = salt.slice();
      worker.postMessage({ password: pw, salt: sl, kdf }, [pw.buffer, sl.buffer]);
    });
  }

  O.crypto.setKdfRunner((pw, salt, kdf, opts) => run(pw, salt, kdf, opts));
  O.kdfClient = Object.freeze({ run, KdfCancelled, KdfTimeout, KdfResourceError, KdfUnavailable, TIMEOUT_MS });
})(globalThis);
