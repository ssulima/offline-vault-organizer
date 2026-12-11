**Język: [English](ARCHITECTURE.md) · Polski**

# Architektura

Kod źródłowy jest podzielony na małe moduły, które `scripts/build.js` skleja w jeden plik HTML.
Nie ma bundlera, transpilera ani `import`: każdy moduł to funkcja natychmiast wywoływana (IIFE), która dodaje jeden zamrożony obiekt do globalnej przestrzeni nazw `Ovo`. Dzięki temu działa to z `file://` (przeglądarki blokują tam moduły ES), a gotowy plik czyta się tak jak źródła, z markerem `/* ==== plik ==== */` przed każdym modułem.

```
                 +-------------------+
                 |   ui/main.js      |  start, nagłówek, skróty, punkty wejścia renderowania
                 +---------+---------+
        +------------+-----+------+-------------+
        v            v            v             v
   ui/files.js   ui/tree.js   ui/list.js   ui/editor.js     ekrany
        |            |            |             |
        +------+-----+------+-----+-------------+
               v            v
         ui/session.js   ui/dialogs.js   ui/dom.js   ui/i18n.js   infrastruktura UI
               |
        +------+------+
        v             v
     model.js      crypto.js      bez DOM, testowane w Node
                      |
                 vendor/hash-wasm (tylko Argon2id)   +   WebCrypto (cała reszta)
```

Kolejność ładowania (zob. `SCRIPTS` w `scripts/build.js`): crypto, validate, model, i18n, pliki językowe, dom, help, dialogs, session, kdf-client, files, tree, list, editor, main. Wyprowadzanie klucza działa w Web Workerze, którego kod (hash-wasm, `kdf.js`, `kdf-worker.js`) jest osadzony jako nieaktywny tekst `<script type="text/plain">` i uruchamiany z adresu `blob:` (zob. `ui/kdf-client.js`).
Moduły wywołują się nawzajem dopiero w czasie działania przez `Ovo.<nazwa>`, więc kolejność ma znaczenie tylko dla `main.js`, który uruchamia aplikację i jest ostatni.

| Moduł | Odpowiedzialność | Dotyka DOM | Dotyka sekretów |
|---|---|---|---|
| `crypto.js` | Format pliku eksportu: KDF (PBKDF2, Argon2id), rozciąganie HKDF, AES-256-CBC + HMAC-SHA256 („EncString typ 2”), rozpoznawanie plików zwykłych, chronionych hasłem i „tylko to konto”, sprawdzanie granic parametrów KDF | nie | tak: hasło, klucze, JSON jawnym tekstem |
| `model.js` | Czyste funkcje na obiekcie eksportu: drzewo folderów z nazw `A/B`, przenoszenie, zmiana nazwy i usuwanie folderów, kolekcje, nowe, kopiowane i usuwane wpisy, walidacja | nie | czyta wpisy |
| `ui/dom.js` | Konstruktor elementów `h()` (tekst wyłącznie przez `textContent`), komunikaty | tak | nie |
| `ui/dialogs.js` | Formularze w natywnym `<dialog>` (hasła, potwierdzenia); po zamknięciu czyści pola | tak | hasła przechodzą przez moduł |
| `ui/session.js` | Stan w pamięci, cofanie, sesja edycji, autoblokada, czyszczenie schowka, `wipe()` | tak (wipe) | trzyma sejf |
| `ui/files.js` | Otwieranie (wybór pliku lub upuszczenie), odszyfrowanie, zapis zwykły i zaszyfrowany, samokontrola | tak | tak |
| `ui/tree.js` | Pasek folderów oraz cele upuszczania folderów i wpisów | tak | nie |
| `ui/list.js` | Lista wpisów, wyszukiwanie, zaznaczanie, akcje zbiorcze | tak | tylko nazwy |
| `ui/editor.js` | Edytor pól dla wszystkich typów wpisów | tak | tak (domyślnie zamaskowane) |
| `kdf.js`, `kdf-worker.js` | Wyprowadzanie klucza (PBKDF2 przez WebCrypto, Argon2id przez hash-wasm); worker czyści swoje kopie | nie | hasło, klucz |
| `validate.js` | Limity rozmiaru, liczby i głębokości oraz kontrola schematu całego eksportu, zanim sejf zostanie użyty | nie | czyta sejf |
| `ui/kdf-client.js` | Uruchamia workera, postęp, anulowanie, limit 10 minut, polityka Trusted Types dla adresu blob | nie | hasło w przelocie |
| `ui/help.js` | Dymki z objaśnieniami pojęć technicznych, słowniczek, dostępne z klawiatury i dotykiem | tak | nie |
| `ui/i18n.js` | Rdzeń tłumaczeń: `t()`, wykrywanie i lista języków | nie | nie |
| `ui/lang/<kod>.js`, `ui/lang/glossary/<kod>.js` | Teksty interfejsu i objaśnienia pojęć, po jednym pliku na język (en, pl, de, fr, es, it, pt, nl, uk, zh, ja) | nie | nie |
| `ui/main.js` | Połączenie całości, okno O programie, linia autora, komunikat tylko w kopii online | tak | nie |

## Przepływ danych

```
plik --File API--> JSON.parse --> detectFormat
   zwykły ----------------------------------------> Ovo.session.state.vault (obiekt w pamięci)
   chroniony hasłem --> crypto.decryptExport -----> (to samo)
   „tylko to konto” --> komunikat błędu, nic więcej nie jest czytane

state.vault --edycja / przeciąganie--> state.vault   (model.js i editor.js zmieniają go w miejscu)
state.vault --serializePlain--> Blob --> pobranie     (po ostrzeżeniu)
state.vault --encryptExport--> decryptExport (samokontrola) --> Blob --> pobranie
```

Obiekt sejfu *jest* wczytanym eksportem. Kod zmienia tylko te właściwości, których dotyczy, więc nieznane pola przeżywają cykl wczytania i zapisu bajt w bajt (przetestowane).

## Rozbudowa

- **Język:** skopiuj `ui/lang/en.js` i `ui/lang/glossary/en.js` pod nowy kod, przetłumacz wartości (zachowaj klucze i `{symbole}`), dodaj kod do `ORDER` w `ui/i18n.js`, a oba pliki do `SCRIPTS` w `scripts/build.js`. `npm test` sprawdza, że żaden klucz nie brakuje ani nie jest pusty.
- **Pole:** dodaj je do `TYPE_FIELDS` w `model.js`; edytor i szablon nowego wpisu dopasują się same.
- **Moduł:** utwórz `src/ui/x.js` z komentarzem nagłówkowym (cel, uwagi o bezpieczeństwie), dopisz go do `SCRIPTS` w `scripts/build.js` i uruchom `npm run e2e`.
