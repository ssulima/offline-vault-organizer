/*
 * Module: ui/list.js  (global: Ovo.list)
 *
 * Purpose
 *   The middle column: search, type filter, the list of items in the current view,
 *   multi-selection (click, Ctrl/Cmd-click, Shift-click, checkboxes, Ctrl+A), dragging the
 *   selection, and bulk actions (move, add to / remove from collection, delete, new item).
 *
 * Security notes
 *   - The list shows names and harmless subtitles (username, last 4 card digits); secrets are
 *     shown only in the editor, masked by default.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);

  // ---------------------------------------------------------------- queries

  /** Folder paths an item belongs to. */
  function itemPaths(item) {
    const S = O.session.state;
    const byId = new Map(S.vault[S.kind].map((c) => [c.id, O.model.normalizePath(c.name)]));
    return O.model.itemContainers(S.vault, item).map((id) => byId.get(id)).filter(Boolean);
  }

  function inView(item) {
    const { state: S, ALL, NONE, FAV } = O.session;
    if (S.view === ALL) return true;
    if (S.view === FAV) return !!item.favorite;
    const paths = itemPaths(item);
    if (S.view === NONE) return paths.length === 0;
    return paths.includes(S.view);
  }

  /** One-line description under the item name. */
  function subtitle(item) {
    const o = item[O.model.TYPE_PROP[item.type]] || {};
    switch (item.type) {
      case 1: return o.username || (o.uris && o.uris[0] && o.uris[0].uri) || "";
      case 3: return [o.brand, o.number ? "*" + String(o.number).slice(-4) : ""].filter(Boolean).join(", ");
      case 4: return [o.firstName, o.lastName].filter(Boolean).join(" ") || o.email || "";
      case 5: return o.keyFingerprint || "";
      case 6: return o.bankName || "";
      case 7: return [o.firstName, o.lastName].filter(Boolean).join(" ");
      case 8: return [o.givenName, o.surname].filter(Boolean).join(" ");
      default: return "";
    }
  }

  function matches(item, q) {
    if (!q) return true;
    const hay = [item.name, item.notes, subtitle(item)];
    if (item.login && Array.isArray(item.login.uris)) for (const u of item.login.uris) hay.push(u.uri);
    if (Array.isArray(item.fields)) for (const f of item.fields) hay.push(f.name);
    return hay.some((s) => s && String(s).toLowerCase().includes(q));
  }

  function visibleItems() {
    const S = O.session.state;
    const q = S.search.trim().toLowerCase();
    return S.vault.items
      .filter((i) => inView(i) && (!S.typeFilter || i.type === S.typeFilter) && matches(i, q))
      .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base", numeric: true }));
  }

  // ---------------------------------------------------------------- rendering

  function render() {
    const { h, clear } = O.dom;
    const { state: S, ALL, FAV } = O.session;
    const list = clear(document.querySelector("#list"));
    if (!S.vault) return;
    const items = visibleItems();
    const visible = new Set(items.map((i) => i.id));
    for (const id of [...S.selection]) if (!visible.has(id)) S.selection.delete(id);
    renderBulkBar(items);
    if (!items.length) { list.append(h("p.empty", { text: t("noItems") })); return; }
    const showPath = S.view === ALL || S.view === FAV;
    for (const item of items) {
      const selected = S.selection.has(item.id);
      const row = h("div.item" + (selected ? ".selected" : "") + (S.activeId === item.id ? ".active" : ""), {
        draggable: "true", role: "option", "aria-selected": selected ? "true" : "false", tabindex: "0", "data-id": item.id,
        onclick: (e) => click(e, item.id, items),
        onkeydown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); click(e, item.id, items); } },
        ondragstart: (e) => {
          if (!S.selection.has(item.id)) { S.selection = new Set([item.id]); S.anchorId = item.id; }
          e.dataTransfer.setData(O.tree.DT_ITEMS, JSON.stringify([...S.selection]));
          e.dataTransfer.setData("text/plain", t("selected", { n: S.selection.size }));
          e.dataTransfer.effectAllowed = "copyMove";
          markSelection();
        },
      });
      const paths = itemPaths(item);
      const parts = [
        h("input.pick", { type: "checkbox", checked: selected, "aria-label": item.name || t("unnamed"),
          onclick: (e) => { e.stopPropagation(); toggle(item.id); } }),
        h("span.type-icon.t" + item.type, { title: t("type" + item.type), "aria-hidden": "true" }),
        h("span.item-main", {},
          h("span.item-name", { text: (item.favorite ? "★ " : "") + (item.name || t("unnamed")) }),
          h("span.item-sub", { text: subtitle(item) })),
      ];
      if (item.login && Array.isArray(item.login.fido2Credentials) && item.login.fido2Credentials.length) parts.push(h("span.badge", { text: "passkey" }));
      if (item.archivedDate) parts.push(h("span.badge", { text: t("f_archived") }));
      if (showPath && paths.length) parts.push(h("span.badge.path", { text: paths.join(", ") }));
      row.append(...parts);
      list.append(row);
    }
  }

  /** Updates only the selection highlight (cheaper than a full render). */
  function markSelection() {
    const S = O.session.state;
    for (const row of document.querySelectorAll("#list .item")) {
      const sel = S.selection.has(row.dataset.id);
      row.classList.toggle("selected", sel);
      row.setAttribute("aria-selected", sel ? "true" : "false");
      row.querySelector("input.pick").checked = sel;
    }
    renderBulkBar(null);
  }

  /** Refreshes one row's text after an edit, without rebuilding the list. */
  function refreshRow(item) {
    const row = document.querySelector(`#list .item[data-id="${CSS.escape(item.id)}"]`);
    if (!row) return;
    row.querySelector(".item-name").textContent = (item.favorite ? "★ " : "") + (item.name || t("unnamed"));
    row.querySelector(".item-sub").textContent = subtitle(item);
  }

  function click(e, id, items) {
    const S = O.session.state;
    if (e.shiftKey && S.anchorId) {
      const ids = items.map((i) => i.id);
      const a = ids.indexOf(S.anchorId);
      const b = ids.indexOf(id);
      if (a >= 0 && b >= 0) {
        if (!(e.ctrlKey || e.metaKey)) S.selection.clear();
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) S.selection.add(ids[i]);
        markSelection();
        return;
      }
    }
    if (e.ctrlKey || e.metaKey) { toggle(id); return; }
    S.selection = new Set([id]);
    S.anchorId = id;
    O.editor.open(id);
  }

  function toggle(id) {
    const S = O.session.state;
    if (S.selection.has(id)) S.selection.delete(id); else S.selection.add(id);
    S.anchorId = id;
    markSelection();
  }

  function selectAllVisible() {
    O.session.state.selection = new Set(visibleItems().map((i) => i.id));
    markSelection();
  }

  function renderBulkBar(items) {
    const { h, clear } = O.dom;
    const { state: S, ALL, NONE, FAV } = O.session;
    const bar = clear(document.querySelector("#bulk"));
    if (!S.vault) return;
    items = items || visibleItems();
    const n = S.selection.size;
    const all = items.length > 0 && items.every((i) => S.selection.has(i.id));
    bar.append(h("label.check", {}, h("input", { type: "checkbox", checked: all, onchange: (e) => {
      S.selection = e.target.checked ? new Set(items.map((i) => i.id)) : new Set();
      markSelection();
    } }), h("span", { text: n ? t("selected", { n }) : t("selectAll") })));

    const isCol = S.kind === "collections";
    if (n) {
      const paths = O.tree.folderPaths();
      const NOFOLDER = "\u0000";
      const moveSel = h("select", { "aria-label": t("moveTo") }, h("option", { value: "", text: t("moveTo") }),
        h("option", { value: NOFOLDER, text: isCol ? t("unassigned") : t("noFolder") }),
        paths.map((p) => h("option", { value: p, text: p })));
      moveSel.addEventListener("change", () => {
        if (moveSel.value) O.tree.moveItemsTo([...S.selection], moveSel.value === NOFOLDER ? "" : moveSel.value, false);
      });
      bar.append(moveSel);
      if (isCol) {
        const addSel = h("select", { "aria-label": t("addTo") }, h("option", { value: "", text: t("addTo") }),
          paths.map((p) => h("option", { value: p, text: p })));
        addSel.addEventListener("change", () => { if (addSel.value) O.tree.moveItemsTo([...S.selection], addSel.value, true); });
        bar.append(addSel);
        if (S.view !== ALL && S.view !== NONE && S.view !== FAV) {
          bar.append(h("button", { type: "button", text: t("removeFrom"), onclick: () => {
            O.session.snapshot(t("removeFrom"));
            O.model.removeFromContainer(S.vault, [...S.selection], O.model.containerIdForPath(S.vault, S.view));
            O.session.markDirty();
            O.main.renderAll();
          } }));
        }
      }
      bar.append(h("button.danger", { type: "button", text: t("deleteItems"), onclick: deleteSelected }));
    }
    const typeSel = h("select.new-item", { "aria-label": t("newItem") }, h("option", { value: "", text: "+ " + t("newItem") }),
      [1, 2, 3, 4, 5, 6, 7, 8].map((ty) => h("option", { value: ty, text: t("type" + ty) })));
    typeSel.addEventListener("change", () => { if (typeSel.value) createItem(Number(typeSel.value)); });
    bar.append(h("span.spacer"), typeSel);
  }

  // ---------------------------------------------------------------- item actions

  function createItem(type) {
    const { state: S, ALL, NONE, FAV } = O.session;
    O.session.snapshot(t("newItem"));
    const inFolder = S.view !== ALL && S.view !== NONE && S.view !== FAV;
    const item = O.model.newItem(S.vault, type, inFolder ? O.model.containerIdForPath(S.vault, S.view) : null);
    item.name = t("type" + type);
    if (S.view === FAV) item.favorite = true;
    S.search = "";
    document.querySelector("#search").value = "";
    S.typeFilter = 0;
    document.querySelector("#type-filter").value = "0";
    S.selection = new Set([item.id]);
    O.session.markDirty();
    O.tree.render();
    O.editor.open(item.id);
    const name = document.querySelector("#editor input[name=name]");
    if (name) { name.focus(); name.select(); }
  }

  async function deleteSelected() {
    const S = O.session.state;
    const ids = [...S.selection];
    if (!ids.length) return;
    if (!(await O.dialogs.confirm(t("deleteItems"), t("confirmDeleteItems", { n: ids.length }), t("delete"), true))) return;
    O.session.snapshot(t("deleteItems"));
    O.model.deleteItems(S.vault, ids);
    S.selection.clear();
    if (ids.includes(S.activeId)) S.activeId = null;
    O.session.markDirty();
    O.main.renderAll();
  }

  (root.Ovo = root.Ovo || {}).list = Object.freeze({
    itemPaths, subtitle, visibleItems, render, markSelection, refreshRow, selectAllVisible, deleteSelected,
  });
})(globalThis);
