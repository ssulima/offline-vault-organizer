**Language: English · [Polski](README.pl.md)**

# vendor/

The only third-party code in the project.

| File | What | Version | License |
|---|---|---|---|
| `hash-wasm-argon2.umd.min.js` | [hash-wasm](https://github.com/Daninet/hash-wasm), Argon2 only (WebAssembly embedded as base64) | 4.13.0 | MIT (`hash-wasm.LICENSE`) |

Why: browsers have no Argon2id. PBKDF2, HKDF, AES and HMAC come from the built-in WebCrypto API.

## Verify it yourself

The file is copied unmodified from the npm package `hash-wasm@4.13.0` (`dist/argon2.umd.min.js`):

```sh
npm pack hash-wasm@4.13.0 && tar -xzf hash-wasm-4.13.0.tgz package/dist/argon2.umd.min.js
sha256sum package/dist/argon2.umd.min.js vendor/hash-wasm-argon2.umd.min.js   # must match
```

Expected SHA-256: `acfe11b015852f593aaddc51116f71dc7850e4551e6b34d42c1f88cf39635f03`

The test suite checks Argon2id output against an independent implementation (Python `argon2-cffi`, see `scripts/verify_export.py`).
