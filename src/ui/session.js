/*
 * Module: ui/session.js  (global: Ovo.session)
 *
 * Purpose
 *   Holds the in-memory state of the open vault and everything about its lifetime:
 *   undo history, the item being edited, auto-lock on inactivity, clipboard clearing,
 *   and wiping all decrypted data.
 *
 * Security notes
 *   - Decrypted data exists only in this tab's memory (state.vault, state.undo, the DOM).
 *     It is never written to localStorage, IndexedDB, cookies or any cache.
 *   - wipe() drops every reference to decrypted data and empties the DOM. JavaScript cannot
 *     force the garbage collector or overwrite strings and objects, so copies may stay in memory
 *     until the engine reuses it; closing the tab is the only thing that releases it all. Byte
 *     buffers we control (passwords as bytes, keys) are zeroed elsewhere, see crypto.js.
 *   - Auto-lock wipes the vault after a period without keyboard/mouse activity
 *     (default 15 minutes, with a 60 second warning). Unsaved changes are lost by design.
 *   - Copied values are overwritten in the clipboard after 30 seconds, or when the vault is
 *     closed or locked. This is best effort only (see copy()): it cannot protect against other
 *     programs reading the clipboard, and does not run if the tab is closed first.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;

  const ALL = "\u0000all";
  const NONE = "\u0000none";
  const FAV = "\u0000fav";
  const UNDO_LIMIT = 50;
  const CLIPBOARD_CLEAR_MS = 30 * 1000;
  const LOCK_WARNING_MS = 60 * 1000;

  const state = {
    vault: null,
    kind: "folders", // "folders" | "collections"
    fileName: "",
    loadedKdf: null, // KDF settings of the opened file, offered again when saving encrypted
    dirty: false,
    view: ALL, // ALL | NONE | FAV | folder path
    selection: new Set(),
    anchorId: null,
    activeId: null,
    search: "",
    typeFilter: 0,
    collapsed: new Set(),
    undo: [], // [{ label, vault: JSON string }]
    edit: null, // { id, origPassword } while an item is being edited
    lockMinutes: 15,
  };

  // ---------------------------------------------------------------- open / wipe

  function open(vault, fileName, kdf) {
    state.vault = vault;
    state.kind = O.model.containerKind(vault);
    O.model.ensureContainers(vault);
    state.fileName = fileName;
    state.loadedKdf = kdf;
    state.dirty = false;
    state.view = ALL;
    state.selection = new Set();
    state.activeId = null;
    state.anchorId = null;
    state.undo = [];
    state.edit = null;
    state.search = "";
    state.typeFilter = 0;
    state.collapsed = new Set();
    resetIdle();
  }

  /** Drops all decrypted data from memory and the page. */
  function wipe() {
    state.vault = null;
    state.undo = [];
    state.selection = new Set();
    state.activeId = null;
    state.anchorId = null;
    state.edit = null;
    state.dirty = false;
    state.loadedKdf = null;
    state.fileName = "";
    state.search = "";
    O.dialogs.closeAll();
    clearClipboard();
    for (const sel of ["#tree", "#list", "#editor", "#bulk", "#status"]) {
      const el = document.querySelector(sel);
      if (el) O.dom.clear(el);
    }
    for (const sel of ["#file-input", "#search"]) {
      const el = document.querySelector(sel);
      if (el) el.value = "";
    }
    document.body.classList.remove("has-vault");
    stopIdle();
  }

  // ---------------------------------------------------------------- undo & dirty flag

  function markDirty() {
    state.dirty = true;
    O.main.renderStatus();
  }

  /** Saves the current vault so the next change can be undone. */
  function snapshot(label) {
    finishEdit();
    pushUndo(label);
  }

  function pushUndo(label) {
    state.undo.push({ label, vault: JSON.stringify(state.vault) });
    if (state.undo.length > UNDO_LIMIT) state.undo.shift();
  }

  /** Reverts the last change. Returns its label, or null when there is nothing to undo. */
  function undo() {
    const s = state.undo.pop();
    if (!s) return null;
    state.edit = null;
    state.vault = JSON.parse(s.vault);
    state.kind = O.model.containerKind(state.vault);
    const ids = new Set(state.vault.items.map((i) => i.id));
    state.selection = new Set([...state.selection].filter((id) => ids.has(id)));
    if (state.activeId && !ids.has(state.activeId)) state.activeId = null;
    state.dirty = true;
    return s.label;
  }

  // ---------------------------------------------------------------- edit session

  /** Called before each change in the editor: one undo step per item editing session. */
  function beginEdit(item) {
    if (state.edit && state.edit.id === item.id) return;
    finishEdit();
    pushUndo(item.name || O.i18n.t("unnamed"));
    state.edit = { id: item.id, origPassword: item.login ? item.login.password : null };
  }

  /** Ends the editing session; a changed login password goes to the password history. */
  function finishEdit() {
    const s = state.edit;
    if (!s) return;
    state.edit = null;
    const item = state.vault && state.vault.items.find((i) => i.id === s.id);
    if (item && item.login && s.origPassword && item.login.password !== s.origPassword) {
      O.model.pushPasswordHistory(item, s.origPassword);
    }
  }

  // ---------------------------------------------------------------- auto-lock

  let idleTimer = null;
  let warnTimer = null;

  function resetIdle() {
    stopIdle();
    if (!state.vault || !state.lockMinutes) return;
    const ms = state.lockMinutes * 60 * 1000;
    warnTimer = setTimeout(() => O.main.showLockWarning(LOCK_WARNING_MS / 1000), Math.max(0, ms - LOCK_WARNING_MS));
    idleTimer = setTimeout(() => {
      wipe();
      O.dom.toast(O.i18n.t("lockedIdle"));
    }, ms);
  }

  function stopIdle() {
    clearTimeout(idleTimer);
    clearTimeout(warnTimer);
    idleTimer = warnTimer = null;
    if (O.main) O.main.hideLockWarning();
  }

  function setLockMinutes(min) {
    state.lockMinutes = min;
    resetIdle();
  }

  // ---------------------------------------------------------------- clipboard

  let clipTimer = null;

  /** Overwrites the clipboard now, if we copied something into it. Best effort. */
  function clearClipboard() {
    if (clipTimer === null) return;
    clearTimeout(clipTimer);
    clipTimer = null;
    try {
      navigator.clipboard.writeText("").catch(() => { /* page not focused or not allowed */ });
    } catch (e) { /* clipboard API missing */ }
  }

  /**
   * Copies text and tries to overwrite the clipboard after 30 seconds, or sooner when the vault
   * is closed or locked. This is a timer inside the page: it does not run if the tab is closed
   * first, browsers may refuse the write while the page is not focused, and other programs
   * (clipboard managers, other users of the device) can read the value in the meantime.
   */
  async function copy(text) {
    await navigator.clipboard.writeText(text);
    clearTimeout(clipTimer);
    clipTimer = setTimeout(clearClipboard, CLIPBOARD_CLEAR_MS);
  }

  (root.Ovo = root.Ovo || {}).session = Object.freeze({
    ALL, NONE, FAV, state, open, wipe, markDirty, snapshot, undo, beginEdit, finishEdit,
    resetIdle, stopIdle, setLockMinutes, copy,
  });
})(globalThis);
