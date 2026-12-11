/*
 * Module: ui/dom.js  (global: Ovo.dom)
 *
 * Purpose
 *   Tiny DOM helpers used by every other UI module.
 *
 * Security notes
 *   - `h()` is the only way the UI creates elements. It sets text with textContent and
 *     values with .value, never innerHTML, so vault content can never become markup or script.
 *   - Event handlers are attached with addEventListener (inline handlers are blocked by the CSP).
 */
(function (root) {
  "use strict";

  const $ = (sel, scope = document) => scope.querySelector(sel);
  const $$ = (sel, scope = document) => Array.from(scope.querySelectorAll(sel));

  /**
   * Creates an element.
   *   h("div.cls#id", { text, value, checked, onclick, "aria-label": ... }, ...children)
   * Attributes with null/false are skipped; `true` sets an empty attribute.
   */
  function h(spec, attrs, ...children) {
    const m = /^([a-z0-9]+)((?:[.#][\w-]+)*)$/i.exec(spec);
    if (!m) throw new Error("Bad element spec: " + spec);
    const el = document.createElement(m[1]);
    for (const part of m[2].match(/[.#][\w-]+/g) || []) {
      if (part[0] === ".") el.classList.add(part.slice(1));
      else el.id = part.slice(1);
    }
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (k === "text") el.textContent = v;
      else if (k === "value") el.value = v;
      else if (k === "checked") el.checked = !!v;
      else if (v === true) el.setAttribute(k, "");
      else el.setAttribute(k, String(v));
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  let toastTimer = null;
  /** Short status message at the bottom of the window. Never pass secrets here. */
  function toast(msg, isError) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.toggle("error", !!isError);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, isError ? 9000 : 3500);
  }

  /** Yields to the browser so a status message can paint before a slow step (key derivation). */
  const nextFrame = () => new Promise((r) => setTimeout(r, 30));

  (root.Ovo = root.Ovo || {}).dom = Object.freeze({ $, $$, h, clear, toast, nextFrame });
})(globalThis);
