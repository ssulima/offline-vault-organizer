/*
 * Module: ui/lang/glossary/es.js  (adds to language "es" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("es", {
    gl_kdf: "Función de derivación de clave. La receta que convierte tu contraseña en la clave de cifrado real. Es lenta a propósito, así quien robe el archivo solo puede probar unas pocas contraseñas por segundo.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Un método moderno para convertir una contraseña en clave de cifrado. Cada intento exige mucha memoria y tiempo, por lo que descifrarla con potentes tarjetas gráficas resulta muy caro. Más robusto que PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Un método más antiguo y muy extendido que repite un cálculo muchas veces. Es seguro con una contraseña larga y muchas iteraciones, pero es más fácil de atacar con hardware especial que Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Cuántas veces se repite el cálculo. Más iteraciones hacen que abrir el archivo sea algo más lento para ti, y mucho más lento para quien intente adivinar la contraseña.",
    gl_iterations_name: "Iteraciones",
    gl_memory: "Cuánta memoria (en MiB) usa Argon2id en cada intento. Más memoria dificulta mucho los ataques con hardware especial, pero requiere un dispositivo más potente para abrir el archivo.",
    gl_memory_name: "Memoria",
    gl_parallelism: "Cuántos cálculos se ejecutan a la vez. Junto con la memoria y las iteraciones determina lo pesada que es la derivación de clave. 4 es un valor habitual.",
    gl_parallelism_name: "Paralelismo",
    gl_totp: "Contraseña de un solo uso basada en el tiempo: el código de seis dígitos de una app de autenticación. Este campo guarda el secreto que genera los códigos. Quien lo conozca puede crear tus códigos, así que trátalo como una contraseña.",
    gl_totp_name: "TOTP",
    gl_passkey: "Inicio de sesión sin contraseña: el sitio guarda una clave pública y tu dispositivo la privada. Esta herramienta conserva las passkeys tal cual y no puede editarlas.",
    gl_passkey_name: "Clave de acceso (passkey)",
    gl_csp: "Content Security Policy (política de seguridad de contenido). Una regla escrita en esta página que le dice al navegador qué puede hacer. Aquí prohíbe toda conexión de red y cualquier código distinto del de este archivo.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Una exportación cifrada con la clave secreta de tu cuenta en lugar de una contraseña que eliges. Solo la app oficial con la sesión de esa cuenta puede abrirla; esta herramienta no.",
    gl_accountRestricted_name: "Exportación ligada a la cuenta",
    gl_reprompt: "Vuelve a pedir la contraseña maestra antes de mostrar o rellenar el elemento. Útil para entradas muy sensibles.",
    gl_reprompt_name: "Volver a pedir la contraseña maestra",
    gl_uri: "La dirección del sitio web o app a la que pertenece el elemento. Se usa para sugerirlo en ese sitio. El tipo de coincidencia decide lo exacta que debe ser la dirección.",
    gl_uri_name: "Dirección web (URI)",
    gl_collection: "Una carpeta compartida de una organización. Varias personas acceden a los mismos elementos, y un elemento puede estar en varias colecciones.",
    gl_collection_name: "Colección",
    helpAria: "Explicación: {term}",
    glossaryTitle: "Glosario: términos técnicos en palabras sencillas",
    startNote4: "Nota de seguridad: una CSP (política de seguridad de contenido) integrada en este archivo prohíbe todas las conexiones de red, así que la página no puede enviar tus datos a ninguna parte.",
  });
})(globalThis);
