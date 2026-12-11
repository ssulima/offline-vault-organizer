/*
 * Module: ui/lang/glossary/fr.js  (adds to language "fr" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("fr", {
    gl_kdf: "Fonction de dérivation de clé. La recette qui transforme votre mot de passe en véritable clé de chiffrement. Elle est volontairement lente : quelqu'un qui vole le fichier ne peut tester que quelques essais par seconde.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Une méthode moderne pour transformer un mot de passe en clé de chiffrement. Chaque essai demande beaucoup de mémoire et de temps, ce qui rend le cassage avec de puissantes cartes graphiques très coûteux. Plus solide que PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Une méthode plus ancienne et très répandue qui répète un calcul un grand nombre de fois. Sûre avec un mot de passe long et beaucoup d'itérations, mais plus facile à attaquer avec du matériel spécialisé qu'Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Le nombre de répétitions du calcul. Plus d'itérations ralentissent un peu l'ouverture pour vous, et beaucoup plus la devinette du mot de passe pour un attaquant.",
    gl_iterations_name: "Itérations",
    gl_memory: "La mémoire (en Mio) qu'Argon2id utilise à chaque essai. Plus de mémoire complique fortement les attaques par matériel spécialisé, mais demande un appareil plus puissant pour ouvrir le fichier.",
    gl_memory_name: "Mémoire",
    gl_parallelism: "Le nombre de calculs exécutés en parallèle. Avec la mémoire et les itérations, il fixe le poids de la dérivation de clé. 4 est une valeur courante.",
    gl_parallelism_name: "Parallélisme",
    gl_totp: "Mot de passe à usage unique basé sur le temps : le code à six chiffres d'une application d'authentification. Ce champ contient le secret qui génère les codes. Qui le connaît peut créer vos codes, traitez-le comme un mot de passe.",
    gl_totp_name: "TOTP",
    gl_passkey: "Connexion sans mot de passe : le site garde une clé publique et votre appareil la clé privée. Cet outil conserve les passkeys telles quelles et ne peut pas les modifier.",
    gl_passkey_name: "Clé d'accès (passkey)",
    gl_csp: "Content Security Policy (politique de sécurité du contenu). Une règle intégrée à cette page qui dit au navigateur ce que la page peut faire. Ici, elle interdit toute connexion réseau et tout code autre que celui de ce fichier.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Un export chiffré avec la clé secrète de votre compte plutôt qu'avec un mot de passe que vous choisissez. Seule l'application officielle connectée à ce compte peut l'ouvrir, pas cet outil.",
    gl_accountRestricted_name: "Export lié au compte",
    gl_reprompt: "Redemande le mot de passe maître avant d'afficher ou de remplir l'élément. Utile pour les entrées très sensibles.",
    gl_reprompt_name: "Nouvelle demande du mot de passe maître",
    gl_uri: "L'adresse du site ou de l'application à laquelle l'élément appartient. Elle sert à proposer l'élément sur ce site. Le type de correspondance détermine la précision exigée.",
    gl_uri_name: "Adresse du site (URI)",
    gl_collection: "Un dossier partagé d'une organisation. Plusieurs personnes accèdent aux mêmes éléments, et un élément peut figurer dans plusieurs collections.",
    gl_collection_name: "Collection",
    helpAria: "Explication : {term}",
    glossaryTitle: "Glossaire : les termes techniques en clair",
    startNote4: "Note de sécurité : une CSP (politique de sécurité du contenu) intégrée à ce fichier interdit toute connexion réseau ; la page ne peut donc envoyer vos données nulle part.",
  });
})(globalThis);
