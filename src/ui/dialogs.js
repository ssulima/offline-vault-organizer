/*
 * Module: ui/dialogs.js  (global: Ovo.dialogs)
 *
 * Purpose
 *   Modal dialogs built on the native <dialog> element (no window.prompt / confirm,
 *   which cannot show password fields and look different in every browser).
 *
 * Security notes
 *   - Password inputs use autocomplete="off" / "new-password" and spellcheck=false, so the
 *     browser does not offer to store them and no spellchecker (some send text to a server)
 *     sees them.
 *   - When a dialog closes, every input is emptied and the dialog is removed from the DOM.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;

  /**
   * Shows a dialog and resolves with the field values, or null when cancelled.
   * @param {object} o
   *   title, text, body (an extra DOM node shown under the text), okLabel, danger, cancel(=true)
   *   fields: [{ name, label, help (glossary id, shows a "?" explanation), type: "text"|"password"|"number"|"select", value, options, onChange, autocomplete, min, max }]
   *   onSubmit(values, showMessage, signal): async validator/worker. Return false to keep the dialog
   *            open; throw to show the error message. `signal` is aborted when the user presses
   *            Cancel (or Esc) while onSubmit is still running; the dialog then stays open.
   */
  function dialog({ title, text, body, fields = [], okLabel, danger = false, cancel = true, onSubmit }) {
    const { h } = O.dom;
    const t = O.i18n.t;
    return new Promise((resolve) => {
      const dlg = h("dialog.dlg");
      const form = h("form", { method: "dialog" });
      const msg = h("p.dlg-msg", { role: "status", "aria-live": "polite" });
      const inputs = {};
      form.append(h("h2", { text: title }));
      if (text) form.append(O.help.annotate(h("p.dlg-text", { text })));
      if (body) form.append(body);
      for (const f of fields) {
        const id = "dlg-" + f.name;
        let input;
        if (f.type === "select") {
          input = h("select", { id }, f.options.map(([v, label]) => h("option", { value: v, text: label })));
          input.value = f.value;
        } else {
          input = h("input", { id, type: f.type || "text", value: f.value ?? "", autocomplete: f.autocomplete || "off",
            min: f.min, max: f.max, spellcheck: "false", autocapitalize: "off" });
        }
        if (f.onChange) input.addEventListener("change", () => f.onChange(inputs));
        inputs[f.name] = input;
        form.append(h("label.field", { for: id }, h("span", {}, f.label, f.help ? O.help.badge(f.help, f.label) : null), input));
      }
      form.append(msg);
      const ok = h("button" + (danger ? ".danger" : ".primary"), { type: "submit", text: okLabel || t("ok") });
      const buttons = h("div.dlg-buttons");
      let abort = null; // AbortController of the running onSubmit, if any
      const onCancel = () => { if (abort) abort.abort(); else dlg.close("cancel"); };
      if (cancel) buttons.append(h("button", { type: "button", text: t("cancel"), onclick: onCancel }));
      buttons.append(ok);
      form.append(buttons);
      dlg.append(form);
      document.body.append(dlg);

      let busy = false;
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (busy) return;
        const values = Object.fromEntries(Object.entries(inputs).map(([k, el]) => [k, el.value]));
        if (onSubmit) {
          busy = true;
          abort = new AbortController();
          ok.disabled = true;
          msg.textContent = "";
          msg.classList.remove("error");
          try {
            const res = await onSubmit(values, (m, isError) => { msg.textContent = m; msg.classList.toggle("error", !!isError); }, abort.signal);
            if (res === false) return;
          } catch (ex) {
            if (abort.signal.aborted) msg.textContent = t("kdfCancelled");
            else { msg.textContent = ex.message || String(ex); msg.classList.add("error"); }
            return;
          } finally {
            busy = false;
            abort = null;
            ok.disabled = false;
          }
        }
        dlg.close("ok");
        resolve(values);
      });
      dlg.addEventListener("cancel", (e) => { if (busy) { e.preventDefault(); onCancel(); } });
      dlg.addEventListener("close", () => {
        if (abort) abort.abort(); // closed from outside (auto-lock) while a computation runs
        for (const el of Object.values(inputs)) el.value = "";
        dlg.remove();
        if (dlg.returnValue !== "ok") resolve(null);
      });
      for (const f of fields) if (f.onChange) { f.onChange(inputs); break; }
      dlg.showModal();
      const first = Object.values(inputs).find((el) => !el.closest("label").hidden);
      (first || ok).focus();
    });
  }

  /** Yes/no question. Resolves true when confirmed. */
  function confirm(title, text, okLabel, danger) {
    return dialog({ title, text, okLabel, danger }).then((r) => r !== null);
  }

  /** Closes every open dialog (used when the vault is locked). */
  function closeAll() {
    for (const d of document.querySelectorAll("dialog")) d.close("cancel");
  }

  (root.Ovo = root.Ovo || {}).dialogs = Object.freeze({ dialog, confirm, closeAll });
})(globalThis);
