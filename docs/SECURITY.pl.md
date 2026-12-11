**Język: [English](SECURITY.md) · Polski**

# Model bezpieczeństwa

Cel: nic, co otworzysz, odczytasz, zmienisz lub zapiszesz w tym narzędziu, nie powinno być dostępne dla nikogo poza Tobą.

## Co narzędzie robi w tym celu

| Środek | Jak jest egzekwowany |
|---|---|
| **Zero sieci** | Polityka Content-Security-Policy strony (znacznik `<meta>`, pierwszy w pliku) to `default-src 'none'`, a `connect-src`, `img-src`, `font-src`, `media-src`, `object-src`, `child-src`, `worker-src`, `form-action` i `base-uri` są ustawione na nic. `fetch`, XHR, WebSocket, obrazy, czcionki, ramki, formularze i `<base>` są odrzucane przez przeglądarkę. Test end-to-end próbuje użyć `fetch`, XHR i WebSocket i sprawdza, że żadna odpowiedź nigdy nie nadchodzi. |
| **Działa tylko ten kod** | `script-src` dopuszcza wyłącznie SHA-256 jedynego skryptu w pliku (`'wasm-unsafe-eval'` tylko dla Argon2). Bez `unsafe-inline`, bez `unsafe-eval`, bez skryptów zdalnych. `scripts/build.js` liczy ten skrót, a CI buduje plik od nowa i zawodzi, jeśli `dist/` różni się od źródeł. |
| **Brak wstrzyknięcia kodu HTML** | `require-trusted-types-for 'script'` całkowicie blokuje `innerHTML` i `eval`. Interfejs buduje elementy wyłącznie przez `textContent` (`ui/dom.js`). Tekst z sejfu nigdy nie stanie się HTML-em ani skryptem. |
| **Brak cudzego kodu w czasie działania** | Jedna dołączona biblioteka (Argon2 z hash-wasm) z udokumentowaną sumą kontrolną i krokami odtworzenia ([vendor/README.pl.md](../vendor/README.pl.md)). |
| **Nic nie jest zapisywane** | Brak `localStorage`, `sessionStorage`, IndexedDB, ciasteczek i pamięci podręcznych. Sejf istnieje wyłącznie w pamięci karty. Test sprawdza, że wszystkie te miejsca są puste. |
| **Czyszczenie po pracy** | Zamknięcie, autoblokada (5 / 15 / 30 / 60 minut, domyślnie 15, ostrzeżenie 60 s przed), zamknięcie karty i `pagehide` wywołują `session.wipe()`: stan, historia cofania, edytor, lista, drzewo i okna dialogowe są porzucane i opróżniane. |
| **Sekrety zamaskowane** | Hasła, numery kart, kody, prywatne klucze SSH i pola ukryte są zamaskowane do czasu naciśnięcia „Pokaż”. Lista nigdy nie pokazuje sekretów. Przeciąganie zapisuje w danych tekstowych tylko „zaznaczono N”. |
| **Schowek** | Kopiowanie jest jawne. Po 30 sekundach schowek jest nadpisywany pustym tekstem (w miarę możliwości, zob. ograniczenia). |
| **Bezpieczna obsługa wrogich plików** | Parametry KDF z pliku są ograniczane tak jak w oficjalnym imporcie (np. pamięć Argon2 do 1 GiB, PBKDF2 do 2 000 000 iteracji) *przed* jakimkolwiek wyprowadzaniem klucza. HMAC jest sprawdzany przed odszyfrowaniem. Błędne hasło i uszkodzony plik są rozróżniane. |
| **Wynik jest sprawdzany** | Zaszyfrowany plik jest odszyfrowywany ponownie i porównywany z pamięcią, zanim zacznie się pobieranie. Nowe hasło szyfrowania wymaga 12 znaków i powtórzenia. Zapis jawnym tekstem wymaga potwierdzenia. |
| **Pomoc przeglądarki wyłączona** | Pola mają `autocomplete="off"` lub `new-password` oraz `spellcheck="false"`. Polityka `referrer` to `no-referrer`. Drukowanie jest wyłączone w CSS. |
| **Brak logów** | Kod nigdy nie zapisuje danych z sejfu w konsoli. |

## Czego nie potrafi (uczciwie)

- **Zainfekowany komputer lub przeglądarka** odczyta wszystko: złośliwe oprogramowanie, keylogger, złośliwe rozszerzenie przeglądarki z dostępem do stron `file://`, debugger. Używaj czystego profilu albo okna prywatnego z wyłączonymi rozszerzeniami, najlepiej offline.
- **JavaScript nie potrafi wyzerować pamięci.** Czyszczenie porzuca referencje; odśmiecacz zwolni je później, a kopie mogą zostać w RAM lub w pliku wymiany do zamknięcia karty. Po skończeniu zamknij kartę (albo przeglądarkę).
- **Schowek** może być przechwytywany przez menedżery schowka lub synchronizowany między urządzeniami. Czyszczenie po 30 sekundach działa tylko, gdy strona ma fokus.
- **Pobrane pliki to pliki.** Zwykły JSON ląduje na dysku (a może w synchronizowanym folderze, kopiach zapasowych i historii pobierań przeglądarki). Wybieraj *Zapisz zaszyfrowany*, po imporcie usuwaj jawne pliki, opróżniaj kosz i pamiętaj, że dyski SSD mogą zachować usunięte dane.
- **Ekran i podglądanie zza pleców:** maski ukrywają sekrety tylko do naciśnięcia „Pokaż”.
- **Musisz ufać uruchamianej wersji.** Porównaj SHA-256 pliku z plikiem zbudowanym przez siebie ze źródeł (`node scripts/build.js`).
- **Siła zaszyfrowanego pliku to siła Twojego hasła i ustawień KDF.** Wybierz długie hasło; Argon2id z ustawieniami domyślnymi (lub mocniejszymi) jest lepszy niż niskie liczby iteracji PBKDF2. Eksporty tego narzędzia mają ten sam format co oficjalne aplikacje, więc są tak mocne jak ten format.

## Zgłaszanie problemów

Otwórz zgłoszenie (issue) w GitHubie, a w sprawach wrażliwych użyj prywatnej porady bezpieczeństwa (security advisory) w repozytorium. Nigdy nie dołączaj prawdziwych danych z sejfu. Używaj syntetycznych danych z `test/fixtures.js`.
