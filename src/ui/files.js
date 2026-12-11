/*
 * Module: ui/files.js  (global: Ovo.files)
 *
 * Purpose
 *   Opening an export file (plain or password protected) and saving the result
 *   (plain or re-encrypted).
 *
 * Security notes
 *   - Files are read with the File API from a file picker or drag & drop; nothing is uploaded.
 *   - Saving creates a Blob in memory and hands it to the browser's download; the object URL
 *     is revoked shortly after.
 *   - Before an encrypted file is offered for download it is decrypted again and compared with
 *     the vault in memory, so a broken file is never produced silently.
 *   - Saving unencrypted needs an explicit confirmation with a warning.
 *   - Hostile files: the size is checked before the file is read, the structure is validated
 *     (ui-independent, see validate.js) before a vault is opened, and the key derivation
 *     settings are checked against the official ranges and, when they need a lot of memory,
 *     confirmed by the user. The derivation runs in a cancellable worker (kdf-client.js).
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);

  const HEAVY_MIB = 256; // ask before deriving a key that needs at least this much memory

  /** Human description of a KDF for the password prompt. */
  function describeKdf(kdf) {
    return kdf.kdfType === 1
      ? `Argon2id: ${kdf.kdfMemory} MiB, ${kdf.kdfIterations} iterations, parallelism ${kdf.kdfParallelism}`
      : `PBKDF2-SHA256: ${kdf.kdfIterations} iterations`;
  }

  /**
   * Asks for confirmation when a file (or a setting) asks for a lot of memory.
   * navigator.deviceMemory exists only in Chromium and is rounded; it is a hint, not a limit.
   */
  async function confirmHeavy(kdf) {
    const mib = O.crypto.kdfCostMiB(kdf);
    const dm = navigator.deviceMemory ? navigator.deviceMemory * 1024 : 0;
    const exceeds = dm && mib > dm / 4;
    if (mib < HEAVY_MIB && !exceeds) return true;
    const text = t("kdfHeavyText", { settings: describeKdf(kdf), mib }) + (exceeds ? "\n\n" + t("kdfHeavyDevice", { gib: navigator.deviceMemory }) : "");
    return O.dialogs.confirm(t("kdfHeavyTitle"), text, t("continue"), true);
  }

  /** Turns errors of the key derivation into a short message for the user. */
  function kdfMessage(e) {
    const K = O.kdfClient;
    if (e instanceof K.KdfTimeout) return t("kdfTimeout");
    if (e instanceof K.KdfResourceError) return t("kdfMemoryFail");
    if (e instanceof K.KdfUnavailable) return t("kdfNoWorker");
    return e.message || String(e);
  }

  /** Shows "Deriving key… N s" in the dialog while `fn` runs. */
  async function withProgress(show, fn) {
    const t0 = Date.now();
    const tick = () => show(t("deriving", { s: Math.round((Date.now() - t0) / 1000) }));
    tick();
    const timer = setInterval(tick, 1000);
    try {
      return await fn();
    } finally {
      clearInterval(timer);
    }
  }

  /** Reads and checks a file; returns the parsed JSON or null (after showing the reason). */
  async function readJson(file) {
    const V = O.validate;
    if (/\.csv$/i.test(file.name)) { O.dom.toast(t("errCsv"), true); return null; }
    const big = V.checkFileSize(file.size);
    if (big) { O.dom.toast(t("errTooLarge", { mib: big.limitMiB }), true); return null; }
    const text = (await file.text()).replace(/^\uFEFF/, "");
    try {
      return JSON.parse(text);
    } catch (e) {
      O.dom.toast(e instanceof RangeError ? t("errTooDeep") : t("errJson"), true);
      return null;
    }
  }

  /** Checks structure and limits of a plain export; shows the problems and returns false if invalid. */
  function checkVault(vault) {
    const r = O.validate.validateExport(vault);
    if (r.ok) return true;
    const lines = r.errors.slice(0, 5).map((e) => `${e.path}: ${e.message}`);
    O.dom.toast(t("errInvalid", { n: r.errors.length, list: lines.join("; ") }), true);
    return false;
  }

  async function openFile(file) {
    const S = O.session.state;
    if (!file) return;
    if (S.vault && S.dirty && !(await O.dialogs.confirm(t("close"), t("confirmClose")))) return;
    const doc = await readJson(file);
    if (doc === null) return;
    const format = O.crypto.detectFormat(doc);
    if (format === "account") { O.dom.toast(t("errAccount"), true); return; }
    if (format === "unknown") { O.dom.toast(t("errUnknown"), true); return; }
    if (format === "plain") {
      if (checkVault(doc)) load(doc, file.name, null);
      return;
    }

    let kdf;
    try {
      kdf = O.crypto.kdfFromFile(doc); // refuses settings outside the official ranges before anything is derived
    } catch (e) {
      O.dom.toast(e.message, true);
      return;
    }
    if (!(await confirmHeavy(kdf))) return;

    let result = null;
    await O.dialogs.dialog({
      title: t("passwordPrompt"),
      text: t("passwordPromptText") + "\n" + describeKdf(kdf),
      fields: [{ name: "password", type: "password", label: t("filePassword") }],
      okLabel: t("unlock"),
      onSubmit: async (v, show, signal) => {
        await O.dom.nextFrame();
        try {
          result = await withProgress(show, () => O.crypto.decryptExport(doc, v.password, { signal }));
        } catch (e) {
          if (e instanceof O.crypto.WrongPasswordError) { show(t("wrongPassword"), true); return false; }
          if (e instanceof O.kdfClient.KdfCancelled) { show(t("kdfCancelled")); return false; }
          throw new Error(kdfMessage(e));
        }
        if (!checkVault(result.vault)) { result = null; return true; }
        return true;
      },
    });
    if (result) load(result.vault, file.name, result.kdf);
  }

  function load(vault, fileName, kdf) {
    O.session.open(vault, fileName, kdf);
    document.querySelector("#search").value = "";
    document.querySelector("#type-filter").value = "0";
    document.body.classList.add("has-vault");
    O.main.renderAll();
    O.dom.toast(t("loaded", { n: vault.items.length }));
  }

  async function close() {
    if (O.session.state.dirty && !(await O.dialogs.confirm(t("close"), t("confirmClose")))) return;
    O.session.wipe();
    O.dom.toast(t("closed"));
  }

  // ---------------------------------------------------------------- saving

  function download(text, name) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = O.dom.h("a", { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function outputName(suffix) {
    const base = (O.session.state.fileName || "vault-export").replace(/\.json$/i, "");
    return `${base}-${suffix}.json`;
  }

  async function confirmProblems() {
    const problems = O.model.validateVault(O.session.state.vault);
    if (!problems.length) return true;
    const lines = problems.slice(0, 12).map((p) => `• ${p.item.name || t("unnamed")}: ${t("problem_" + p.code)}`);
    if (problems.length > 12) lines.push(`… +${problems.length - 12}`);
    return O.dialogs.confirm(t("problemsTitle"), lines.join("\n"), t("saveAnyway"));
  }

  function saved(name) {
    O.session.state.dirty = false;
    O.main.renderStatus();
    O.dom.toast(t("saved", { file: name }));
  }

  async function savePlain() {
    const S = O.session.state;
    O.session.finishEdit();
    if (!(await confirmProblems())) return;
    if (!(await O.dialogs.confirm(t("plainWarnTitle"), t("plainWarnText"), t("saveAnyway"), true))) return;
    const name = outputName("organized");
    download(O.crypto.serializePlain(S.vault), name);
    saved(name);
  }

  async function saveEncrypted() {
    const S = O.session.state;
    const Cr = O.crypto;
    O.session.finishEdit();
    if (!(await confirmProblems())) return;
    const k = S.loadedKdf || Cr.KDF_DEFAULTS.pbkdf2;
    const argon = k.kdfType === 1 ? k : Cr.KDF_DEFAULTS.argon2id;
    const pbkdfIter = k.kdfType === 0 ? k.kdfIterations : Cr.KDF_DEFAULTS.pbkdf2.kdfIterations;
    const syncKdfFields = (inputs) => {
      const isArgon = inputs.kdfType.value === "1";
      for (const n of ["kdfMemory", "kdfParallelism"]) inputs[n].closest("label").hidden = !isArgon;
      const it = inputs.kdfIterations;
      if (it.dataset.kdf !== inputs.kdfType.value) {
        it.value = isArgon ? argon.kdfIterations : pbkdfIter;
        it.dataset.kdf = inputs.kdfType.value;
      }
    };
    const name = outputName("organized-encrypted");
    const res = await O.dialogs.dialog({
      title: t("encryptTitle"),
      text: t("encryptText"),
      fields: [
        { name: "kdfType", type: "select", label: t("kdf"), help: "kdf", value: String(k.kdfType),
          options: [["0", "PBKDF2-SHA256"], ["1", "Argon2id"]], onChange: syncKdfFields },
        { name: "kdfIterations", type: "number", label: t("kdfIterations"), help: "iterations", value: k.kdfIterations },
        { name: "kdfMemory", type: "number", label: t("kdfMemory"), help: "memory", value: argon.kdfMemory, min: 16, max: 1024 },
        { name: "kdfParallelism", type: "number", label: t("kdfParallelism"), help: "parallelism", value: argon.kdfParallelism, min: 1, max: 16 },
        { name: "password", type: "password", label: t("newPassword"), autocomplete: "new-password" },
        { name: "password2", type: "password", label: t("confirmPassword"), autocomplete: "new-password" },
      ],
      okLabel: t("save"),
      onSubmit: async (v, show, signal) => {
        if (v.password !== v.password2) { show(t("passwordsDiffer"), true); return false; }
        if ([...v.password].length < 12) { show(t("passwordTooShort"), true); return false; }
        const kdf = { kdfType: Number(v.kdfType), kdfIterations: Number(v.kdfIterations) };
        if (kdf.kdfType === 1) { kdf.kdfMemory = Number(v.kdfMemory); kdf.kdfParallelism = Number(v.kdfParallelism); }
        Cr.validateKdf(kdf); // throws a readable message when out of range
        if (!S.confirmedKdf || S.confirmedKdf !== JSON.stringify(kdf)) {
          if (!(await confirmHeavy(kdf))) return false;
          S.confirmedKdf = JSON.stringify(kdf);
        }
        await O.dom.nextFrame();
        try {
          await withProgress(show, async () => {
            const plain = Cr.serializePlain(S.vault);
            const doc = await Cr.encryptExport(S.vault, v.password, kdf, { signal });
            const out = Cr.serializeEncrypted(doc);
            const check = await Cr.decryptExport(JSON.parse(out), v.password, { signal });
            if (Cr.serializePlain(check.vault) !== plain) throw new Error("Self-check failed: the encrypted file does not match.");
            download(out, name);
          });
        } catch (e) {
          if (e instanceof O.kdfClient.KdfCancelled) { show(t("kdfCancelled")); return false; }
          throw new Error(kdfMessage(e));
        }
        return true;
      },
    });
    if (res) saved(name);
  }

  (root.Ovo = root.Ovo || {}).files = Object.freeze({ openFile, load, close, savePlain, saveEncrypted });
})(globalThis);
