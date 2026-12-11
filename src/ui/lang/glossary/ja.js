/*
 * Module: ui/lang/glossary/ja.js  (adds to language "ja" in Ovo.i18n)
 *
 * Plain-language explanations of technical terms (gl_<id>) and their display names (gl_<id>_name),
 * shown as tooltips and in the About dialog by ui/help.js. Same keys in every language; keep {placeholders}.
 */
(function (root) {
  "use strict";
  root.Ovo.i18n.register("ja", {
    gl_kdf: "鍵導出関数。パスワードを本物の暗号鍵に変える「レシピ」です。わざと遅く作られているため、ファイルを盗んだ人でも1秒間に数回しか試せません。",
    gl_kdf_name: "KDF",
    gl_argon2id: "パスワードを暗号鍵に変える現代的な方法です。1回の試行ごとに多くのメモリと時間が必要なので、高性能なグラフィックカードで解読するにも非常に費用がかかります。PBKDF2より強力です。",
    gl_argon2id_name: "Argon2id",
    gl_pbkdf2: "計算を何度も繰り返してパスワードを鍵に変える、古くから広く使われている方法です。長いパスワードと多くの反復なら安全ですが、専用ハードウェアによる攻撃はArgon2idより容易です。",
    gl_pbkdf2_name: "PBKDF2",
    gl_iterations: "計算を繰り返す回数です。回数が多いほど、あなたがファイルを開く時間は少し長くなり、パスワードを推測する側はずっと遅くなります。",
    gl_iterations_name: "反復回数",
    gl_memory: "Argon2idが1回の試行で使うメモリ量（MiB）です。多いほど専用ハードウェアによる攻撃が難しくなりますが、ファイルを開くには高性能な端末が必要です。",
    gl_memory_name: "メモリ",
    gl_parallelism: "同時に実行する計算の数です。メモリや反復回数とともに、鍵導出の重さを決めます。一般的な値は4です。",
    gl_parallelism_name: "並列度",
    gl_totp: "時間ベースのワンタイムパスワード。認証アプリに表示される6桁のコードです。この欄にはコードを生成する秘密情報が入っています。知っている人は誰でもコードを作れるので、パスワードと同様に扱ってください。",
    gl_totp_name: "TOTP",
    gl_passkey: "パスワードなしのサインイン方法です。サイトが公開鍵を保管し、あなたの端末が秘密鍵を保管します。このツールはパスキーをそのまま保持し、編集はできません。",
    gl_passkey_name: "パスキー（passkey）",
    gl_csp: "コンテンツセキュリティポリシー（Content Security Policy）。このページに書き込まれた、ページに許可する動作をブラウザに伝えるルールです。ここでは、すべてのネットワーク接続と、このファイル以外のコードの実行を禁止しています。",
    gl_csp_name: "CSP",
    gl_accountRestricted: "自分で決めたパスワードではなく、アカウントの秘密鍵で暗号化されたエクスポートです。そのアカウントにサインインした公式アプリだけが開け、このツールでは開けません。",
    gl_accountRestricted_name: "アカウント限定のエクスポート",
    gl_reprompt: "項目を表示または入力する前に、もう一度マスターパスワードを求めます。非常に重要な項目に便利です。",
    gl_reprompt_name: "マスターパスワードの再入力",
    gl_uri: "項目が属するサイトやアプリのアドレスです。そのサイトで項目を提案するために使われます。一致の種類で、どれだけ厳密に一致させるかが決まります。",
    gl_uri_name: "サイトのアドレス（URI）",
    gl_collection: "組織の共有フォルダです。複数の人が同じ項目を利用でき、1つの項目を複数のコレクションに入れることもできます。",
    gl_collection_name: "コレクション",
    helpAria: "説明：{term}",
    glossaryTitle: "用語集：専門用語をやさしく解説",
    startNote4: "セキュリティに関する注記：このファイルに組み込まれたCSP（コンテンツセキュリティポリシー）がすべてのネットワーク接続を禁止しているため、ページがあなたのデータをどこかへ送ることはできません。",
  });
})(globalThis);
