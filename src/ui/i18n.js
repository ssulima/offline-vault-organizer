/*
 * Module: ui/i18n.js  (global: Ovo.i18n)
 *
 * Purpose
 *   The translation mechanism. The texts live in src/ui/lang/<code>.js (interface) and
 *   src/ui/lang/glossary/<code>.js (plain-language explanations of technical terms), each calling
 *   Ovo.i18n.register(code, strings). Several calls for one language are merged.
 *
 * How it works
 *   - t(key, vars): text in the current language, falling back to English, then to the key.
 *     "{name}" placeholders are replaced from `vars`.
 *   - The language is chosen from the browser settings (navigator.languages) and can be changed
 *     in the header. Nothing is stored: the choice lasts until the tab is closed.
 *   - Every language must define every key of lang/en.js with the same placeholders;
 *     test/i18n.test.js enforces this.
 *
 * Adding a language
 *   1. Copy src/ui/lang/en.js to src/ui/lang/<code>.js and translate the values (keep the keys
 *      and the {placeholders}); set languageName to the language's own name.
 *   2. Add the code to ORDER below and the file to SCRIPTS in scripts/build.js.
 *   3. Run `npm test` and `npm run e2e`.
 */
(function (root) {
  "use strict";

  /** Order in the language menu: English first, then Polish, then the other languages. */
  const ORDER = ["en", "pl", "de", "fr", "es", "it", "pt", "nl", "uk", "zh", "ja"];

  const STRINGS = {};
  let lang = "en";

  function register(code, strings) {
    STRINGS[code] = Object.freeze(Object.assign({}, STRINGS[code], strings)); // merges: glossary files add to the main file
  }

  /** Picks the first browser language we have a translation for. */
  function detect() {
    const langs = (root.navigator && (root.navigator.languages || [root.navigator.language])) || [];
    for (const l of langs) {
      const base = String(l || "").slice(0, 2).toLowerCase();
      if (STRINGS[base]) return base;
    }
    return "en";
  }

  function t(key, vars) {
    let s = (STRINGS[lang] && STRINGS[lang][key]) || (STRINGS.en && STRINGS.en[key]) || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
    return s;
  }

  (root.Ovo = root.Ovo || {}).i18n = {
    t,
    register,
    detect,
    get languages() { return ORDER.filter((c) => STRINGS[c]); },
    nameOf: (code) => (STRINGS[code] && STRINGS[code].languageName) || code,
    strings: (code) => STRINGS[code],
    get lang() { return lang; },
    set lang(v) { if (STRINGS[v]) lang = v; },
  };
  if (typeof module !== "undefined" && module.exports) module.exports = root.Ovo.i18n;
})(globalThis);
