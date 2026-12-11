/*
 * Module: ui/main.js  (global: Ovo.main)
 *
 * Purpose
 *   Starts the application: wires the header buttons, file drop, keyboard shortcuts,
 *   language and auto-lock selectors, and provides renderAll() / renderStatus().
 *   This file is loaded last.
 *
 * Keyboard
 *   Ctrl/Cmd+Z undo · Ctrl/Cmd+A select all in list · Delete delete selected · F2 rename folder
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);
  const $ = (sel) => document.querySelector(sel);

  function renderAll() {
    renderStatus();
    O.tree.render();
    O.list.render();
    O.editor.render();
  }

  function renderStatus() {
    const { h, clear } = O.dom;
    const S = O.session.state;
    const s = clear($("#status"));
    $("#btn-undo").disabled = !S.undo.length;
    if (!S.vault) return;
    s.append(h("span.file", { text: S.fileName }), " · ", h("span", { text: t("itemsCount", { n: S.vault.items.length }) }));
    if (S.loadedKdf) s.append(" · ", h("span", { text: S.loadedKdf.kdfType === 1 ? "Argon2id" : "PBKDF2" }));
    if (S.dirty) s.append(" · ", h("span.dirty", { text: t("modified") }));
  }

  function undo() {
    const label = O.session.undo();
    if (label === null) { O.dom.toast(t("nothingToUndo")); return; }
    renderAll();
    O.dom.toast(t("undone", { what: label }));
  }

  // ---------------------------------------------------------------- auto-lock warning

  let countdown = null;

  function showLockWarning(seconds) {
    const bar = $("#lock-warning");
    let left = seconds;
    const draw = () => {
      O.dom.clear(bar).append(O.dom.h("span", { text: t("lockWarning", { s: left }) }), " ",
        O.dom.h("button.small", { type: "button", text: t("stay"), onclick: () => O.session.resetIdle() }));
    };
    draw();
    bar.hidden = false;
    clearInterval(countdown);
    countdown = setInterval(() => { left = Math.max(0, left - 1); draw(); }, 1000);
  }

  function hideLockWarning() {
    clearInterval(countdown);
    const bar = $("#lock-warning");
    if (bar) bar.hidden = true;
  }

  // ---------------------------------------------------------------- static text

  function applyStaticText() {
    const { h, clear } = O.dom;
    document.documentElement.lang = O.i18n.lang;
    for (const el of document.querySelectorAll("[data-t]")) el.textContent = t(el.dataset.t);
    for (const el of document.querySelectorAll("[data-t-placeholder]")) el.placeholder = t(el.dataset.tPlaceholder);
    for (const el of document.querySelectorAll("[data-t-label]")) el.setAttribute("aria-label", t(el.dataset.tLabel));
    const tf = $("#type-filter");
    const cur = tf.value || "0";
    clear(tf).append(h("option", { value: "0", text: t("allTypes") }),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((ty) => h("option", { value: ty, text: t("type" + ty) })));
    tf.value = cur;
    const lock = $("#lock-select");
    const curLock = String(O.session.state.lockMinutes);
    clear(lock).append(...[5, 15, 30, 60].map((m) => h("option", { value: m, text: t("autoLockMin", { n: m }) })),
      h("option", { value: "0", text: t("autoLockOff") }));
    lock.value = curLock;
  }

  // ---------------------------------------------------------------- init

  function init() {
    const { h } = O.dom;
    const S = O.session.state;

    const langSel = $("#lang");
    for (const l of O.i18n.languages) langSel.append(h("option", { value: l, text: l.toUpperCase() }));
    langSel.value = O.i18n.lang;
    langSel.addEventListener("change", () => { O.i18n.lang = langSel.value; applyStaticText(); renderAll(); });
    $("#lock-select").addEventListener("change", (e) => O.session.setLockMinutes(Number(e.target.value)));
    applyStaticText();

    const fileInput = $("#file-input");
    fileInput.addEventListener("change", () => O.files.openFile(fileInput.files[0]));
    for (const b of document.querySelectorAll(".btn-open")) b.addEventListener("click", () => fileInput.click());
    $("#btn-undo").addEventListener("click", undo);
    $("#btn-save-plain").addEventListener("click", () => O.files.savePlain());
    $("#btn-save-enc").addEventListener("click", () => O.files.saveEncrypted());
    $("#btn-close").addEventListener("click", () => O.files.close());
    $("#search").addEventListener("input", (e) => { S.search = e.target.value; O.list.render(); });
    $("#type-filter").addEventListener("change", (e) => { S.typeFilter = Number(e.target.value); O.list.render(); });
    $("#toast").addEventListener("click", () => { $("#toast").hidden = true; });

    // Dropping a file anywhere on the page opens it.
    document.addEventListener("dragover", (e) => {
      if (Array.from(e.dataTransfer.types).includes("Files")) { e.preventDefault(); document.body.classList.add("file-drag"); }
    });
    document.addEventListener("dragleave", (e) => { if (!e.relatedTarget) document.body.classList.remove("file-drag"); });
    document.addEventListener("drop", (e) => {
      document.body.classList.remove("file-drag");
      if (e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); O.files.openFile(e.dataTransfer.files[0]); }
    });
    document.addEventListener("dragend", () => O.tree.setDraggingFolder(null));

    // Any user activity postpones the auto-lock.
    for (const ev of ["pointerdown", "keydown", "wheel", "dragover"]) {
      document.addEventListener(ev, () => { if (S.vault) O.session.resetIdle(); }, { passive: true, capture: true });
    }

    document.addEventListener("keydown", (e) => {
      if (!S.vault || document.querySelector("dialog[open]")) return;
      const tag = document.activeElement && document.activeElement.tagName;
      const inField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z" && !inField) { e.preventDefault(); undo(); }
      if (mod && e.key.toLowerCase() === "a" && !inField) { e.preventDefault(); O.list.selectAllVisible(); }
      if (e.key === "Delete" && !inField && S.selection.size) { e.preventDefault(); O.list.deleteSelected(); }
    });

    window.addEventListener("beforeunload", (e) => {
      if (S.vault && S.dirty) { e.preventDefault(); e.returnValue = ""; }
    });
    // Leaving the page (or the browser putting it in the back/forward cache) drops the data.
    window.addEventListener("pagehide", () => O.session.wipe());
  }

  (root.Ovo = root.Ovo || {}).main = Object.freeze({ renderAll, renderStatus, showLockWarning, hideLockWarning });

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(globalThis);
