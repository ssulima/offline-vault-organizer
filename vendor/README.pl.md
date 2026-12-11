**Język: [English](README.md) · Polski**

# vendor/

Jedyny cudzy kod w projekcie.

| Plik | Co to | Wersja | Licencja |
|---|---|---|---|
| `hash-wasm-argon2.umd.min.js` | [hash-wasm](https://github.com/Daninet/hash-wasm), wyłącznie Argon2 (WebAssembly zapisane jako base64) | 4.13.0 | MIT (`hash-wasm.LICENSE`) |

Dlaczego: przeglądarki nie mają Argon2id. PBKDF2, HKDF, AES i HMAC pochodzą z wbudowanego API WebCrypto.

## Sprawdź to sam

Plik jest skopiowany bez zmian z pakietu npm `hash-wasm@4.13.0` (`dist/argon2.umd.min.js`):

```sh
npm pack hash-wasm@4.13.0 && tar -xzf hash-wasm-4.13.0.tgz package/dist/argon2.umd.min.js
sha256sum package/dist/argon2.umd.min.js vendor/hash-wasm-argon2.umd.min.js   # sumy muszą się zgadzać
```

Oczekiwany SHA-256: `acfe11b015852f593aaddc51116f71dc7850e4551e6b34d42c1f88cf39635f03`

Testy sprawdzają wynik Argon2id względem niezależnej implementacji (Python `argon2-cffi`, zob. `scripts/verify_export.py`).
