/*
 * Module: ui/lang/glossary/nl.js  (adds to language "nl" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("nl", {
    gl_kdf: "Sleutelafleidingsfunctie. Het recept dat je wachtwoord omzet in de echte versleutelingssleutel. Het is met opzet traag, zodat iemand die het bestand steelt maar een paar pogingen per seconde kan doen.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Een moderne manier om van een wachtwoord een sleutel te maken. Elke poging kost veel geheugen en tijd, dus kraken met krachtige videokaarten is erg duur. Sterker dan PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Een oudere, veelgebruikte methode die een berekening heel vaak herhaalt. Veilig met een lang wachtwoord en veel iteraties, maar met speciale hardware makkelijker aan te vallen dan Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Hoe vaak de berekening wordt herhaald. Meer iteraties maken openen iets trager voor jou, en veel trager voor wie het wachtwoord probeert te raden.",
    gl_iterations_name: "Iteraties",
    gl_memory: "Hoeveel geheugen (in MiB) Argon2id per poging gebruikt. Meer geheugen maakt aanvallen met speciale hardware veel moeilijker, maar vraagt een krachtiger apparaat om het bestand te openen.",
    gl_memory_name: "Geheugen",
    gl_parallelism: "Hoeveel berekeningen tegelijk draaien. Samen met geheugen en iteraties bepaalt dit hoe zwaar de sleutelafleiding is. 4 is een gangbare waarde.",
    gl_parallelism_name: "Parallellisme",
    gl_totp: "Tijdgebaseerd eenmalig wachtwoord: de zescijferige code uit een authenticator-app. Dit veld bevat het geheim waarmee de codes worden gemaakt. Wie het kent, kan jouw codes maken, dus behandel het als een wachtwoord.",
    gl_totp_name: "TOTP",
    gl_passkey: "Inloggen zonder wachtwoord: de website bewaart een publieke sleutel en jouw apparaat de privésleutel. Deze tool laat passkeys ongewijzigd en kan ze niet bewerken.",
    gl_passkey_name: "Passkey",
    gl_csp: "Content Security Policy. Een regel in deze pagina die de browser vertelt wat de pagina mag doen. Hier verbiedt hij elke netwerkverbinding en alle andere code dan die in dit bestand.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Een export die is versleuteld met de geheime sleutel van je account in plaats van met een wachtwoord dat je zelf kiest. Alleen de officiële app die bij dat account is ingelogd kan hem openen, deze tool niet.",
    gl_accountRestricted_name: "Accountgebonden export",
    gl_reprompt: "Vraagt opnieuw om het hoofdwachtwoord voordat het item wordt getoond of ingevuld. Handig voor erg gevoelige items.",
    gl_reprompt_name: "Hoofdwachtwoord opnieuw vragen",
    gl_uri: "Het adres van de website of app waar het item bij hoort. Het wordt gebruikt om het item op die site voor te stellen. Het matchtype bepaalt hoe precies het adres moet passen.",
    gl_uri_name: "Webadres (URI)",
    gl_collection: "Een gedeelde map van een organisatie. Meerdere mensen hebben toegang tot dezelfde items en een item kan in meerdere collecties zitten.",
    gl_collection_name: "Collectie",
    helpAria: "Uitleg: {term}",
    glossaryTitle: "Woordenlijst: vakjargon in gewone taal",
    startNote4: "Beveiligingsnotitie: een in dit bestand ingebouwde CSP (content security policy) verbiedt alle netwerkverbindingen, dus de pagina kan je gegevens nergens naartoe sturen.",
  });
})(globalThis);
