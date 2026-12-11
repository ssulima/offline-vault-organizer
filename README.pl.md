**Język: [English](README.md) · Polski**

# Offline Vault Organizer

Porządkuj i edytuj eksport menedżera haseł **całkowicie offline**, w jednym pliku HTML.
Otwórz eksport JSON, przeciągaj wpisy między folderami, edytuj dowolne pola, zapisz wynik i zaimportuj go z powrotem.

> Projekt nie jest powiązany z firmą Bitwarden, Inc. ani przez nią wspierany. „Bitwarden” jest znakiem towarowym jego właściciela i pojawia się tu wyłącznie opisowo, żeby wskazać, jaki format eksportu narzędzie czyta i zapisuje.

## Po co to powstało

Pomysł i wymagania pochodzą od [@ssulima](https://github.com/ssulima), który potrzebował wiarygodnego sposobu na uporządkowanie dużego sejfu z hasłami. Istniejące narzędzia wymagają albo połączenia z siecią, albo uruchomionego serwera, albo dostępu do działającego sejfu.
Celem jest narzędzie, które pracuje na **pliku**, na **Twoim komputerze**, i które każdy może przejrzeć w jeden wieczór.

Kod napisał asystent AI (Claude) pod kierunkiem autora. Traktuj go jak każdy cudzy kod: przeczytaj, uruchom testy, zbuduj plik sam i porównaj. Wszystko jest zaprojektowane tak, żeby to ułatwić (zob. [Sprawdź to sam](#sprawdź-to-sam)).

## Założenia projektowe

1. **Bezpieczeństwo przede wszystkim.** Brak sieci, brak zapisu danych, rygorystyczne CSP, czyszczenie danych przy zamknięciu, blokadzie i wyjściu z karty. Model zagrożeń, razem z tym, przed czym to narzędzie *nie* chroni, opisuje [docs/SECURITY.pl.md](docs/SECURITY.pl.md).
2. **Minimum zależności.** W działającej aplikacji jest jeden cudzy plik ([hash-wasm](https://github.com/Daninet/hash-wasm), tylko Argon2, MIT, dołączony do repozytorium i opatrzony sumą kontrolną). Reszta to zwykły JavaScript i WebCrypto z przeglądarki. Budowanie to jeden krótki skrypt Node bez pakietów.
3. **Czysty, łatwy do zweryfikowania kod.** Małe moduły, a każdy zaczyna się komentarzem opisującym, co robi i jakich zasad bezpieczeństwa przestrzega. Zob. [docs/ARCHITECTURE.pl.md](docs/ARCHITECTURE.pl.md).

## Co potrafi

- Otwiera **zwykłe eksporty JSON** oraz **zaszyfrowane eksporty JSON chronione hasłem** (PBKDF2-SHA256 i Argon2id), osobiste i organizacji.
- **Przeciąganie** wpisów między folderami, także kilku naraz (Ctrl/Cmd+klik, Shift+klik, pola wyboru). Foldery też można przeciągać, żeby je zagnieżdżać. Tworzenie, zmiana nazwy i usuwanie folderów (zagnieżdżenie jako `Rodzic/Dziecko`, tak jak w oficjalnych aplikacjach).
- Eksporty organizacji: przeciąganie wpisów do **kolekcji** (z przytrzymanym Alt/Option wpis jest dodawany, a nie przenoszony).
- **Edycja wszystkiego**: login, bezpieczna notatka, karta, tożsamość, klucz SSH, konto bankowe, prawo jazdy, paszport; adresy URI i reguły dopasowania, klucz TOTP, notatki, pola własne (tekst, ukryte, pole wyboru, powiązane), ulubione, ponowne pytanie o hasło główne, folder lub kolekcje, historia haseł.
- Passkeye i wszystkie pola, których narzędzie nie zna, **zostają bez zmian**.
- Cofanie (50 kroków), wyszukiwanie, filtr typów.
- Zapis jako **zwykły JSON** (z ostrzeżeniem) albo **ponowne zaszyfrowanie** wybranym hasłem w tym samym formacie, którego używają oficjalne aplikacje. Każdy zaszyfrowany plik jest przed pobraniem odszyfrowywany ponownie i porównywany z danymi w pamięci.
- Interfejs w **11 językach** (angielski, polski, niemiecki, francuski, hiszpański, włoski, portugalski, niderlandzki, ukraiński, chiński, japoński), wybierany z ustawień przeglądarki i przełączany w nagłówku.
- **Objaśnienia pojęć po ludzku** (dymki, działają też z klawiatury i dotykiem): Argon2id, PBKDF2, KDF, iteracje, pamięć, równoległość, TOTP, passkey, CSP i inne. Okno **O programie** pokazuje autora, link do repozytorium i pełny słowniczek.

### Czego nie otworzy

Zaszyfrowanych eksportów „tylko to konto”. Są szyfrowane kluczem, który nigdy nie opuszcza Twojego konta, więc żadne inne narzędzie ich nie odczyta. Wyeksportuj ponownie jako zwykły `.json` albo jako `.json` **chroniony hasłem**. CSV nie jest obsługiwany (gubi dane).

## Zrzuty ekranu

![Ekran startowy](docs/img/start-pl.png)

*Ekran startowy. Plik jest czytany wyłącznie w karcie przeglądarki.*

Sejf demonstracyjny z wymyślonymi danymi. Nic tu nie jest prawdziwe.

![Foldery po lewej, wpisy pośrodku, edytor po prawej](docs/img/main-pl.png)

*Drzewo folderów, lista wpisów i edytor. Sekrety są zamaskowane do czasu naciśnięcia „Pokaż”.*

![Trzy zaznaczone wpisy na liście, gotowe do przeciągnięcia na folder](docs/img/select-pl.png)

*Zaznacz kilka wpisów (Ctrl/Cmd+klik, Shift+klik, pola wyboru) i przeciągnij je na folder albo użyj „Przenieś do…”.*

![Okno zapisu eksportu chronionego hasłem z Argon2id](docs/img/encrypt-pl.png)

*Zapis z ponownym zaszyfrowaniem, PBKDF2 lub Argon2id. Plik jest odszyfrowywany ponownie i sprawdzany przed rozpoczęciem pobierania.*

![Dymek wyjaśniający, czym są iteracje](docs/img/explain-pl.png)

*Pojęcia techniczne tłumaczą się same: najedź myszą, przejdź do nich klawiszem Tab albo dotknij „?”. Esc zamyka dymek.*

## Jak używać

1. Pobierz `offline-vault-organizer-vX.Y.Z.html` z [najnowszego wydania](https://github.com/ssulima/offline-vault-organizer/releases/latest) i sprawdź sumę kontrolną (zob. [Wydania](#wydania-i-wersja-online)) albo zbuduj plik samodzielnie (niżej).
2. W oficjalnej aplikacji wyeksportuj sejf jako `.json` (albo `.json` chroniony hasłem).
3. Otwórz plik HTML w aktualnej przeglądarce Chrome, Edge, Firefox lub Safari. Warto wcześniej odłączyć się od sieci.
4. Otwórz eksport, uporządkuj wpisy, potem wybierz **Zapisz zaszyfrowany** (zalecane) albo **Zapisz JSON**.
5. Zaimportuj nowy plik. **Import dodaje wpisy**, więc najpierw opróżnij sejf (albo wypróbuj na koncie testowym), żeby uniknąć duplikatów, i zachowaj oryginalny eksport do czasu sprawdzenia wyniku.
6. Usuń wszystkie niezaszyfrowane eksporty i opróżnij kosz.

## Wydania i wersja online

- **Wydania.** Wypchnięcie tagu wersji (`git tag v1.0.0 && git push origin v1.0.0`; tag musi odpowiadać `version` w `package.json`) uruchamia `.github/workflows/release.yml`. Workflow uruchamia testy, buduje plik, sprawdza, że jest identyczny z zatwierdzonym `dist/`, i publikuje Release z plikiem HTML, plikiem `SHA256SUMS` oraz instrukcją weryfikacji.
- **Kopia online (GitHub Pages).** Każdy push na `main` uruchamia `.github/workflows/pages.yml`, który publikuje ten sam pojedynczy plik w gałęzi `gh-pages`. Włącz to raz w *Settings → Pages → Source: Deploy from a branch → `gh-pages` / root*. Strona pokazuje komunikat, gdy jest serwowana przez http(s): Twoje dane nigdzie nie wędrują (CSP zabrania wszelkich połączeń sieciowych i nic nie jest zapisywane), **ale dla pełnego zaufania pobierz wydanie albo zbuduj plik samodzielnie** i otwórz go z dysku. Strona hostowana wymaga zaufania do serwera i połączenia przy każdym wczytaniu, a plik zweryfikowany raz już nie.
- Oba workflowy nie używają zewnętrznych akcji, tylko git, node i narzędzia `gh` dostarczanego przez GitHub na jego maszynach, oraz mają minimalne uprawnienia (`contents: write`, potrzebne do utworzenia wydania lub aktualizacji `gh-pages`).

### Zbuduj samodzielnie

```sh
git clone https://github.com/ssulima/offline-vault-organizer && cd offline-vault-organizer
git checkout v1.0.0                       # albo dowolny sprawdzony przez Ciebie commit
node scripts/build.js                     # bez zależności; zapisuje dist/offline-vault-organizer.html
sha256sum dist/offline-vault-organizer.html   # porównaj z SHA256SUMS z wydania (build jest powtarzalny)
```

## Sprawdź to sam

```sh
git clone https://github.com/ssulima/offline-vault-organizer && cd offline-vault-organizer
npm ci                      # tylko narzędzia deweloperskie; sama aplikacja nie ma zależności
npm test                    # testy: oficjalne wektory formatu, kryptografia, limity walidacji, fuzzing, tłumaczenia, logika folderów
node scripts/build.js       # buduje dist/ od nowa; `git diff dist/` musi być puste
npm run e2e                 # uruchamia zbudowany plik w prawdziwym Chrome: przeciąganie, szyfrowanie, CSP, czyszczenie
python3 scripts/verify_export.py PLIK.json   # niezależne sprawdzenie zaszyfrowanego eksportu w Pythonie
```

Polityka bezpieczeństwa zbudowanego pliku jest znacznikiem `<meta>` na początku HTML. Zawiera skrót SHA-256 jedynego skryptu, więc przeglądarka odmówi uruchomienia czegokolwiek innego.
Dołączoną bibliotekę sprawdzisz poleceniami z [vendor/README.pl.md](vendor/README.pl.md).

## Struktura repozytorium

```
src/crypto.js        format eksportu: KDF, AES-CBC + HMAC, rozpoznawanie plików (bez DOM)
src/model.js         foldery, kolekcje, wpisy, walidacja (bez DOM i bez kryptografii)
src/kdf.js, kdf-worker.js   wyprowadzanie klucza (w Web Workerze, żeby dało się je anulować)
src/validate.js      limity rozmiaru i kontrola schematu każdego pliku przed użyciem
src/ui/*.js          moduły interfejsu (dom, dialogs, help, session, kdf-client, files, tree, list, editor, main, i18n)
src/ui/lang/         po jednym pliku na język oraz lang/glossary/ z objaśnieniami pojęć
src/style.css        style (czcionki systemowe, brak zasobów zewnętrznych)
src/index.template.html
scripts/build.js     skleja wszystko w dist/offline-vault-organizer.html
scripts/verify_export.py   niezależne sprawdzenie odszyfrowania
vendor/              Argon2 z hash-wasm (jedyny cudzy kod)
test/                testy jednostkowe, test end-to-end, syntetyczne dane, generator zrzutów (docs/img/)
docs/                ARCHITECTURE, SECURITY (wersje angielska i polska)
```

## Licencja

MIT. Zob. [LICENSE](LICENSE). hash-wasm również jest na licencji MIT ([vendor/hash-wasm.LICENSE](vendor/hash-wasm.LICENSE)).
