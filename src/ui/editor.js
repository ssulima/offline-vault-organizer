/*
 * Module: ui/editor.js  (global: Ovo.editor)
 *
 * Purpose
 *   The right column: editing every field of the selected item. Supports all item types
 *   (login, secure note, card, identity, SSH key, bank account, driver's license, passport),
 *   website URIs with match rules, custom fields (text, hidden, checkbox, linked), notes,
 *   favorite, master password re-prompt, folder / collections, password history.
 *
 * Data preservation
 *   Inputs write straight into the item object. Cleared fields become null (as the official
 *   exports write them). Unknown string fields of newer exports are shown as extra text
 *   fields; anything else unknown (passkeys, nested objects) is kept untouched.
 *
 * Security notes
 *   - Secret fields are masked until "Show" is pressed; all inputs disable autocomplete and
 *     spellcheck.
 *   - "Copy" goes through Ovo.session.copy, which clears the clipboard after 30 seconds.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const t = (...a) => O.i18n.t(...a);
  const emptyToNull = (v) => (v === "" ? null : v);

  function activeItem() {
    const S = O.session.state;
    return S.vault && S.vault.items.find((i) => i.id === S.activeId);
  }

  function open(id) {
    const S = O.session.state;
    if (S.activeId !== id) O.session.finishEdit();
    S.activeId = id;
    O.list.render();
    render();
  }

  /** Wraps every change: one undo step per item, then mark the vault as modified. */
  function change(item, fn, refreshRow) {
    O.session.beginEdit(item);
    fn();
    O.session.markDirty();
    if (refreshRow) O.list.refreshRow(item);
  }

  // ---------------------------------------------------------------- field widgets

  let uid = 0;

  function copyButton(getValue) {
    const b = O.dom.h("button.small", { type: "button", text: t("copy") });
    b.addEventListener("click", async () => {
      try {
        await O.session.copy(getValue());
        b.textContent = t("copied");
        setTimeout(() => { b.textContent = t("copy"); }, 1200);
      } catch (e) { O.dom.toast(e.message, true); }
    });
    return b;
  }

  /** Text field bound to obj[key]. kind: null | "secret" | "multiline" | "secret-multiline". */
  function textField(item, obj, key, label, kind, refreshRow, help) {
    const { h } = O.dom;
    const id = "ed-" + key + "-" + (++uid);
    const multiline = !!kind && kind.includes("multiline");
    const secret = !!kind && kind.startsWith("secret");
    const val = obj[key] == null ? "" : String(obj[key]);
    const input = multiline
      ? h("textarea", { id, name: key, rows: key === "notes" ? 6 : 4, spellcheck: "false", value: val })
      : h("input", { id, name: key, type: secret ? "password" : "text", autocomplete: "off", spellcheck: "false",
        autocapitalize: "off", value: val });
    if (secret && multiline) input.classList.add("masked");
    input.addEventListener("input", () => change(item, () => {
      obj[key] = key === "name" ? input.value : emptyToNull(input.value);
    }, refreshRow));
    const tools = h("span.field-tools");
    if (secret) {
      const toggle = h("button.small", { type: "button", text: t("show") });
      toggle.addEventListener("click", () => {
        let hidden;
        if (multiline) hidden = input.classList.toggle("masked");
        else { input.type = input.type === "password" ? "text" : "password"; hidden = input.type === "password"; }
        toggle.textContent = hidden ? t("show") : t("hide");
      });
      tools.append(toggle);
    }
    if (secret || key === "username") tools.append(copyButton(() => input.value));
    return h("label.field", { for: id }, h("span", {}, label, help ? O.help.badge(help, label) : null), h("span.field-row", {}, input, tools));
  }

  /** Fieldset with a title; `help` (glossary id) adds a "?" explanation next to the title. */
  function section(title, ...children) { return sectionHelp(title, null, ...children); }
  function sectionHelp(title, help, ...children) {
    return O.dom.h("fieldset", {}, O.dom.h("legend", {}, title, help ? O.help.badge(help, title) : null), ...children);
  }

  // ---------------------------------------------------------------- main form

  function render() {
    const { h, clear } = O.dom;
    const S = O.session.state;
    const ed = clear(document.querySelector("#editor"));
    if (!S.vault) return;
    const item = activeItem();
    if (!item) { ed.append(h("p.empty", { text: t("noSelection") })); return; }
    const prop = O.model.TYPE_PROP[item.type];

    ed.append(h("div.editor-head", {},
      h("span.type-icon.t" + item.type, { "aria-hidden": "true" }),
      h("span.type-name", { text: t("type" + item.type) }),
      h("span.spacer"),
      h("button", { type: "button", text: t("duplicate"), onclick: () => {
        O.session.snapshot(t("duplicate"));
        const copy = O.model.duplicateItem(S.vault, item.id);
        S.selection = new Set([copy.id]);
        O.session.markDirty();
        O.tree.render();
        open(copy.id);
      } }),
      h("button.danger", { type: "button", text: t("deleteItem"), onclick: () => {
        S.selection = new Set([item.id]);
        O.list.deleteSelected();
      } })));

    ed.append(textField(item, item, "name", t("f_name"), null, true));
    ed.append(S.kind === "folders" ? folderSelect(item) : collectionChecks(item));

    const fav = h("input", { type: "checkbox", checked: !!item.favorite });
    fav.addEventListener("change", () => { change(item, () => { item.favorite = fav.checked; }, true); O.tree.render(); });
    const rep = h("input", { type: "checkbox", checked: item.reprompt === 1 });
    rep.addEventListener("change", () => change(item, () => { item.reprompt = rep.checked ? 1 : 0; }));
    ed.append(h("div.checks", {},
      h("label.check", {}, fav, h("span", { text: t("f_favorite") })),
      h("label.check", {}, rep, h("span", {}, t("f_reprompt"), O.help.badge("reprompt", t("f_reprompt"))))));

    if (prop && item.type !== 2) ed.append(typeSection(item, prop));
    if (item.type === 1 && item.login) ed.append(uriSection(item));
    if (item.login && Array.isArray(item.login.fido2Credentials) && item.login.fido2Credentials.length) {
      ed.append(sectionHelp(t("f_passkeys"), "passkey",
        h("p.muted", { text: t("passkeysNote", { n: item.login.fido2Credentials.length }) }),
        h("ul.plain", {}, item.login.fido2Credentials.map((c) =>
          h("li", { text: [c.rpId, c.userName || c.userDisplayName, c.creationDate].filter(Boolean).join(" · ") })))));
    }
    ed.append(section(t("f_notes"), textField(item, item, "notes", t("f_notes"), "multiline", false)));
    ed.append(customFieldSection(item));
    if (Array.isArray(item.passwordHistory) && item.passwordHistory.length) ed.append(historySection(item));

    const meta = [[t("f_id"), item.id], [t("f_created"), item.creationDate], [t("f_revised"), item.revisionDate],
      [t("f_archived"), item.archivedDate]];
    ed.append(section(t("f_meta"), h("dl.meta", {}, meta.filter(([, v]) => v).map(([k, v]) => [h("dt", { text: k }), h("dd", { text: v })]))));
  }

  function folderSelect(item) {
    const { h } = O.dom;
    const S = O.session.state;
    const sel = h("select", { id: "ed-folder" }, h("option", { value: "", text: t("noFolder") }),
      [...S.vault.folders].sort((a, b) => String(a.name).localeCompare(String(b.name)))
        .map((f) => h("option", { value: f.id, text: O.model.normalizePath(f.name) })));
    sel.value = item.folderId || "";
    sel.addEventListener("change", () => {
      O.session.snapshot(t("moveTo"));
      item.folderId = sel.value || null;
      O.session.markDirty();
      O.tree.render();
      O.list.render();
    });
    return h("label.field", { for: "ed-folder" }, h("span", { text: t("f_folder") }), sel);
  }

  function collectionChecks(item) {
    const { h } = O.dom;
    const S = O.session.state;
    const box = h("div.collection-list");
    for (const c of [...S.vault.collections].sort((a, b) => String(a.name).localeCompare(String(b.name)))) {
      const cb = h("input", { type: "checkbox", checked: (item.collectionIds || []).includes(c.id) });
      cb.addEventListener("change", () => {
        O.session.snapshot(t("f_collections"));
        const cur = new Set(item.collectionIds || []);
        if (cb.checked) cur.add(c.id); else cur.delete(c.id);
        item.collectionIds = S.vault.collections.map((x) => x.id).filter((x) => cur.has(x));
        O.session.markDirty();
        O.tree.render();
        O.list.render();
      });
      box.append(h("label.check", {}, cb, h("span", { text: O.model.normalizePath(c.name) })));
    }
    return h("div.field", {}, h("span", {}, t("f_collections"), O.help.badge("collection", t("f_collections"))), box);
  }

  function typeSection(item, prop) {
    if (!item[prop] || typeof item[prop] !== "object") item[prop] = {};
    const obj = item[prop];
    const known = O.model.TYPE_FIELDS[item.type] || [];
    const fs = section(t("type" + item.type));
    for (const [key, kind] of known) fs.append(textField(item, obj, key, t(key), kind, true, key === "totp" ? "totp" : null));
    // Unknown text fields from newer export versions: editable, never dropped.
    const skip = new Set(known.map(([k]) => k).concat(["uris", "fido2Credentials", "passwordRevisionDate", "autofillOnPageLoad"]));
    for (const key of Object.keys(obj)) {
      if (!skip.has(key) && (typeof obj[key] === "string" || obj[key] === null)) fs.append(textField(item, obj, key, key, null, false));
    }
    return fs;
  }

  function uriSection(item) {
    const { h, clear } = O.dom;
    const login = item.login;
    const list = h("div.rows");
    const draw = () => {
      clear(list);
      (login.uris || []).forEach((u, idx) => {
        const input = h("input", { type: "text", value: u.uri || "", spellcheck: "false", autocomplete: "off",
          "aria-label": "URI " + (idx + 1), placeholder: "https://" });
        input.addEventListener("input", () => change(item, () => { u.uri = emptyToNull(input.value); }, true));
        const match = h("select", { "aria-label": t("matchDefault") }, h("option", { value: "", text: t("matchDefault") }),
          [0, 1, 2, 3, 4, 5].map((m) => h("option", { value: m, text: t("match" + m) })));
        match.value = u.match == null ? "" : String(u.match);
        match.addEventListener("change", () => change(item, () => { u.match = match.value === "" ? null : Number(match.value); }));
        list.append(h("div.row", {}, input, match,
          h("button.small", { type: "button", text: "×", title: t("remove"), "aria-label": t("remove"),
            onclick: () => { change(item, () => login.uris.splice(idx, 1), true); draw(); } })));
      });
    };
    draw();
    return sectionHelp(t("f_uris"), "uri", list, h("button", { type: "button", text: "+ " + t("addUri"), onclick: () => {
      change(item, () => {
        if (!Array.isArray(login.uris)) login.uris = [];
        login.uris.push({ match: null, uri: null });
      });
      draw();
      const inputs = list.querySelectorAll("input");
      if (inputs.length) inputs[inputs.length - 1].focus();
    } }));
  }

  function customFieldSection(item) {
    const { h, clear } = O.dom;
    const list = h("div.rows");
    const draw = () => {
      clear(list);
      (item.fields || []).forEach((f, idx) => {
        const name = h("input", { type: "text", value: f.name || "", placeholder: t("fieldName"), "aria-label": t("fieldName"),
          spellcheck: "false", autocomplete: "off" });
        name.addEventListener("input", () => change(item, () => { f.name = emptyToNull(name.value); }));
        const type = h("select", { "aria-label": t("fieldName") + " type" }, [0, 1, 2, 3].map((n) => h("option", { value: n, text: t("fieldType" + n) })));
        type.value = String(f.type ?? 0);
        type.addEventListener("change", () => {
          change(item, () => {
            f.type = Number(type.value);
            if (f.type === 2 && f.value !== "true") f.value = "false";
            if (f.type === 3) { f.value = null; if (f.linkedId == null) f.linkedId = 100; } else f.linkedId = null;
          });
          draw();
        });
        let value;
        let reveal = null;
        if (f.type === 2) {
          value = h("input", { type: "checkbox", checked: f.value === "true", "aria-label": t("fieldValue") });
          value.addEventListener("change", () => change(item, () => { f.value = value.checked ? "true" : "false"; }));
        } else if (f.type === 3) {
          value = h("input", { type: "number", value: f.linkedId ?? "", "aria-label": t("linkedId"), title: t("linkedId") });
          value.addEventListener("input", () => change(item, () => { f.linkedId = value.value === "" ? null : Number(value.value); }));
        } else {
          value = h("input", { type: f.type === 1 ? "password" : "text", value: f.value || "", placeholder: t("fieldValue"),
            "aria-label": t("fieldValue"), autocomplete: "off", spellcheck: "false" });
          value.addEventListener("input", () => change(item, () => { f.value = emptyToNull(value.value); }));
          if (f.type === 1) {
            reveal = h("button.small", { type: "button", text: t("show") });
            reveal.addEventListener("click", () => {
              value.type = value.type === "password" ? "text" : "password";
              reveal.textContent = value.type === "password" ? t("show") : t("hide");
            });
          }
        }
        const move = (d) => {
          const j = idx + d;
          if (j < 0 || j >= item.fields.length) return;
          change(item, () => { [item.fields[idx], item.fields[j]] = [item.fields[j], item.fields[idx]]; });
          draw();
        };
        list.append(h("div.row", {}, name, type, value, reveal,
          h("button.small", { type: "button", text: "↑", title: t("moveUp"), "aria-label": t("moveUp"), onclick: () => move(-1) }),
          h("button.small", { type: "button", text: "↓", title: t("moveDown"), "aria-label": t("moveDown"), onclick: () => move(1) }),
          h("button.small", { type: "button", text: "×", title: t("remove"), "aria-label": t("remove"),
            onclick: () => { change(item, () => item.fields.splice(idx, 1)); draw(); } })));
      });
    };
    draw();
    return section(t("f_fields"), list, h("button", { type: "button", text: "+ " + t("addField"), onclick: () => {
      change(item, () => {
        if (!Array.isArray(item.fields)) item.fields = [];
        item.fields.push({ name: null, value: null, type: 0, linkedId: null });
      });
      draw();
      const last = list.querySelector(".row:last-child input");
      if (last) last.focus();
    } }));
  }

  function historySection(item) {
    const { h } = O.dom;
    const MASK = "••••••••";
    const ul = h("ul.plain.history");
    for (const p of item.passwordHistory) {
      const span = h("span.secret-text", { text: MASK });
      const btn = h("button.small", { type: "button", text: t("show") });
      btn.addEventListener("click", () => {
        const hidden = span.textContent === MASK;
        span.textContent = hidden ? String(p.password ?? "") : MASK;
        btn.textContent = hidden ? t("hide") : t("show");
      });
      ul.append(h("li", {}, span, " ", h("span.muted", { text: p.lastUsedDate || "" }), " ", btn));
    }
    return section(t("f_history"), ul, h("button.danger", { type: "button", text: t("clearHistory"), onclick: () => {
      O.session.snapshot(t("clearHistory"));
      item.passwordHistory = null;
      O.session.markDirty();
      render();
    } }));
  }

  (root.Ovo = root.Ovo || {}).editor = Object.freeze({ open, render });
})(globalThis);
