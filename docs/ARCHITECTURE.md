**Language: English · [Polski](ARCHITECTURE.pl.md)**

# Architecture

The source is split into small modules that are inlined into one HTML file by `scripts/build.js`.
There is no bundler, no transpiler and no `import`: every module is an IIFE that adds one frozen object to the global `Ovo` namespace. This works from `file://` (browsers block ES modules there) and makes the final file read like the sources, with a `/* ==== file ==== */` marker before each module.

```
                 +-------------------+
                 |   ui/main.js      |  start-up, header, shortcuts, rendering entry points
                 +---------+---------+
        +------------+-----+------+-------------+
        v            v            v             v
   ui/files.js   ui/tree.js   ui/list.js   ui/editor.js     screens
        |            |            |             |
        +------+-----+------+-----+-------------+
               v            v
         ui/session.js   ui/dialogs.js   ui/dom.js   ui/i18n.js   UI infrastructure
               |
        +------+------+
        v             v
     model.js      crypto.js      no DOM, tested in Node
                      |
                 vendor/hash-wasm (Argon2id only)   +   WebCrypto (everything else)
```

Load order (see `SCRIPTS` in `scripts/build.js`): vendor, crypto, model, i18n, dom, dialogs, session, files, tree, list, editor, main.
Modules call each other only at run time through `Ovo.<name>`, so load order only matters for `main.js`, which starts the app and is last.

| Module | Responsibility | Touches DOM | Touches secrets |
|---|---|---|---|
| `crypto.js` | Export file format: KDF (PBKDF2, Argon2id), HKDF stretch, AES-256-CBC + HMAC-SHA256 "EncString type 2", detect plain / password-protected / account-restricted files, validate KDF bounds | no | yes: password, keys, plaintext JSON |
| `model.js` | Pure functions on the export object: folder tree from `A/B` names, move / rename / delete folders, collections, new / duplicate / delete items, validation | no | reads items |
| `ui/dom.js` | `h()` element builder (text via `textContent` only), toast | yes | no |
| `ui/dialogs.js` | Native `<dialog>` forms (password prompts, confirmations); empties inputs on close | yes | passwords pass through |
| `ui/session.js` | In-memory state, undo, edit session, auto-lock, clipboard clearing, `wipe()` | yes (wipe) | holds the vault |
| `ui/files.js` | Open (file picker / drop), decrypt, save plain / encrypted, self-check | yes | yes |
| `ui/tree.js` | Folder sidebar and folder / item drop targets | yes | no |
| `ui/list.js` | Item list, search, selection, bulk actions | yes | names only |
| `ui/editor.js` | Field editor for all item types | yes | yes (masked by default) |
| `ui/i18n.js` | English and Polish strings | no | no |
| `ui/main.js` | Wiring | yes | no |

## Data flow

```
file --File API--> JSON.parse --> detectFormat
   plain ----------------------------------------> Ovo.session.state.vault (object in memory)
   password-protected --> crypto.decryptExport --> (same)
   account-restricted --> error message, nothing is read further

state.vault --edit / drag--> state.vault           (model.js and editor.js mutate it in place)
state.vault --serializePlain--> Blob --> download   (after warning)
state.vault --encryptExport--> decryptExport (self-check) --> Blob --> download
```

The vault object *is* the parsed export. Code only changes the properties it is about, so unknown fields survive a load-save cycle byte for byte (tested).

## Adding things

- **A language:** add a key to `STRINGS` in `ui/i18n.js`.
- **A field:** add it to `TYPE_FIELDS` in `model.js`; the editor and the new-item template follow.
- **A module:** create `src/ui/x.js` with the header comment (purpose, security notes), add it to `SCRIPTS` in `scripts/build.js`, run `npm run e2e`.
