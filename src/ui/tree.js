/*
 * Module: ui/tree.js  (global: Ovo.tree)
 *
 * Purpose
 *   The left sidebar: "All items", "Favorites", "No folder" and the folder (or collection)
 *   tree. Folders are drop targets for items and for other folders; folders can be created,
 *   renamed, nested and deleted here.
 *
 * Drag & drop
 *   Payloads use private MIME types (application/x-ovo-*). The text/plain flavour only says
 *   how many items are dragged, so dropping into another application never leaks data.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);

  const DT_ITEMS = "application/x-ovo-items";
  const DT_FOLDER = "application/x-ovo-folder";
  let dragFolderPath = null; // dataTransfer contents are not readable during dragover

  function setDraggingFolder(path) { dragFolderPath = path; }

  function canDropFolder(src, target) {
    if (src == null) return false;
    if (target === src || target.startsWith(src + "/")) return false;
    const parent = src.includes("/") ? src.slice(0, src.lastIndexOf("/")) : "";
    return parent !== target;
  }

  /** Makes `el` accept dropped items and folders. targetPath "" = no folder / top level. */
  function makeDropTarget(el, targetPath) {
    el.addEventListener("dragover", (e) => {
      const types = Array.from(e.dataTransfer.types);
      if (types.includes(DT_ITEMS) || (types.includes(DT_FOLDER) && canDropFolder(dragFolderPath, targetPath))) {
        e.preventDefault();
        e.dataTransfer.dropEffect = O.session.state.kind === "collections" && e.altKey ? "copy" : "move";
        el.classList.add("drop");
      }
    });
    el.addEventListener("dragleave", () => el.classList.remove("drop"));
    el.addEventListener("drop", (e) => {
      el.classList.remove("drop");
      const items = e.dataTransfer.getData(DT_ITEMS);
      const folder = e.dataTransfer.getData(DT_FOLDER);
      if (!items && !folder) return;
      e.preventDefault();
      e.stopPropagation();
      if (items) moveItemsTo(JSON.parse(items), targetPath, e.altKey);
      else dropFolder(folder, targetPath);
    });
  }

  /** Moves (or, for collections with add=true, adds) items to the folder at targetPath. */
  function moveItemsTo(ids, targetPath, add) {
    const S = O.session.state;
    O.session.snapshot(t("moveTo"));
    const id = targetPath ? O.model.containerIdForPath(S.vault, targetPath) : null;
    const n = O.model.moveItems(S.vault, ids, id, add && S.kind === "collections" ? "add" : "move");
    if (!n) S.undo.pop();
    else { O.session.markDirty(); O.dom.toast(t("moved", { n })); }
    O.main.renderAll();
  }

  function dropFolder(path, targetPath) {
    const S = O.session.state;
    if (!canDropFolder(path, targetPath)) return;
    O.session.snapshot(t("rename"));
    try {
      O.model.movePath(S.vault, path, targetPath);
    } catch (e) {
      S.undo.pop();
      O.dom.toast(e.message, true);
      return;
    }
    if (S.view === path || S.view.startsWith(path + "/")) {
      const leaf = path.split("/").pop();
      S.view = (targetPath ? targetPath + "/" : "") + leaf + S.view.slice(path.length);
    }
    O.session.markDirty();
    O.main.renderAll();
  }

  // ---------------------------------------------------------------- rendering

  function countIn(path) {
    let n = 0;
    for (const i of O.session.state.vault.items) {
      if (O.list.itemPaths(i).some((p) => p === path || p.startsWith(path + "/"))) n++;
    }
    return n;
  }

  function render() {
    const { h, clear } = O.dom;
    const S = O.session.state;
    const { ALL, NONE, FAV } = O.session;
    const tree = clear(document.querySelector("#tree"));
    if (!S.vault) return;
    const isCol = S.kind === "collections";
    const items = S.vault.items;

    const special = (view, label, count, dropPath) => {
      const row = h("div.node.special" + (S.view === view ? ".active" : ""), {
        tabindex: "0", role: "treeitem", "aria-selected": S.view === view ? "true" : "false",
        onclick: () => setView(view), onkeydown: (e) => { if (e.key === "Enter") setView(view); },
      }, h("span.label", { text: label }), h("span.count", { text: count }));
      if (dropPath !== undefined) makeDropTarget(row, dropPath);
      return row;
    };
    tree.append(special(ALL, t("allItems"), items.length));
    tree.append(special(FAV, t("favorites"), items.filter((i) => i.favorite).length));
    tree.append(special(NONE, isCol ? t("unassigned") : t("noFolder"), items.filter((i) => !O.list.itemPaths(i).length).length, ""));

    const newLabel = isCol ? t("newCollection") : t("newFolder");
    const head = h("div.tree-head", {}, h("span", { text: isCol ? t("collections") : t("folders") }),
      h("button.small", { type: "button", text: "+ " + newLabel, onclick: () => newFolder("") }));
    makeDropTarget(head, "");
    tree.append(head);
    if (isCol) tree.append(h("p.hint", { text: t("collectionsHint") }));

    const walk = (node, parentUl, depth) => {
      for (const child of node.children) {
        const hasKids = child.children.length > 0;
        const collapsed = S.collapsed.has(child.path);
        const row = h("div.node" + (S.view === child.path ? ".active" : "") + (child.container ? "" : ".virtual"), {
          draggable: "true", tabindex: "0", role: "treeitem", title: child.path,
          "aria-selected": S.view === child.path ? "true" : "false",
          onclick: () => setView(child.path),
          onkeydown: (e) => { if (e.key === "Enter") setView(child.path); if (e.key === "F2") renameFolder(child.path); },
          ondragstart: (e) => {
            dragFolderPath = child.path;
            e.dataTransfer.setData(DT_FOLDER, child.path);
            e.dataTransfer.effectAllowed = "move";
          },
          ondragend: () => { dragFolderPath = null; },
        });
        row.style.paddingLeft = (0.3 + depth * 1.1) + "rem";
        row.append(
          h("button.twisty", { type: "button", text: hasKids ? (collapsed ? "▸" : "▾") : "", disabled: !hasKids,
            "aria-label": hasKids ? child.name : null, "aria-expanded": hasKids ? String(!collapsed) : null,
            onclick: (e) => { e.stopPropagation(); toggle(child.path); } }),
          h("span.label", { text: child.name }),
          h("span.count", { text: countIn(child.path) }),
          h("span.node-actions", {},
            h("button.small", { type: "button", text: "+", title: t("newSubfolder"), "aria-label": t("newSubfolder"),
              onclick: (e) => { e.stopPropagation(); newFolder(child.path); } }),
            h("button.small", { type: "button", text: "✎", title: t("rename"), "aria-label": t("rename"),
              onclick: (e) => { e.stopPropagation(); renameFolder(child.path); } }),
            h("button.small", { type: "button", text: "×", title: t("delete"), "aria-label": t("delete"),
              onclick: (e) => { e.stopPropagation(); deleteFolder(child.path); } })));
        makeDropTarget(row, child.path);
        const li = h("li", {}, row);
        parentUl.append(li);
        if (hasKids && !collapsed) {
          const sub = h("ul", { role: "group" });
          li.append(sub);
          walk(child, sub, depth + 1);
        }
      }
    };
    const ul = h("ul.folders", { role: "tree", "aria-label": isCol ? t("collections") : t("folders") });
    walk(O.model.buildTree(S.vault), ul, 0);
    tree.append(ul);
  }

  function toggle(path) {
    const c = O.session.state.collapsed;
    if (c.has(path)) c.delete(path); else c.add(path);
    render();
  }

  function setView(view) {
    O.session.state.view = view;
    render();
    O.list.render();
  }

  // ---------------------------------------------------------------- folder actions

  async function newFolder(parentPath) {
    const S = O.session.state;
    const res = await O.dialogs.dialog({
      title: S.kind === "collections" ? t("newCollection") : (parentPath ? t("newSubfolder") : t("newFolder")),
      text: t("promptFolderName"),
      fields: [{ name: "name", label: t("f_name"), value: parentPath ? parentPath + "/" : "" }],
    });
    if (!res || !O.model.normalizePath(res.name)) return;
    O.session.snapshot(t("newFolder"));
    const c = O.model.createContainer(S.vault, res.name);
    S.view = O.model.normalizePath(c.name);
    O.session.markDirty();
    O.main.renderAll();
  }

  async function renameFolder(path) {
    const S = O.session.state;
    const res = await O.dialogs.dialog({ title: t("rename"), text: t("promptFolderName"),
      fields: [{ name: "name", label: t("f_name"), value: path }] });
    const next = res && O.model.normalizePath(res.name);
    if (!next || next === path) return;
    O.session.snapshot(t("rename"));
    try {
      O.model.renamePath(S.vault, path, next);
    } catch (e) {
      S.undo.pop();
      O.dom.toast(e.message, true);
      return;
    }
    if (S.view === path) S.view = next;
    O.session.markDirty();
    O.main.renderAll();
  }

  async function deleteFolder(path) {
    const S = O.session.state;
    const subs = S.vault[S.kind].filter((c) => O.model.normalizePath(c.name).startsWith(path + "/")).length;
    const ok = await O.dialogs.confirm(t("delete"), t("confirmDeleteFolder", { name: path, n: subs,
      none: S.kind === "collections" ? t("unassigned") : t("noFolder") }), t("delete"), true);
    if (!ok) return;
    O.session.snapshot(t("delete") + " " + path);
    O.model.deletePath(S.vault, path);
    if (S.view === path || S.view.startsWith(path + "/")) S.view = O.session.ALL;
    O.session.markDirty();
    O.main.renderAll();
  }

  /** All folder paths, depth-first, for "Move to" menus. */
  function folderPaths() {
    const out = [];
    const walk = (n) => { for (const c of n.children) { out.push(c.path); walk(c); } };
    walk(O.model.buildTree(O.session.state.vault));
    return out;
  }

  (root.Ovo = root.Ovo || {}).tree = Object.freeze({
    DT_ITEMS, render, setView, moveItemsTo, folderPaths, setDraggingFolder,
  });
})(globalThis);
