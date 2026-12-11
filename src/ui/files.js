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
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);

  async function openFile(file) {
    const S = O.session.state;
    if (!file) return;
    if (S.vault && S.dirty && !(await O.dialogs.confirm(t("close"), t("confirmClose")))) return;
    if (/\.csv$/i.test(file.name)) { O.dom.toast(t("errCsv"), true); return; }
    const text = (await file.text()).replace(/^﻿/, "");
    let doc;
    try {
      doc = JSON.parse(text);
    } catch (e) {
      O.dom.toast(t("errJson"), true);
      return;
    }
    const format = O.crypto.detectFormat(doc);
    if (format === "account") { O.dom.toast(t("errAccount"), true); return; }
    if (format === "unknown") { O.dom.toast(t("errUnknown"), true); return; }
    if (format === "plain") { load(doc, file.name, null); return; }

    let result = null;
    await O.dialogs.dialog({
      title: t("passwordPrompt"),
      text: t("passwordPromptText"),
      fields: [{ name: "password", type: "password", label: t("filePassword") }],
      okLabel: t("unlock"),
      onSubmit: async (v, show) => {
        show(t("deriving"));
        await O.dom.nextFrame();
        try {
          result = await O.crypto.decryptExport(doc, v.password);
          return true;
        } catch (e) {
          if (e instanceof O.crypto.WrongPasswordError) { show(t("wrongPassword"), true); return false; }
          throw e;
        }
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
        { name: "kdfType", type: "select", label: t("kdf"), value: String(k.kdfType),
          options: [["0", "PBKDF2-SHA256"], ["1", "Argon2id"]], onChange: syncKdfFields },
        { name: "kdfIterations", type: "number", label: t("kdfIterations"), value: k.kdfIterations },
        { name: "kdfMemory", type: "number", label: t("kdfMemory"), value: argon.kdfMemory, min: 16, max: 1024 },
        { name: "kdfParallelism", type: "number", label: t("kdfParallelism"), value: argon.kdfParallelism, min: 1, max: 16 },
        { name: "password", type: "password", label: t("newPassword"), autocomplete: "new-password" },
        { name: "password2", type: "password", label: t("confirmPassword"), autocomplete: "new-password" },
      ],
      okLabel: t("save"),
      onSubmit: async (v, show) => {
        if (v.password !== v.password2) { show(t("passwordsDiffer"), true); return false; }
        if ([...v.password].length < 12) { show(t("passwordTooShort"), true); return false; }
        const kdf = { kdfType: Number(v.kdfType), kdfIterations: Number(v.kdfIterations) };
        if (kdf.kdfType === 1) { kdf.kdfMemory = Number(v.kdfMemory); kdf.kdfParallelism = Number(v.kdfParallelism); }
        Cr.validateKdf(kdf); // throws a readable message when out of range
        show(t("encrypting"));
        await O.dom.nextFrame();
        const plain = Cr.serializePlain(S.vault);
        const doc = await Cr.encryptExport(S.vault, v.password, kdf);
        const out = Cr.serializeEncrypted(doc);
        const check = await Cr.decryptExport(JSON.parse(out), v.password);
        if (Cr.serializePlain(check.vault) !== plain) throw new Error("Self-check failed: the encrypted file does not match.");
        download(out, name);
        return true;
      },
    });
    if (res) saved(name);
  }

  (root.Ovo = root.Ovo || {}).files = Object.freeze({ openFile, load, close, savePlain, saveEncrypted });
})(globalThis);
