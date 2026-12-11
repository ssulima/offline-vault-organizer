/*
 * Module: ui/lang/glossary/en.js  (adds to language "en" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("en", {
    gl_kdf: "Key derivation function. The recipe that turns your password into the real encryption key. It is slow on purpose, so an attacker who steals the file can only try a few guesses per second.",
    gl_kdf_name: "KDF",
    gl_argon2id: "A modern way to turn a password into an encryption key. It needs a lot of memory and time for every guess, which makes password cracking with powerful graphics cards very expensive. Stronger than PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "An older, widely supported way to turn a password into an encryption key by repeating a calculation many times. It is safe with a long password and many iterations, but easier to attack with special hardware than Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "How many times the calculation is repeated. More iterations make opening the file a little slower for you, and much slower for anyone guessing the password.",
    gl_iterations_name: "Iterations",
    gl_memory: "How much memory (in MiB) Argon2id uses for each attempt. More memory makes attacks with special hardware much harder, but needs a stronger device to open the file.",
    gl_memory_name: "Memory",
    gl_parallelism: "How many calculations run side by side. Together with memory and iterations it sets how heavy the key derivation is. 4 is a common value.",
    gl_parallelism_name: "Parallelism",
    gl_totp: "Time-based one-time password: the six-digit code from an authenticator app. This field holds the secret that generates the codes. Anyone who knows it can create your codes, so treat it like a password.",
    gl_totp_name: "TOTP",
    gl_passkey: "A passwordless sign-in: the website stores a public key and your device keeps the private one. This tool keeps passkeys exactly as they are and cannot edit them.",
    gl_passkey_name: "Passkey",
    gl_csp: "Content Security Policy. A rule written into this page that tells the browser what the page may do. Here it forbids every network connection and any code other than the code in this file.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "An export encrypted with the secret key of your account instead of a password you choose. Only the official app signed in to that account can open it, so this tool cannot.",
    gl_accountRestricted_name: "Account restricted export",
    gl_reprompt: "Asks for your master password again before the item is shown or filled in. Useful for very sensitive entries.",
    gl_reprompt_name: "Master password re-prompt",
    gl_uri: "The address of the website or app that the item belongs to. It is used to suggest the item on that site. The match type decides how exactly the address must fit.",
    gl_uri_name: "Website address (URI)",
    gl_collection: "A shared folder of an organization. Several people can reach the same items, and one item can be in several collections.",
    gl_collection_name: "Collection",
    helpAria: "Explanation: {term}",
    glossaryTitle: "Glossary: technical terms in plain words",
    startNote4: "Security note: a CSP (content security policy) built into this file forbids all network connections, so the page cannot send your data anywhere.",
  });
})(globalThis);
