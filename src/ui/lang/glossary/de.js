/*
 * Module: ui/lang/glossary/de.js  (adds to language "de" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("de", {
    gl_kdf: "Schlüsselableitungsfunktion. Das Rezept, das aus Ihrem Passwort den eigentlichen Verschlüsselungsschlüssel macht. Sie ist absichtlich langsam, sodass jemand, der die Datei stiehlt, nur wenige Versuche pro Sekunde machen kann.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Ein modernes Verfahren, um aus einem Passwort einen Schlüssel zu machen. Jeder Versuch braucht viel Speicher und Zeit, daher ist das Knacken mit leistungsstarken Grafikkarten sehr teuer. Stärker als PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Ein älteres, weit verbreitetes Verfahren, das eine Berechnung sehr oft wiederholt. Mit langem Passwort und vielen Iterationen sicher, aber mit Spezialhardware leichter anzugreifen als Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Wie oft die Berechnung wiederholt wird. Mehr Iterationen machen das Öffnen für Sie etwas langsamer und das Erraten des Passworts für Angreifer viel langsamer.",
    gl_iterations_name: "Iterationen",
    gl_memory: "Wie viel Speicher (in MiB) Argon2id pro Versuch nutzt. Mehr Speicher erschwert Angriffe mit Spezialhardware stark, erfordert aber ein leistungsfähigeres Gerät zum Öffnen.",
    gl_memory_name: "Speicher",
    gl_parallelism: "Wie viele Berechnungen gleichzeitig laufen. Zusammen mit Speicher und Iterationen bestimmt das den Aufwand der Schlüsselableitung. 4 ist ein üblicher Wert.",
    gl_parallelism_name: "Parallelität",
    gl_totp: "Zeitbasiertes Einmalpasswort: der sechsstellige Code aus einer Authenticator-App. Dieses Feld enthält das Geheimnis, das die Codes erzeugt. Wer es kennt, kann Ihre Codes erzeugen – behandeln Sie es wie ein Passwort.",
    gl_totp_name: "TOTP",
    gl_passkey: "Anmeldung ohne Passwort: Die Website speichert einen öffentlichen Schlüssel, Ihr Gerät den privaten. Dieses Werkzeug behält Passkeys unverändert und kann sie nicht bearbeiten.",
    gl_passkey_name: "Passkey",
    gl_csp: "Content Security Policy. Eine in diese Seite geschriebene Regel, die dem Browser sagt, was die Seite darf. Hier verbietet sie jede Netzwerkverbindung und jeden anderen Code als den dieser Datei.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Ein Export, der mit dem geheimen Schlüssel Ihres Kontos statt mit einem selbst gewählten Passwort verschlüsselt ist. Nur die offizielle App, die bei diesem Konto angemeldet ist, kann ihn öffnen, dieses Werkzeug nicht.",
    gl_accountRestricted_name: "Kontogebundener Export",
    gl_reprompt: "Fragt erneut nach dem Master-Passwort, bevor der Eintrag angezeigt oder ausgefüllt wird. Nützlich für sehr sensible Einträge.",
    gl_reprompt_name: "Erneute Master-Passwort-Abfrage",
    gl_uri: "Die Adresse der Website oder App, zu der der Eintrag gehört. Damit wird der Eintrag auf dieser Seite vorgeschlagen. Die Übereinstimmungsart legt fest, wie genau die Adresse passen muss.",
    gl_uri_name: "Webadresse (URI)",
    gl_collection: "Ein gemeinsamer Ordner einer Organisation. Mehrere Personen erreichen dieselben Einträge, und ein Eintrag kann in mehreren Sammlungen liegen.",
    gl_collection_name: "Sammlung",
    helpAria: "Erklärung: {term}",
    glossaryTitle: "Glossar: Fachbegriffe in einfachen Worten",
    startNote4: "Sicherheitshinweis: Eine in diese Datei eingebaute CSP (Content Security Policy) verbietet alle Netzwerkverbindungen, die Seite kann Ihre Daten also nirgendwohin senden.",
  });
})(globalThis);
