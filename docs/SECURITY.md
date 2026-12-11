**Language: English · [Polski](SECURITY.pl.md)**

# Security model

Goal: nothing you open, read, edit or save in this tool should be readable by anyone but you.

## What the tool does about it

| Measure | How it is enforced |
|---|---|
| **No network at all** | The page's Content-Security-Policy (a `<meta>` tag, first thing in the file) is `default-src 'none'` and sets `connect-src`, `img-src`, `font-src`, `media-src`, `object-src`, `child-src`, `worker-src`, `form-action` and `base-uri` to nothing. `fetch`, XHR, WebSocket, images, fonts, frames, forms and `<base>` are refused by the browser. The end-to-end test tries `fetch`, XHR and WebSocket and checks that no response is ever received. |
| **Only this code runs** | `script-src` allows exactly the SHA-256 of the one inline script (`'wasm-unsafe-eval'` only for Argon2). No `unsafe-inline`, no `unsafe-eval`, no remote scripts. `scripts/build.js` computes the hash; CI rebuilds the file and fails if `dist/` differs from the sources. |
| **No markup injection** | `require-trusted-types-for 'script'` blocks `innerHTML` and `eval` outright. The UI builds elements with `textContent` only (`ui/dom.js`). Vault text can never become HTML or script. |
| **No third-party runtime code** | One vendored library (hash-wasm Argon2) with a documented checksum and reproduction steps ([vendor/README.md](../vendor/README.md)). |
| **Nothing is stored** | No `localStorage`, `sessionStorage`, IndexedDB, cookies or caches. The vault exists only in the tab's memory. The test asserts all of these are empty. |
| **Wiped when you are done** | Close, auto-lock (5 / 15 / 30 / 60 minutes, default 15, 60 s warning), tab close and `pagehide` call `session.wipe()`: state, undo history, editor, list, tree and dialogs are dropped and emptied. |
| **Secrets masked** | Passwords, card numbers, codes, SSH private keys and hidden fields are masked until you press Show. The list never shows secrets. Dragging puts only "N selected" in the plain-text drag data. |
| **Clipboard** | Copy is explicit. The clipboard is overwritten with an empty string after 30 seconds (best effort, see limits). |
| **Safe handling of hostile files** | KDF parameters in a file are bounded like the official importer (e.g. Argon2 memory at most 1 GiB, PBKDF2 at most 2,000,000 iterations) *before* any derivation. The HMAC is verified before decrypting. A wrong password and a damaged file are told apart. |
| **Output is checked** | An encrypted file is decrypted again and compared with memory before the download starts. A new encryption password needs 12+ characters and a repeat. Plain output needs a confirmation. |
| **Browser help turned off** | Inputs use `autocomplete="off"` / `new-password` and `spellcheck="false"`. `referrer` policy is `no-referrer`. Printing is disabled by CSS. |
| **No logging** | The code never writes vault data to the console. |

## What it cannot do (be honest about this)

- **A compromised computer or browser** can read everything: malware, a keylogger, a malicious browser extension with access to `file://` pages, a debugger. Use a clean profile or a private window with extensions disabled, preferably offline.
- **JavaScript cannot zero memory.** Wiping drops references; the garbage collector frees them later and copies may linger in RAM or swap until the tab is closed. Close the tab (or the browser) when you are done.
- **The clipboard** may be captured by clipboard managers or synced between devices. The 30-second clear only works while the page has focus.
- **Downloads are files.** A plain JSON download lands on disk (and maybe in a synced folder, backups or the browser's download history). Prefer *Save encrypted*, delete plaintext files after importing, empty the trash, and consider that SSDs may keep deleted data.
- **Screens and shoulder surfing:** masks hide secrets only until you press Show.
- **You must trust the build you run.** Compare the file's SHA-256 with one you built yourself from the sources (`node scripts/build.js`).
- **Encrypted-file strength = your password and KDF settings.** Pick a long password; Argon2id with the defaults (or stronger) is preferable to low PBKDF2 counts. Exports made by this tool use the same format as the official apps, so they are only as strong as that format.

## Reporting problems

Open a GitHub issue, or for something sensitive use a private security advisory on the repository. Never attach real vault data. Use the synthetic fixtures in `test/fixtures.js`.
