/*
 * Module: validate.js  (global: Ovo.validate)
 *
 * Purpose
 *   Decides whether a parsed JSON document is safe and sensible to open as a vault, *before*
 *   any other code touches it. Pure functions, no DOM, never throws.
 *
 * What it enforces
 *   1. Size limits for the file (checked before the file is even read), number of items,
 *      folders and collections, entries per item, and nesting depth.
 *   2. Types of everything the tool reads or edits: item ids, types, names, folder ids,
 *      collection ids, custom fields, URIs, password history, and the string fields of every
 *      item type. Unknown properties are allowed and kept untouched.
 *   3. Unique item ids (moving and deleting work by id).
 *
 * It deliberately does not reject things the official apps may produce (missing optional
 * fields, null instead of a string, extra properties), so valid exports keep opening.
 *
 * Note on JSON.parse: a parser cannot be limited while it runs, so the file size limit is the
 * defence against huge input, and the depth check runs right after parsing, iteratively (no
 * recursion), before any recursive code sees the data.
 */
(function (root) {
  "use strict";

  const LIMITS = Object.freeze({
    fileBytes: 50 * 1024 * 1024, // 50 MiB: a vault of tens of thousands of items is a few MiB
    items: 50000,
    containers: 10000, // folders or collections
    perItem: 1000, // URIs, custom fields, history entries, passkeys, collection ids
    depth: 12, // official exports nest about 5 levels
    nodes: 5000000, // total values in the document
    errors: 20, // stop collecting after this many problems
  });

  const TYPE_FIELDS = {
    1: ["username", "password", "totp"],
    3: ["cardholderName", "brand", "number", "expMonth", "expYear", "code"],
    4: ["title", "firstName", "middleName", "lastName", "address1", "address2", "address3", "city", "state",
      "postalCode", "country", "company", "email", "phone", "ssn", "username", "passportNumber", "licenseNumber"],
    5: ["privateKey", "publicKey", "keyFingerprint"],
    6: ["bankName", "nameOnAccount", "accountType", "accountNumber", "routingNumber", "branchNumber", "pin",
      "swiftCode", "iban", "bankContactPhone"],
    7: ["firstName", "middleName", "lastName", "dateOfBirth", "licenseNumber", "issuingCountry", "issuingState",
      "issueDate", "expirationDate", "issuingAuthority", "licenseClass"],
    8: ["surname", "givenName", "dateOfBirth", "sex", "birthPlace", "nationality", "issuingCountry", "passportNumber",
      "passportType", "nationalIdentificationNumber", "issuingAuthority", "issueDate", "expirationDate"],
  };
  const TYPE_PROP = { 1: "login", 2: "secureNote", 3: "card", 4: "identity", 5: "sshKey", 6: "bankAccount", 7: "driversLicense", 8: "passport" };

  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const isStrOrNull = (v) => v === undefined || v === null || typeof v === "string";
  const isIntOrNull = (v) => v === undefined || v === null || Number.isInteger(v);

  /** Message for a file that is too big, or null when the size is fine. */
  function checkFileSize(bytes) {
    return bytes > LIMITS.fileBytes ? { code: "tooLarge", limitMiB: LIMITS.fileBytes / 1048576 } : null;
  }

  /**
   * Measures nesting depth and number of values without recursion.
   * @returns {{ depth: number, nodes: number }}
   */
  function measure(doc) {
    let depth = 0;
    let nodes = 0;
    const stack = [[doc, 1]];
    while (stack.length) {
      const [v, d] = stack.pop();
      nodes++;
      if (d > depth) depth = d;
      if (depth > LIMITS.depth || nodes > LIMITS.nodes) return { depth, nodes };
      if (v !== null && typeof v === "object") {
        for (const k of Array.isArray(v) ? v.keys() : Object.keys(v)) stack.push([v[k], d + 1]);
      }
    }
    return { depth, nodes };
  }

  /**
   * Checks a plain (decrypted) export.
   * @returns {{ ok: boolean, errors: {path: string, message: string}[] }}
   */
  function validateExport(doc) {
    const errors = [];
    const err = (path, message) => { if (errors.length < LIMITS.errors) errors.push({ path, message }); };
    const done = () => ({ ok: errors.length === 0, errors });

    if (!isObj(doc)) { err("$", "the file is not a JSON object"); return done(); }
    const m = measure(doc);
    if (m.depth > LIMITS.depth) { err("$", `nesting deeper than ${LIMITS.depth} levels`); return done(); }
    if (m.nodes > LIMITS.nodes) { err("$", "too many values in the file"); return done(); }

    if (doc.encrypted === true) { err("encrypted", "the document is encrypted, not a plain export"); return done(); }
    if (!Array.isArray(doc.items)) { err("items", "missing list of items"); return done(); }
    if (doc.items.length > LIMITS.items) err("items", `more than ${LIMITS.items} items`);

    for (const kind of ["folders", "collections"]) {
      const list = doc[kind];
      if (list === undefined || list === null) continue;
      if (!Array.isArray(list)) { err(kind, "not a list"); continue; }
      if (list.length > LIMITS.containers) err(kind, `more than ${LIMITS.containers} entries`);
      const ids = new Set();
      list.slice(0, LIMITS.containers).forEach((c, i) => {
        const p = `${kind}[${i}]`;
        if (!isObj(c)) { err(p, "not an object"); return; }
        if (typeof c.id !== "string" || !c.id) err(p + ".id", "missing id");
        else if (ids.has(c.id)) err(p + ".id", "duplicate id");
        else ids.add(c.id);
        if (typeof c.name !== "string") err(p + ".name", "name is not text");
        if (!isStrOrNull(c.organizationId)) err(p + ".organizationId", "not text");
      });
    }

    const seen = new Set();
    for (let i = 0; i < Math.min(doc.items.length, LIMITS.items) && errors.length < LIMITS.errors; i++) {
      validateItem(doc.items[i], `items[${i}]`, seen, err);
    }
    return done();
  }

  function validateItem(item, p, seen, err) {
    if (!isObj(item)) { err(p, "not an object"); return; }
    if (typeof item.id !== "string" || !item.id || item.id.length > 200) err(p + ".id", "missing or invalid id");
    else if (seen.has(item.id)) err(p + ".id", "duplicate id");
    else seen.add(item.id);
    if (!Number.isInteger(item.type) || item.type < 1 || item.type > 8) err(p + ".type", "unknown item type");
    if (!isStrOrNull(item.name)) err(p + ".name", "name is not text");
    if (!isStrOrNull(item.notes)) err(p + ".notes", "notes are not text");
    if (!isStrOrNull(item.folderId)) err(p + ".folderId", "not text");
    if (!isStrOrNull(item.organizationId)) err(p + ".organizationId", "not text");
    if (item.favorite !== undefined && item.favorite !== null && typeof item.favorite !== "boolean") err(p + ".favorite", "not true/false");
    if (!isIntOrNull(item.reprompt)) err(p + ".reprompt", "not a number");

    if (item.collectionIds !== undefined && item.collectionIds !== null) {
      if (!Array.isArray(item.collectionIds) || item.collectionIds.length > LIMITS.perItem ||
          !item.collectionIds.every((c) => typeof c === "string")) err(p + ".collectionIds", "not a list of ids");
    }

    const list = (v, path, fn) => {
      if (v === undefined || v === null) return;
      if (!Array.isArray(v)) { err(path, "not a list"); return; }
      if (v.length > LIMITS.perItem) { err(path, `more than ${LIMITS.perItem} entries`); return; }
      v.forEach((x, i) => fn(x, `${path}[${i}]`));
    };

    list(item.fields, p + ".fields", (f, fp) => {
      if (!isObj(f)) { err(fp, "not an object"); return; }
      if (!isStrOrNull(f.name) || !isStrOrNull(f.value)) err(fp, "name or value is not text");
      if (!isIntOrNull(f.type) || (f.type != null && (f.type < 0 || f.type > 3))) err(fp + ".type", "unknown field type");
      if (!isIntOrNull(f.linkedId)) err(fp + ".linkedId", "not a number");
    });
    list(item.passwordHistory, p + ".passwordHistory", (h, hp) => {
      if (!isObj(h)) { err(hp, "not an object"); return; }
      if (!isStrOrNull(h.password) || !isStrOrNull(h.lastUsedDate)) err(hp, "not text");
    });

    const prop = TYPE_PROP[item.type];
    const data = prop && item[prop];
    if (data === undefined || data === null || !prop) return;
    if (!isObj(data)) { err(`${p}.${prop}`, "not an object"); return; }
    for (const key of TYPE_FIELDS[item.type] || []) {
      if (!isStrOrNull(data[key])) err(`${p}.${prop}.${key}`, "not text");
    }
    if (item.type === 1) {
      list(data.uris, `${p}.login.uris`, (u, up) => {
        if (!isObj(u)) { err(up, "not an object"); return; }
        if (!isStrOrNull(u.uri)) err(up + ".uri", "not text");
        if (!isIntOrNull(u.match)) err(up + ".match", "not a number");
      });
      list(data.fido2Credentials, `${p}.login.fido2Credentials`, (c, cp) => {
        if (!isObj(c)) err(cp, "not an object");
      });
    }
  }

  (root.Ovo = root.Ovo || {}).validate = Object.freeze({ LIMITS, checkFileSize, measure, validateExport });
  if (typeof module !== "undefined" && module.exports) module.exports = root.Ovo.validate;
})(typeof globalThis !== "undefined" ? globalThis : this);
