/*
 * Module: model.js  (global: Ovo.model)
 *
 * Purpose
 *   Pure operations on a decrypted vault export object: folder / collection tree,
 *   moving items, creating / renaming / deleting folders, creating, duplicating and
 *   deleting items, validation. No DOM, no crypto, no I/O.
 *
 * Data preservation rule
 *   The vault object is the parsed export itself. Functions here change only the
 *   properties they are about (folderId, collectionIds, folder names, ...). Every other
 *   property, including ones this tool does not know (future fields, passkeys), is left
 *   exactly as it was, so saving writes it back unchanged.
 *
 * Folders vs collections
 *   Personal exports have `folders` + `item.folderId` (0 or 1 folder per item).
 *   Organization exports have `collections` + `item.collectionIds` (0..n per item).
 *   Nesting uses "/" in names ("Work/Servers"), as the official apps do; a parent that
 *   exists only as a prefix is a "virtual" folder and becomes real when used as a target.
 */
(function (root) {
  "use strict";

  const Ovo = (root.Ovo = root.Ovo || {});
  const newGuid = () => (Ovo.crypto ? Ovo.crypto.newGuid() : root.crypto.randomUUID());

  const CipherType = Object.freeze({
    Login: 1, SecureNote: 2, Card: 3, Identity: 4, SshKey: 5,
    BankAccount: 6, DriversLicense: 7, Passport: 8,
  });

  // Property holding the type-specific data, per cipher type.
  const TYPE_PROP = Object.freeze({
    1: "login", 2: "secureNote", 3: "card", 4: "identity", 5: "sshKey",
    6: "bankAccount", 7: "driversLicense", 8: "passport",
  });

  // Editable string fields per type, in display order. `secret` fields are masked.
  const TYPE_FIELDS = Object.freeze({
    1: [["username"], ["password", "secret"], ["totp", "secret"]],
    2: [],
    3: [["cardholderName"], ["brand"], ["number", "secret"], ["expMonth"], ["expYear"], ["code", "secret"]],
    4: [["title"], ["firstName"], ["middleName"], ["lastName"], ["username"], ["company"],
        ["email"], ["phone"], ["address1"], ["address2"], ["address3"], ["city"], ["state"],
        ["postalCode"], ["country"], ["ssn", "secret"], ["passportNumber", "secret"],
        ["licenseNumber", "secret"]],
    5: [["privateKey", "secret-multiline"], ["publicKey", "multiline"], ["keyFingerprint"]],
    6: [["bankName"], ["nameOnAccount"], ["accountType"], ["accountNumber", "secret"],
        ["routingNumber"], ["branchNumber"], ["pin", "secret"], ["swiftCode"], ["iban", "secret"],
        ["bankContactPhone"]],
    7: [["firstName"], ["middleName"], ["lastName"], ["dateOfBirth"], ["licenseNumber", "secret"],
        ["issuingCountry"], ["issuingState"], ["issueDate"], ["expirationDate"],
        ["issuingAuthority"], ["licenseClass"]],
    8: [["surname"], ["givenName"], ["dateOfBirth"], ["sex"], ["birthPlace"], ["nationality"],
        ["issuingCountry"], ["passportNumber", "secret"], ["passportType"],
        ["nationalIdentificationNumber", "secret"], ["issuingAuthority"], ["issueDate"],
        ["expirationDate"]],
  });

  // ---------------------------------------------------------------- vault model

  /** Organization exports use collections; individual exports use folders. */
  function containerKind(vault) {
    if (Array.isArray(vault.collections) && !Array.isArray(vault.folders)) return "collections";
    if (Array.isArray(vault.collections) && vault.collections.length && !(vault.folders || []).length) return "collections";
    return "folders";
  }

  function ensureContainers(vault) {
    const kind = containerKind(vault);
    if (!Array.isArray(vault[kind])) vault[kind] = [];
    return kind;
  }

  /** Ids of the containers an item belongs to (folder: 0 or 1; collections: 0..n). */
  function itemContainers(vault, item) {
    if (containerKind(vault) === "collections") return Array.isArray(item.collectionIds) ? item.collectionIds.slice() : [];
    return item.folderId ? [item.folderId] : [];
  }

  /**
   * Moves items into container `targetId` (null = no folder / unassigned).
   * mode "move" replaces membership; "add" adds a collection (collections only).
   */
  function moveItems(vault, itemIds, targetId, mode = "move") {
    const kind = containerKind(vault);
    const ids = new Set(itemIds);
    let changed = 0;
    for (const item of vault.items) {
      if (!ids.has(item.id)) continue;
      if (kind === "folders") {
        const next = targetId || null;
        if ((item.folderId || null) !== next) {
          item.folderId = next;
          changed++;
        }
      } else {
        const cur = Array.isArray(item.collectionIds) ? item.collectionIds : [];
        let next;
        if (!targetId) next = [];
        else if (mode === "add") next = cur.includes(targetId) ? cur : cur.concat([targetId]);
        else next = [targetId];
        if (JSON.stringify(next) !== JSON.stringify(cur)) {
          item.collectionIds = next;
          changed++;
        }
      }
    }
    return changed;
  }

  /** Removes a collection from items (collections only). */
  function removeFromContainer(vault, itemIds, containerId) {
    const ids = new Set(itemIds);
    let changed = 0;
    for (const item of vault.items) {
      if (!ids.has(item.id) || !Array.isArray(item.collectionIds)) continue;
      const next = item.collectionIds.filter((c) => c !== containerId);
      if (next.length !== item.collectionIds.length) {
        item.collectionIds = next;
        changed++;
      }
    }
    return changed;
  }

  function normalizePath(name) {
    return String(name || "").split("/").map((s) => s.trim()).filter(Boolean).join("/");
  }

  function guessOrganizationId(vault) {
    for (const c of vault.collections || []) if (c.organizationId) return c.organizationId;
    for (const i of vault.items || []) if (i.organizationId) return i.organizationId;
    return null;
  }

  function createContainer(vault, name) {
    const kind = ensureContainers(vault);
    const path = normalizePath(name);
    if (!path) throw new Error("Name is empty.");
    const existing = vault[kind].find((c) => normalizePath(c.name) === path);
    if (existing) return existing;
    const c = kind === "folders"
      ? { id: newGuid(), name: path }
      : { id: newGuid(), organizationId: guessOrganizationId(vault), name: path, externalId: null };
    vault[kind].push(c);
    return c;
  }

  /**
   * Renames a folder path; nested folders ("Parent/Child") follow.
   * Works for real containers and for "virtual" parents that exist only as a path prefix.
   * Returns the number of renamed containers.
   */
  function renamePath(vault, oldPath, newPath) {
    const kind = ensureContainers(vault);
    oldPath = normalizePath(oldPath);
    newPath = normalizePath(newPath);
    if (!oldPath || !newPath) throw new Error("Name is empty.");
    if (newPath === oldPath) return 0;
    if ((newPath + "/").startsWith(oldPath + "/")) throw new Error("A folder cannot be moved into itself.");
    let n = 0;
    for (const c of vault[kind]) {
      const p = normalizePath(c.name);
      if (p === oldPath) {
        c.name = newPath;
        n++;
      } else if (p.startsWith(oldPath + "/")) {
        c.name = newPath + p.slice(oldPath.length);
        n++;
      }
    }
    mergeDuplicatePaths(vault);
    return n;
  }

  /** After a rename two containers may share a path; merge them so items are not split. */
  function mergeDuplicatePaths(vault) {
    const kind = containerKind(vault);
    const byPath = new Map();
    const remap = new Map();
    const keep = [];
    for (const c of vault[kind]) {
      const p = normalizePath(c.name);
      if (byPath.has(p)) {
        remap.set(c.id, byPath.get(p).id);
      } else {
        byPath.set(p, c);
        keep.push(c);
      }
    }
    if (!remap.size) return 0;
    vault[kind] = keep;
    for (const item of vault.items) {
      if (kind === "folders") {
        if (remap.has(item.folderId)) item.folderId = remap.get(item.folderId);
      } else if (Array.isArray(item.collectionIds)) {
        item.collectionIds = Array.from(new Set(item.collectionIds.map((id) => remap.get(id) || id)));
      }
    }
    return remap.size;
  }

  /** Moves the folder subtree at `path` under `newParentPath` ("" = top level). */
  function movePath(vault, path, newParentPath) {
    path = normalizePath(path);
    const leaf = path.split("/").pop();
    const parent = normalizePath(newParentPath);
    return renamePath(vault, path, parent ? parent + "/" + leaf : leaf);
  }

  /**
   * Deletes the container(s) at `path` and below. Items lose that membership
   * (folders: go to "No folder"). Items themselves are never deleted.
   * @returns {{ containers: number, items: number }}
   */
  function deletePath(vault, path) {
    const kind = ensureContainers(vault);
    path = normalizePath(path);
    const doomed = new Set(vault[kind]
      .filter((c) => { const p = normalizePath(c.name); return p === path || p.startsWith(path + "/"); })
      .map((c) => c.id));
    vault[kind] = vault[kind].filter((c) => !doomed.has(c.id));
    let items = 0;
    for (const item of vault.items) {
      if (kind === "folders") {
        if (doomed.has(item.folderId)) { item.folderId = null; items++; }
      } else if (Array.isArray(item.collectionIds) && item.collectionIds.some((id) => doomed.has(id))) {
        item.collectionIds = item.collectionIds.filter((id) => !doomed.has(id));
        items++;
      }
    }
    return { containers: doomed.size, items };
  }

  /**
   * Builds the folder tree from "/"-separated names.
   * Node: { name, path, container|null, children: [] } ; root has path "".
   */
  function buildTree(vault) {
    const kind = containerKind(vault);
    const rootNode = { name: "", path: "", container: null, children: [] };
    const nodes = new Map([["", rootNode]]);
    const getNode = (path) => {
      if (nodes.has(path)) return nodes.get(path);
      const idx = path.lastIndexOf("/");
      const parent = getNode(idx < 0 ? "" : path.slice(0, idx));
      const node = { name: idx < 0 ? path : path.slice(idx + 1), path, container: null, children: [] };
      parent.children.push(node);
      nodes.set(path, node);
      return node;
    };
    for (const c of vault[kind] || []) {
      const p = normalizePath(c.name);
      if (!p) continue;
      const node = getNode(p);
      if (!node.container) node.container = c;
    }
    const sort = (n) => {
      n.children.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base", numeric: true }));
      n.children.forEach(sort);
    };
    sort(rootNode);
    return rootNode;
  }

  /** Returns the container id at `path`, creating it if it is only a virtual parent. */
  function containerIdForPath(vault, path) {
    const kind = ensureContainers(vault);
    path = normalizePath(path);
    if (!path) return null;
    const c = vault[kind].find((x) => normalizePath(x.name) === path);
    return (c || createContainer(vault, path)).id;
  }

  function newItem(vault, type, containerId) {
    type = Number(type);
    const item = {
      passwordHistory: null,
      revisionDate: null,
      creationDate: null,
      deletedDate: null,
      id: newGuid(),
      organizationId: null,
      folderId: null,
      type,
      reprompt: 0,
      name: "",
      notes: null,
      favorite: false,
      fields: [],
      collectionIds: null,
    };
    const now = new Date().toISOString();
    item.revisionDate = now;
    item.creationDate = now;
    if (containerKind(vault) === "collections") {
      item.organizationId = guessOrganizationId(vault);
      item.collectionIds = containerId ? [containerId] : [];
      delete item.folderId;
    } else {
      item.folderId = containerId || null;
    }
    const prop = TYPE_PROP[type];
    if (!prop) throw new Error("Unknown item type.");
    if (type === CipherType.Login) {
      item.login = { fido2Credentials: [], uris: [], username: null, password: null, totp: null };
    } else if (type === CipherType.SecureNote) {
      item.secureNote = { type: 0 };
    } else {
      item[prop] = {};
      for (const [f] of TYPE_FIELDS[type]) item[prop][f] = null;
    }
    vault.items.push(item);
    return item;
  }

  function duplicateItem(vault, id) {
    const src = vault.items.find((i) => i.id === id);
    if (!src) return null;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = newGuid();
    copy.name = (src.name || "") + " (copy)";
    if (copy.login && Array.isArray(copy.login.fido2Credentials)) copy.login.fido2Credentials = []; // passkeys must stay unique
    vault.items.splice(vault.items.indexOf(src) + 1, 0, copy);
    return copy;
  }

  function deleteItems(vault, ids) {
    const set = new Set(ids);
    const before = vault.items.length;
    vault.items = vault.items.filter((i) => !set.has(i.id));
    return before - vault.items.length;
  }

  /** Records `oldPassword` in the item's password history (as the official clients do on change). */
  function pushPasswordHistory(item, oldPassword) {
    if (!oldPassword) return;
    if (!Array.isArray(item.passwordHistory)) item.passwordHistory = [];
    item.passwordHistory.unshift({ lastUsedDate: new Date().toISOString(), password: oldPassword });
    if (item.passwordHistory.length > 5) item.passwordHistory.length = 5;
  }

  /** Light sanity check before saving; returns a list of problems (empty = ok). */
  function validateVault(vault) {
    const problems = [];
    const kind = containerKind(vault);
    const containerIds = new Set((vault[kind] || []).map((c) => c.id));
    const seen = new Set();
    for (const item of vault.items || []) {
      if (!item.id) problems.push({ code: "noId", item });
      else if (seen.has(item.id)) problems.push({ code: "dupId", item });
      seen.add(item.id);
      if (!item.name || !String(item.name).trim()) problems.push({ code: "noName", item });
      if (kind === "folders" && item.folderId && !containerIds.has(item.folderId)) problems.push({ code: "badFolder", item });
      if (item.type === CipherType.SshKey && item.sshKey && !String(item.sshKey.privateKey || "").trim()) {
        problems.push({ code: "sshNoKey", item });
      }
    }
    return problems;
  }

  const api = {
    CipherType, TYPE_PROP, TYPE_FIELDS,
    containerKind, ensureContainers, itemContainers, moveItems, removeFromContainer,
    normalizePath, createContainer, renamePath, movePath, deletePath, buildTree, mergeDuplicatePaths,
    containerIdForPath, newItem, duplicateItem, deleteItems, pushPasswordHistory, validateVault,
  };
  Ovo.model = Object.freeze(api);
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
