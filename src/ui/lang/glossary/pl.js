/*
 * Module: ui/lang/glossary/pl.js  (adds to language "pl" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("pl", {
    gl_kdf: "Funkcja wyprowadzania klucza. Przepis, który zamienia Twoje hasło w prawdziwy klucz szyfrujący. Jest celowo wolna, więc ktoś, kto wykradnie plik, może sprawdzić tylko kilka haseł na sekundę.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Nowoczesny sposób zamiany hasła w klucz szyfrujący. Każda próba zużywa dużo pamięci i czasu, więc łamanie hasła na mocnych kartach graficznych jest bardzo drogie. Silniejszy niż PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Starszy, szeroko wspierany sposób zamiany hasła w klucz przez wielokrotne powtarzanie obliczeń. Jest bezpieczny przy długim haśle i wielu iteracjach, ale łatwiej go atakować specjalnym sprzętem niż Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Ile razy powtarzane jest obliczenie. Więcej iteracji to nieco wolniejsze otwieranie pliku dla Ciebie i dużo wolniejsze zgadywanie hasła dla atakującego.",
    gl_iterations_name: "Iteracje",
    gl_memory: "Ile pamięci (w MiB) Argon2id zużywa na każdą próbę. Więcej pamięci bardzo utrudnia ataki specjalnym sprzętem, ale do otwarcia pliku potrzeba mocniejszego urządzenia.",
    gl_memory_name: "Pamięć",
    gl_parallelism: "Ile obliczeń działa równolegle. Razem z pamięcią i iteracjami określa, jak ciężkie jest wyprowadzanie klucza. Typowa wartość to 4.",
    gl_parallelism_name: "Równoległość",
    gl_totp: "Jednorazowe hasło oparte na czasie: sześciocyfrowy kod z aplikacji uwierzytelniającej. To pole zawiera sekret, który te kody generuje. Kto go zna, może tworzyć Twoje kody, więc traktuj go jak hasło.",
    gl_totp_name: "TOTP",
    gl_passkey: "Logowanie bez hasła: serwis zapisuje klucz publiczny, a Twoje urządzenie trzyma klucz prywatny. To narzędzie zachowuje passkeys bez zmian i nie potrafi ich edytować.",
    gl_passkey_name: "Klucz dostępu (passkey)",
    gl_csp: "Content Security Policy, czyli polityka bezpieczeństwa treści. Reguła zapisana w tej stronie, która mówi przeglądarce, na co strona może sobie pozwolić. Tutaj zabrania każdego połączenia sieciowego i uruchamiania innego kodu niż ten z tego pliku.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Eksport zaszyfrowany tajnym kluczem Twojego konta, a nie hasłem, które wybierasz. Otworzy go tylko oficjalna aplikacja zalogowana na to konto, więc to narzędzie nie może.",
    gl_accountRestricted_name: "Eksport powiązany z kontem",
    gl_reprompt: "Ponownie pyta o hasło główne, zanim wpis zostanie pokazany lub wypełniony. Przydatne przy bardzo wrażliwych wpisach.",
    gl_reprompt_name: "Ponowne pytanie o hasło główne",
    gl_uri: "Adres strony lub aplikacji, do której należy wpis. Służy do podpowiadania wpisu na tej stronie. Typ dopasowania określa, jak dokładnie adres musi pasować.",
    gl_uri_name: "Adres strony (URI)",
    gl_collection: "Wspólny folder organizacji. Kilka osób ma dostęp do tych samych wpisów, a jeden wpis może należeć do wielu kolekcji.",
    gl_collection_name: "Kolekcja",
    helpAria: "Objaśnienie: {term}",
    glossaryTitle: "Słowniczek: pojęcia techniczne po ludzku",
    startNote4: "Uwaga o bezpieczeństwie: wbudowany w ten plik CSP (polityka bezpieczeństwa treści) zabrania wszystkich połączeń sieciowych, więc strona nie może nigdzie wysłać Twoich danych.",
  });
})(globalThis);
