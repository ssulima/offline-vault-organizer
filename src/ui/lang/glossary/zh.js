/*
 * Module: ui/lang/glossary/zh.js  (adds to language "zh" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("zh", {
    gl_kdf: "密钥派生函数。把你的密码变成真正加密密钥的“配方”。它故意很慢，所以偷到文件的人每秒只能尝试很少几次猜测。",
    gl_kdf_name: "KDF",
    gl_argon2id: "一种现代的把密码变成加密密钥的方法。每次尝试都需要大量内存和时间，因此用高性能显卡破解的成本非常高。比 PBKDF2 更强。",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "一种较老但应用广泛的方法，通过把计算重复很多次来生成密钥。密码够长、迭代次数够多时是安全的，但比 Argon2id 更容易被专用硬件攻击。",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "计算重复的次数。迭代次数越多，你打开文件会稍慢一点，而猜密码的人会慢得多。",
    gl_iterations_name: "迭代次数",
    gl_memory: "Argon2id 每次尝试使用的内存（单位 MiB）。内存越大，专用硬件的攻击越困难，但打开文件需要性能更好的设备。",
    gl_memory_name: "内存",
    gl_parallelism: "同时进行的计算数量。它与内存、迭代次数一起决定密钥派生有多“重”。常用值是 4。",
    gl_parallelism_name: "并行度",
    gl_totp: "基于时间的一次性密码：身份验证器应用里的六位数代码。此字段保存生成这些代码的密钥。知道它的人就能生成你的验证码，请像对待密码一样保管。",
    gl_totp_name: "TOTP",
    gl_passkey: "无密码登录：网站保存公钥，你的设备保管私钥。本工具会原样保留通行密钥，无法编辑它们。",
    gl_passkey_name: "通行密钥（passkey）",
    gl_csp: "内容安全策略（Content Security Policy）。写在本页面中的一条规则，告诉浏览器页面可以做什么。这里它禁止一切网络连接，也禁止运行本文件之外的任何代码。",
    gl_csp_name: "CSP",
    gl_accountRestricted: "用你账户的私密密钥而不是你自己设置的密码加密的导出文件。只有登录该账户的官方应用才能打开，本工具无法打开。",
    gl_accountRestricted_name: "账户限定导出",
    gl_reprompt: "在显示或填充该项目之前再次询问主密码。适合非常敏感的条目。",
    gl_reprompt_name: "再次询问主密码",
    gl_uri: "该项目所属网站或应用的地址，用于在该网站上推荐此项目。匹配类型决定地址需要多精确地匹配。",
    gl_uri_name: "网站地址（URI）",
    gl_collection: "组织的共享文件夹。多人可以访问相同的项目，一个项目也可以属于多个集合。",
    gl_collection_name: "集合",
    helpAria: "说明：{term}",
    glossaryTitle: "术语表：用大白话解释专业词汇",
    startNote4: "安全说明：本文件内置的 CSP（内容安全策略）禁止所有网络连接，因此页面无法把你的数据发送到任何地方。",
  });
})(globalThis);
