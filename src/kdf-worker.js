/*
 * Module: kdf-worker.js  (runs only inside the Web Worker created by ui/kdf-client.js)
 *
 * Purpose
 *   Receives { password, salt, kdf } (the byte arrays are transferred, not copied), runs
 *   Ovo.kdf.derive and posts back the 32 key bytes. Wipes its copy of the password.
 *   The main thread cancels by terminating the worker, which also frees all Argon2 memory.
 *
 * Security notes
 *   The worker is created from a blob: URL of this very bundle and inherits the page's
 *   Content-Security-Policy, so it has no network access either (connect-src 'none').
 */
"use strict";
self.onmessage = async (e) => {
  const { password, salt, kdf } = e.data;
  try {
    const out = await self.Ovo.kdf.derive(password, salt, kdf);
    self.postMessage({ ok: true, out }, [out.buffer]);
  } catch (err) {
    self.postMessage({ ok: false, error: String((err && err.message) || err), name: String((err && err.name) || "Error") });
  } finally {
    password.fill(0);
    salt.fill(0);
  }
};
