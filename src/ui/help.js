/*
 * Module: ui/help.js  (global: Ovo.help)
 *
 * Purpose
 *   Plain-language explanations ("tooltips") for technical terms such as Argon2id, PBKDF2, KDF,
 *   TOTP, passkey or CSP. The definitions are translated texts (keys gl_<id> in ui/lang/glossary/).
 *
 * What it offers
 *   term(id, text)   a word with a dotted underline that explains itself
 *   badge(id, name)  a small round "?" next to a label
 *   annotate(el)     turns every occurrence of the names Argon2id, PBKDF2, KDF, TOTP, CSP inside
 *                    el's text into term(); other nodes are left alone
 *   glossary()       a <dl> with all definitions (shown in the About dialog, works without hover)
 *   install()        document-level listeners (called once by main.js)
 *
 * Accessibility
 *   - Terms are real <button>s: reachable with Tab, opened by hover, focus, Enter/Space or a tap
 *     (a tap is needed on touch screens, where there is no hover); Esc or a click elsewhere closes.
 *   - The explanation is in aria-description; the visible bubble is drawn by CSS from data-tip.
 *   - The bubble is position: fixed, placed by JS next to the button, so scrolling panes and
 *     dialogs cannot clip it.
 *
 * Security notes
 *   - All text is set with textContent / attributes (never innerHTML). The texts are our own
 *     translations, never vault data.
 */
(function (root) {
  "use strict";

  const O = root.Ovo;
  const IDS = ["kdf", "argon2id", "pbkdf2", "iterations", "memory", "parallelism", "totp", "passkey",
    "csp", "accountRestricted", "reprompt", "uri", "collection"];
  const NAMES = { Argon2id: "argon2id", PBKDF2: "pbkdf2", KDF: "kdf", TOTP: "totp", CSP: "csp" };
  const NAME_RE = /\b(Argon2id|PBKDF2|TOTP|KDF|CSP)\b/g;

  const def = (id) => O.i18n.t("gl_" + id);

  function make(id, cls, text) {
    const b = O.dom.h("button" + cls, {
      type: "button",
      text,
      "data-tip": def(id),
      "aria-label": O.i18n.t("helpAria", { term: text }),
      "aria-description": def(id),
    });
    return b;
  }

  function term(id, text) { return make(id, ".term", text); }

  /** Round "?" button; `name` is what the screen reader announces (usually the field label). */
  function badge(id, name) {
    const b = O.dom.h("button.term.badge", {
      type: "button", text: "?", "data-tip": def(id),
      "aria-label": O.i18n.t("helpAria", { term: name }), "aria-description": def(id),
    });
    return b;
  }

  function annotate(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (!n.parentElement.closest(".term")) nodes.push(n);
    for (const n of nodes) {
      const s = n.nodeValue;
      NAME_RE.lastIndex = 0;
      if (!NAME_RE.test(s)) continue;
      NAME_RE.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let last = 0;
      for (let m = NAME_RE.exec(s); m; m = NAME_RE.exec(s)) {
        frag.append(s.slice(last, m.index), make(NAMES[m[1]], ".term", m[1]));
        last = m.index + m[0].length;
      }
      frag.append(s.slice(last));
      n.replaceWith(frag);
    }
    return el;
  }

  function glossary() {
    const { h } = O.dom;
    return h("dl.glossary", {}, IDS.flatMap((id) => [h("dt", { text: O.i18n.t("gl_" + id + "_name") }), h("dd", { text: def(id) })]));
  }

  // ---------------------------------------------------------------- bubble placement and closing

  function closeAll(except) {
    for (const b of document.querySelectorAll(".term.open")) if (b !== except) b.classList.remove("open");
  }

  /** Puts the bubble next to the button, inside the window, above it when there is no room below. */
  function place(b) {
    const r = b.getBoundingClientRect();
    const w = Math.min(288, window.innerWidth - 16);
    const x = Math.max(8, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 8));
    const up = r.bottom > window.innerHeight * 0.6;
    b.classList.toggle("up", up);
    b.style.setProperty("--tip-w", w + "px");
    b.style.setProperty("--tip-x", x + "px");
    b.style.setProperty("--tip-y", (up ? window.innerHeight - r.top + 6 : r.bottom + 6) + "px");
  }

  function install() {
    const target = (e) => (e.target instanceof Element ? e.target.closest(".term") : null);
    document.addEventListener("mouseover", (e) => { const b = target(e); if (b) place(b); });
    document.addEventListener("focusin", (e) => { const b = target(e); if (b) place(b); });
    document.addEventListener("click", (e) => {
      const b = target(e);
      closeAll(b);
      if (b) { e.preventDefault(); place(b); b.classList.toggle("open"); }
    }, true);
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const b = target(e) || document.querySelector(".term.open") || document.querySelector(".term:hover");
      if (!b) return;
      e.preventDefault(); // keep an open dialog open; Esc only closes the bubble
      e.stopPropagation();
      b.classList.remove("open");
      b.classList.add("dismissed");
    }, true);
    document.addEventListener("mouseout", (e) => { const b = target(e); if (b) b.classList.remove("dismissed"); });
    document.addEventListener("focusout", (e) => { const b = target(e); if (b) { b.classList.remove("dismissed"); b.classList.remove("open"); } });
    window.addEventListener("scroll", () => closeAll(), true);
  }

  (root.Ovo = root.Ovo || {}).help = Object.freeze({ IDS, term, badge, annotate, glossary, install, closeAll });
})(globalThis);
