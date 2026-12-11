**Język: [English](SECURITY.md) · Polski**

# Model bezpieczeństwa

Cel: nic, co otworzysz, odczytasz, zmienisz lub zapiszesz w tym narzędziu, nie powinno być dostępne dla nikogo poza Tobą.

## Co narzędzie robi w tym celu

| Środek | Jak jest egzekwowany |
|---|---|
| **Zero sieci** | Polityka Content-Security-Policy strony (znacznik `<meta>`, pierwszy w pliku) to `default-src 'none'`, a `connect-src`, `img-src`, `font-src`, `media-src`, `object-src`, `child-src`, `form-action` i `base-uri` są ustawione na nic. Jedynym wyjątkiem jest `worker-src blob:` dla workera wyprowadzającego klucz (zob. niżej). `fetch`, XHR, WebSocket, obrazy, czcionki, ramki, formularze i `<base>` są odrzucane przez przeglądarkę. Test end-to-end próbuje użyć `fetch`, XHR i WebSocket i sprawdza, że żadna odpowiedź nigdy nie nadchodzi. |
| **Działa tylko ten kod** | `script-src` dopuszcza wyłącznie SHA-256 jedynego skryptu w pliku (`'wasm-unsafe-eval'` tylko dla Argon2). Bez `unsafe-inline`, bez `unsafe-eval`, bez skryptów zdalnych. `scripts/build.js` liczy ten skrót, a CI buduje plik od nowa i zawodzi, jeśli `dist/` różni się od źródeł. |
| **Brak wstrzyknięcia kodu HTML** | `require-trusted-types-for 'script'` całkowicie blokuje `innerHTML` i `eval`. Interfejs buduje elementy wyłącznie przez `textContent` (`ui/dom.js`). Tekst z sejfu nigdy nie stanie się HTML-em ani skryptem. |
| **Brak cudzego kodu w czasie działania** | Jedna dołączona biblioteka (Argon2 z hash-wasm) z udokumentowaną sumą kontrolną i krokami odtworzenia ([vendor/README.pl.md](../vendor/README.pl.md)). |
| **Nic nie jest zapisywane** | Brak `localStorage`, `sessionStorage`, IndexedDB, ciasteczek i pamięci podręcznych. Sejf istnieje wyłącznie w pamięci karty. Test sprawdza, że wszystkie te miejsca są puste. |
| **Czyszczenie po pracy** | Zamknięcie, autoblokada (5 / 15 / 30 / 60 minut, domyślnie 15, ostrzeżenie 60 s przed), zamknięcie karty i `pagehide` wywołują `session.wipe()`: stan, historia cofania, edytor, lista, drzewo i okna dialogowe są porzucane i opróżniane. |
| **Sekrety zamaskowane** | Hasła, numery kart, kody, prywatne klucze SSH i pola ukryte są zamaskowane do czasu naciśnięcia „Pokaż”. Lista nigdy nie pokazuje sekretów. Przeciąganie zapisuje w danych tekstowych tylko „zaznaczono N”. |
| **Schowek** | Kopiowanie jest jawne. Po 30 sekundach oraz przy blokadzie lub zamknięciu sejfu schowek jest nadpisywany pustym tekstem (w miarę możliwości, zob. ograniczenia). |
| **Bezpieczna obsługa wrogich plików** | Zanim cokolwiek zostanie przetworzone: plik większy niż 50 MiB jest odrzucany. Po wczytaniu `validate.js` sprawdza cały eksport (limity: 50 000 wpisów, 10 000 folderów/kolekcji, 1000 elementów na listę, głębokość zagnieżdżenia 12, 5 000 000 węzłów; typy każdego id, nazwy i pola) i odrzuca go czytelnym komunikatem, zanim sejf zostanie użyty. Parametry KDF są ograniczane tak jak w oficjalnym imporcie (np. pamięć Argon2 do 1 GiB, PBKDF2 do 2 000 000 iteracji) *przed* jakimkolwiek wyprowadzaniem klucza; ustawienia wymagające 256 MiB lub więcej (albo ponad jednej czwartej pamięci zgłaszanej przez przeglądarkę) proszą o potwierdzenie. HMAC jest sprawdzany przed odszyfrowaniem. Błędne hasło i uszkodzony plik są rozróżniane. Przetestowane oficjalnymi wektorami testowymi, fuzzingiem mutacyjnym i wrogimi plikami. |
| **Wyprowadzanie klucza z anulowaniem** | PBKDF2 / Argon2id działają w Web Workerze uruchamianym z adresu `blob:`. Polityka Trusted Types (`trusted-types ovo-kdf-worker`) przyjmuje wyłącznie adresy `blob:`, więc strona nie uruchomi żadnego innego workera. Widać postęp, Anuluj (lub Esc) zatrzymuje obliczenia natychmiast, a obliczenie trwające ponad 10 minut jest przerywane. |
| **Wynik jest sprawdzany** | Zaszyfrowany plik jest odszyfrowywany ponownie i porównywany z pamięcią, zanim zacznie się pobieranie. Nowe hasło szyfrowania wymaga 12 znaków i powtórzenia. Zapis jawnym tekstem wymaga potwierdzenia. |
| **Pomoc przeglądarki wyłączona** | Pola mają `autocomplete="off"` lub `new-password` oraz `spellcheck="false"`. Polityka `referrer` to `no-referrer`. Drukowanie jest wyłączone w CSS. |
| **Brak logów** | Kod nigdy nie zapisuje danych z sejfu w konsoli. |

## Czego nie potrafi (uczciwie)

- **Zainfekowany komputer lub przeglądarka** odczyta wszystko: złośliwe oprogramowanie, keylogger, złośliwe rozszerzenie przeglądarki z dostępem do stron `file://`, debugger. Używaj czystego profilu albo okna prywatnego z wyłączonymi rozszerzeniami, najlepiej offline.
- **JavaScript nie potrafi niezawodnie zerować pamięci.** Narzędzie nadpisuje bufory bajtów, nad którymi ma kontrolę (bajty hasła, wyprowadzone klucze, bufory odszyfrowanego tekstu), gdy tylko przestają być potrzebne, ale napisów JavaScript, sparsowanych obiektów i wewnętrznych kopii silnika nie da się wymazać. Czyszczenie porzuca referencje; odśmiecacz zwolni je później, a kopie mogą zostać w RAM lub w pliku wymiany do zamknięcia karty. Po skończeniu zamknij kartę (albo przeglądarkę).
- **Schowek** może być przechwytywany przez menedżery schowka lub synchronizowany między urządzeniami. Czyszczenie po 30 sekundach działa tylko, gdy strona ma fokus.
- **Pobrane pliki to pliki.** Zwykły JSON ląduje na dysku (a może w synchronizowanym folderze, kopiach zapasowych i historii pobierań przeglądarki). Wybieraj *Zapisz zaszyfrowany*, po imporcie usuwaj jawne pliki, opróżniaj kosz i pamiętaj, że dyski SSD mogą zachować usunięte dane.
- **Ekran i podglądanie zza pleców:** maski ukrywają sekrety tylko do naciśnięcia „Pokaż”.
- **Kopia online (GitHub Pages) wymaga większego zaufania.** Strona nie może nigdzie wysłać Twoich danych (zabrania tego CSP), ale kod pobierasz z serwera przy każdym wczytaniu, więc polegasz na hoście i połączeniu. Dla pełnego zaufania pobierz wydanie i zweryfikuj jego SHA-256 albo zbuduj plik samodzielnie. Kopia online mówi o tym na ekranie.
- **Okno O programie zawiera linki do GitHuba.** Otwierają się w nowej karcie (`rel="noopener noreferrer"`); sama strona nigdy się nie łączy.
- **Jeszcze niezweryfikowane:** zachowanie CSP i workera w Firefoksie i Safari (testy end-to-end działają tylko w Chrome), import wyniku do każdej oficjalnej aplikacji oraz zachowanie przy braku pamięci na małych urządzeniach.
- **Musisz ufać uruchamianej wersji.** Porównaj SHA-256 pliku z plikiem zbudowanym przez siebie ze źródeł (`node scripts/build.js`).
- **Siła zaszyfrowanego pliku to siła Twojego hasła i ustawień KDF.** Wybierz długie hasło; Argon2id z ustawieniami domyślnymi (lub mocniejszymi) jest lepszy niż niskie liczby iteracji PBKDF2. Eksporty tego narzędzia mają ten sam format co oficjalne aplikacje, więc są tak mocne jak ten format.

## Zgłaszanie problemów

Otwórz zgłoszenie (issue) w GitHubie, a w sprawach wrażliwych użyj prywatnej porady bezpieczeństwa (security advisory) w repozytorium. Nigdy nie dołączaj prawdziwych danych z sejfu. Używaj syntetycznych danych z `test/fixtures.js`.
