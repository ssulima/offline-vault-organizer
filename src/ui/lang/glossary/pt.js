/*
 * Module: ui/lang/glossary/pt.js  (adds to language "pt" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("pt", {
    gl_kdf: "Função de derivação de chave. A receita que transforma a sua palavra-passe na chave de cifragem real. É lenta de propósito, para que quem roube o ficheiro só consiga tentar poucas palavras-passe por segundo.",
    gl_kdf_name: "KDF",
    gl_argon2id: "Um método moderno para transformar uma palavra-passe em chave de cifragem. Cada tentativa exige muita memória e tempo, tornando muito caro quebrá-la com placas gráficas potentes. Mais forte do que o PBKDF2.",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "Um método mais antigo e muito difundido que repete um cálculo muitas vezes. É seguro com uma palavra-passe longa e muitas iterações, mas é mais fácil de atacar com hardware especial do que o Argon2id.",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "Quantas vezes o cálculo é repetido. Mais iterações tornam a abertura um pouco mais lenta para si e muito mais lenta para quem tenta adivinhar a palavra-passe.",
    gl_iterations_name: "Iterações",
    gl_memory: "Quanta memória (em MiB) o Argon2id usa em cada tentativa. Mais memória dificulta muito os ataques com hardware especial, mas exige um dispositivo mais potente para abrir o ficheiro.",
    gl_memory_name: "Memória",
    gl_parallelism: "Quantos cálculos correm em simultâneo. Com a memória e as iterações, define o peso da derivação de chave. 4 é um valor comum.",
    gl_parallelism_name: "Paralelismo",
    gl_totp: "Palavra-passe de uso único baseada no tempo: o código de seis dígitos de uma app de autenticação. Este campo guarda o segredo que gera os códigos. Quem o conhecer pode criar os seus códigos, por isso trate-o como uma palavra-passe.",
    gl_totp_name: "TOTP",
    gl_passkey: "Início de sessão sem palavra-passe: o site guarda uma chave pública e o seu dispositivo a privada. Esta ferramenta mantém as passkeys inalteradas e não as pode editar.",
    gl_passkey_name: "Chave de acesso (passkey)",
    gl_csp: "Content Security Policy (política de segurança de conteúdo). Uma regra escrita nesta página que diz ao navegador o que a página pode fazer. Aqui proíbe qualquer ligação de rede e qualquer código além do deste ficheiro.",
    gl_csp_name: "CSP",
    gl_accountRestricted: "Uma exportação cifrada com a chave secreta da sua conta em vez de uma palavra-passe que escolhe. Só a app oficial com sessão nessa conta a pode abrir; esta ferramenta não.",
    gl_accountRestricted_name: "Exportação ligada à conta",
    gl_reprompt: "Pede de novo a palavra-passe mestra antes de mostrar ou preencher o item. Útil para entradas muito sensíveis.",
    gl_reprompt_name: "Pedir de novo a palavra-passe mestra",
    gl_uri: "O endereço do site ou app a que o item pertence. Serve para sugerir o item nesse site. O tipo de correspondência define o rigor com que o endereço tem de coincidir.",
    gl_uri_name: "Endereço do site (URI)",
    gl_collection: "Uma pasta partilhada de uma organização. Várias pessoas acedem aos mesmos itens e um item pode estar em várias coleções.",
    gl_collection_name: "Coleção",
    helpAria: "Explicação: {term}",
    glossaryTitle: "Glossário: termos técnicos em palavras simples",
    startNote4: "Nota de segurança: uma CSP (política de segurança de conteúdo) integrada neste ficheiro proíbe todas as ligações de rede, por isso a página não pode enviar os seus dados para lado nenhum.",
  });
})(globalThis);
