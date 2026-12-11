#!/usr/bin/env python3
"""
Independent check of a password-protected export, written without any code from this
project. Use it to confirm that a file produced by Offline Vault Organizer follows the
format of the official clients (and that your password opens it).

    pip install cryptography argon2-cffi
    python3 scripts/verify_export.py FILE.json          # asks for the password, prints a summary
    python3 scripts/verify_export.py FILE.json --dump   # also prints the decrypted JSON (secrets!)

Format (bitwarden/clients and bitwarden/sdk-internal):
  PBKDF2   key = PBKDF2-HMAC-SHA256(password, salt_string_utf8, iterations, 32)
  Argon2id key = argon2id(password, SHA256(salt_string_utf8), t, m=MiB*1024 KiB, p, 32)
  enc/mac  = HKDF-Expand-SHA256(key, "enc"/"mac", 32)
  EncString "2.iv|ct|mac": mac = HMAC-SHA256(macKey, iv||ct); AES-256-CBC + PKCS7
"""
import base64, getpass, hashlib, hmac, json, os, sys

from cryptography.hazmat.primitives import padding
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes


def expand(prk: bytes, info: bytes) -> bytes:
    return hmac.new(prk, info + b"\x01", hashlib.sha256).digest()


def derive(doc: dict, password: str):
    salt = doc["salt"].encode()
    if doc["kdfType"] == 0:
        material = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, doc["kdfIterations"], 32)
    elif doc["kdfType"] == 1:
        from argon2.low_level import Type, hash_secret_raw
        material = hash_secret_raw(password.encode(), hashlib.sha256(salt).digest(), time_cost=doc["kdfIterations"],
                                   memory_cost=doc["kdfMemory"] * 1024, parallelism=doc["kdfParallelism"],
                                   hash_len=32, type=Type.ID, version=19)
    else:
        raise SystemExit("unknown kdfType")
    return expand(material, b"enc"), expand(material, b"mac")


def decrypt(enc: str, keys) -> bytes:
    enc_key, mac_key = keys
    if not enc.startswith("2."):
        raise SystemExit("unsupported EncString type")
    iv, ct, mac = (base64.b64decode(p) for p in enc[2:].split("|"))
    if not hmac.compare_digest(hmac.new(mac_key, iv + ct, hashlib.sha256).digest(), mac):
        raise SystemExit("MAC mismatch: wrong password or damaged file")
    dec = Cipher(algorithms.AES(enc_key), modes.CBC(iv)).decryptor()
    pt = dec.update(ct) + dec.finalize()
    unpad = padding.PKCS7(128).unpadder()
    return unpad.update(pt) + unpad.finalize()


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    doc = json.load(open(sys.argv[1], encoding="utf-8"))
    assert doc.get("encrypted") is True and doc.get("passwordProtected") is True, "not a password-protected export"
    password = os.environ.get("OVO_PASSWORD") or getpass.getpass("File password: ")
    keys = derive(doc, password)
    check = decrypt(doc["encKeyValidation_DO_NOT_EDIT"], keys).decode()
    vault = json.loads(decrypt(doc["data"], keys).decode())
    kdf = {0: "PBKDF2-SHA256", 1: "Argon2id"}[doc["kdfType"]]
    print(f"OK: {kdf}, validation string {check!r}")
    print(f"items: {len(vault.get('items', []))}, folders: {len(vault.get('folders', []))}, "
          f"collections: {len(vault.get('collections', []))}")
    if "--dump" in sys.argv:
        print(json.dumps(vault, indent=2, ensure_ascii=False))


main()
