**Language: English · [Polski](README.pl.md)**

# Offline Vault Organizer

Reorganize and edit a password manager export **entirely offline**, in one HTML file.
Open a JSON export, drag items between folders, edit any field, save the result and import it back.

> Not affiliated with or endorsed by Bitwarden, Inc. "Bitwarden" is a trademark of its owner and is used here only to describe which export format the tool reads and writes.

## Why this exists

The idea and the requirements come from [@ssulima](https://github.com/ssulima), who needed a trustworthy way to tidy up a large password vault, and found that the existing helpers either need a network connection, a running server, or access to the live vault.
The goal is a tool that works on a **file**, on **your machine**, and can be audited by anyone in an evening.

The code is written by an AI assistant (Claude) under the author's direction. Treat it like any other third-party code: read it, run the tests, build the file yourself and compare. Everything is designed to make that easy (see [Verify it](#verify-it)).

## Design priorities

1. **Security first.** No network, no storage, strict CSP, data wiped on close, lock and tab exit. See [docs/SECURITY.md](docs/SECURITY.md) (Polish: [SECURITY.pl.md](docs/SECURITY.pl.md)) for the threat model, including what this tool *cannot* protect against.
2. **Minimum dependencies.** One third-party file at runtime ([hash-wasm](https://github.com/Daninet/hash-wasm), Argon2 only, MIT, vendored and checksummed). Everything else is plain JavaScript and the browser's WebCrypto. The build is one short Node script without packages.
3. **Clean, auditable code.** Small modules, each starting with a comment that says what it does and which security rules it follows. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What it does

- Opens **plain JSON** exports and **password-protected encrypted JSON** exports (PBKDF2-SHA256 and Argon2id), personal and organization.
- **Drag & drop** items between folders, several at once (Ctrl/Cmd-click, Shift-click, checkboxes). Drag folders to nest them. Create, rename and delete folders (`Parent/Child` nesting like the official apps).
- Organization exports: drag items into **collections** (hold Alt/Option to add instead of move).
- **Edit everything**: login, secure note, card, identity, SSH key, bank account, driver's license, passport; URIs and match rules, TOTP key, notes, custom fields (text, hidden, checkbox, linked), favorite, master-password re-prompt, folder / collections, password history.
- Passkeys and any field the tool does not know are **kept untouched**.
- Undo (50 steps), search, type filter.
- Saves **plain JSON** (with a warning) or **re-encrypts** with a password you choose, in the same format the official apps use. Every encrypted file is decrypted again and compared with the data in memory before it is offered for download.
- Interface in **11 languages** (English, Polish, German, French, Spanish, Italian, Portuguese, Dutch, Ukrainian, Chinese, Japanese), chosen from your browser settings and switchable in the header.
- **Plain-language explanations** (tooltips, also on keyboard and touch) for technical terms: Argon2id, PBKDF2, KDF, iterations, memory, parallelism, TOTP, passkey, CSP and more. The **About** dialog shows the author, the repository link and a full glossary.

### What it cannot open

"Account restricted" encrypted exports. They are encrypted with a key that never leaves your account, so no other tool can read them. Export again as plain `.json` or as **Password protected** `.json`. CSV is not supported (it loses data).

## Screenshots

Demo vault with invented data. Nothing here is real.

![Start screen](docs/img/start-en.png)

*Start screen. The file is read inside the tab only.*

![Folders on the left, items in the middle, the editor on the right](docs/img/main-en.png)

*Folder tree, item list and editor. Secrets are masked until you press Show.*

![Three items selected in the list, ready to drag onto a folder](docs/img/select-en.png)

*Select several items (Ctrl/Cmd-click, Shift-click, checkboxes) and drag them onto a folder, or use "Move to…".*

![Dialog for saving a password-protected export with Argon2id](docs/img/encrypt-en.png)

*Save re-encrypted with PBKDF2 or Argon2id. The file is decrypted again and checked before the download starts.*

![A tooltip explaining what iterations are](docs/img/explain-en.png)

*Technical terms explain themselves: hover, focus with Tab, or tap the "?". Esc closes the bubble.*

## Use it

1. Download `offline-vault-organizer-vX.Y.Z.html` from the [latest release](https://github.com/ssulima/offline-vault-organizer/releases/latest) and check its checksum (see [Releases](#releases-and-the-online-version)), or build it yourself (below).
2. In the official app export your vault as `.json` (or password-protected `.json`).
3. Open the HTML file in a current Chrome, Edge, Firefox or Safari. Disconnecting from the network first is a good habit.
4. Open the export, reorganize, then **Save encrypted** (recommended) or **Save JSON**.
5. Import the new file. **Import adds items**, so empty the vault first (or try it on a test account) to avoid duplicates, and keep the original export until you have checked the result.
6. Delete every plaintext export and empty the trash.

## Releases and the online version

- **Releases.** Pushing a version tag (`git tag v1.0.0 && git push origin v1.0.0`; the tag must match `version` in `package.json`) runs `.github/workflows/release.yml`. It runs the tests, builds the file, checks that it equals the committed `dist/`, and publishes a GitHub Release with the HTML file, a `SHA256SUMS` file and verification instructions.
- **Online copy (GitHub Pages).** Every push to `main` runs `.github/workflows/pages.yml`, which publishes the same single file to the `gh-pages` branch. Enable it once in *Settings → Pages → Source: Deploy from a branch → `gh-pages` / root*. The page shows a notice when it is served over http(s): your data never leaves your device (the CSP forbids all network connections and nothing is stored), **but for the highest trust download a release or build it yourself** and open the file from your disk. A hosted page asks you to trust the host and the connection every time you load it; a file you verified once does not.
- Both workflows use no third-party actions, only git, node and the `gh` tool that GitHub provides on its runners, and have minimal permissions (`contents: write`, needed to create the release / update `gh-pages`).

### Build it yourself

```sh
git clone https://github.com/ssulima/offline-vault-organizer && cd offline-vault-organizer
git checkout v1.0.0                       # or any commit you reviewed
node scripts/build.js                     # no dependencies; writes dist/offline-vault-organizer.html
sha256sum dist/offline-vault-organizer.html   # compare with SHA256SUMS of the release (the build is reproducible)
```

## Verify it

```sh
git clone https://github.com/ssulima/offline-vault-organizer && cd offline-vault-organizer
npm ci                      # dev tools only; the app itself has no dependencies
npm test                    # unit tests: official format test vectors, crypto, validation limits, fuzzing, translations, folder logic
node scripts/build.js       # rebuilds dist/ ; `git diff dist/` must be empty
npm run e2e                 # drives the built file in real Chrome: drag & drop, encryption, CSP, wipe
python3 scripts/verify_export.py FILE.json   # independent Python check of an encrypted export
```

The built file's security policy is a `<meta>` tag at the top of the HTML. It lists the SHA-256 hash of the one inline script, so the browser refuses to run anything else.
You can check the vendored library with the commands in [vendor/README.md](vendor/README.md).

## Repository layout

```
src/crypto.js        export format: KDF, AES-CBC + HMAC, file detection (no DOM)
src/model.js         folders, collections, items, validation (no DOM, no crypto)
src/kdf.js, kdf-worker.js   key derivation (runs in a Web Worker so it can be cancelled)
src/validate.js      size limits and schema check of every file before it is used
src/ui/*.js          interface modules (dom, dialogs, help, session, kdf-client, files, tree, list, editor, main, i18n)
src/ui/lang/         one file per language, plus lang/glossary/ with the term explanations
src/style.css        styles (system fonts, no external resources)
src/index.template.html
scripts/build.js     inlines everything into dist/offline-vault-organizer.html
scripts/verify_export.py   independent decryption check
vendor/              hash-wasm Argon2 (the only third-party code)
test/                unit tests, end-to-end test, synthetic fixtures, screenshot generator (docs/img/)
docs/                ARCHITECTURE.md, SECURITY.md (+ Polish versions: *.pl.md)
```

## License

MIT. See [LICENSE](LICENSE). hash-wasm is MIT as well ([vendor/hash-wasm.LICENSE](vendor/hash-wasm.LICENSE)).
