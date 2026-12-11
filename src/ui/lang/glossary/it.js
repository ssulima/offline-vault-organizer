/*
 * Module: ui/lang/glossary/it.js  (adds to language "it" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("it", {
    gl_kdf: "Funzione di derivazione della chiave. La ricetta che trasforma la tua password nella vera chiave di cifratura. È lenta di proposito, così chi ruba il file può provare solo pochi tentativi al secondo.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Un metodo moderno per trasformare una password in chiave di cifratura. Ogni tentativo richiede molta memoria e tempo, quindi violarla con potenti schede grafiche costa moltissimo. Più robusto di PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Un metodo più vecchio e molto diffuso che ripete un calcolo moltissime volte. È sicuro con una password lunga e molte iterazioni, ma è più facile da attaccare con hardware speciale rispetto ad Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Quante volte viene ripetuto il calcolo. Più iterazioni rendono l'apertura un po' più lenta per te e molto più lenta per chi prova a indovinare la password.",
    gl_iterations_name: "Iterazioni",
    gl_memory: "Quanta memoria (in MiB) usa Argon2id a ogni tentativo. Più memoria rende molto più difficili gli attacchi con hardware speciale, ma serve un dispositivo più potente per aprire il file.",
    gl_memory_name: "Memoria",
    gl_parallelism: "Quanti calcoli vengono eseguiti in parallelo. Insieme a memoria e iterazioni stabilisce quanto è pesante la derivazione della chiave. 4 è un valore comune.",
    gl_parallelism_name: "Parallelismo",
    gl_totp: "Password monouso basata sul tempo: il codice a sei cifre di un'app di autenticazione. Questo campo contiene il segreto che genera i codici. Chi lo conosce può creare i tuoi codici, quindi trattalo come una password.",
    gl_totp_name: "TOTP",
    gl_passkey: "Accesso senza password: il sito conserva una chiave pubblica e il tuo dispositivo quella privata. Questo strumento conserva le passkey invariate e non può modificarle.",
    gl_passkey_name: "Chiave di accesso (passkey)",
    gl_csp: "Content Security Policy (politica di sicurezza dei contenuti). Una regola scritta in questa pagina che dice al browser cosa può fare la pagina. Qui vieta ogni connessione di rete e qualsiasi codice diverso da quello di questo file.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Un'esportazione cifrata con la chiave segreta del tuo account invece che con una password scelta da te. Solo l'app ufficiale collegata a quell'account può aprirla, questo strumento no.",
    gl_accountRestricted_name: "Esportazione legata all'account",
    gl_reprompt: "Richiede di nuovo la password principale prima di mostrare o compilare l'elemento. Utile per voci molto sensibili.",
    gl_reprompt_name: "Richiedi di nuovo la password principale",
    gl_uri: "L'indirizzo del sito o dell'app a cui appartiene l'elemento. Serve a suggerirlo su quel sito. Il tipo di corrispondenza decide quanto l'indirizzo deve combaciare.",
    gl_uri_name: "Indirizzo del sito (URI)",
    gl_collection: "Una cartella condivisa di un'organizzazione. Più persone accedono agli stessi elementi e un elemento può stare in più raccolte.",
    gl_collection_name: "Raccolta",
    helpAria: "Spiegazione: {term}",
    glossaryTitle: "Glossario: i termini tecnici in parole semplici",
    startNote4: "Nota di sicurezza: una CSP (politica di sicurezza dei contenuti) integrata in questo file vieta tutte le connessioni di rete, quindi la pagina non può inviare i tuoi dati da nessuna parte.",
  });
})(globalThis);
