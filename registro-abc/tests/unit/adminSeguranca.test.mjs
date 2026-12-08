// Verificações estáticas de segurança no código-fonte (src/) e na configuração.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const lerTodos = (pasta) => readdirSync(pasta).flatMap((n) => {
  const c = join(pasta, n);
  return statSync(c).isDirectory() ? lerTodos(c) : /\.(jsx?|mjs)$/.test(n) ? [c] : [];
});
const arquivos = lerTodos(join(raiz, "src")).map((c) => ({ nome: relative(raiz, c), texto: readFileSync(c, "utf8") }));
const semComentarios = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test("nenhum cadastro público de usuários (signUp) no código", () => {
  for (const a of arquivos) assert.doesNotMatch(semComentarios(a.texto), /signUp|signInAnonymously|signInWithOtp|signInWithOAuth/, a.nome);
});

test("service_role / secret key só aparecem na proteção que as recusa", () => {
  for (const a of arquivos.filter((x) => !x.nome.endsWith("seguranca.js"))) {
    assert.doesNotMatch(semComentarios(a.texto), /service_role|sb_secret_|SERVICE_ROLE/, a.nome);
  }
});

test("nenhum console.* no código do app", () => {
  for (const a of arquivos) assert.doesNotMatch(semComentarios(a.texto), /console\./, a.nome);
});

test("consultas: token_hash e select('*') nunca são pedidos", () => {
  const api = semComentarios(readFileSync(join(raiz, "src/services/adminApi.js"), "utf8"));
  assert.doesNotMatch(api, /token_hash/);
  for (const m of api.matchAll(/\.select\(\s*([^)]*)\)/g)) assert.doesNotMatch(m[1], /\*/, m[0]);
  for (const m of api.matchAll(/const COLUNAS_\w+ = "([^"]*)"/g)) assert.doesNotMatch(m[1], /\*|token_hash/);
});

test("a tela do admin não grava nada no navegador (o código do link fica só na memória)", () => {
  for (const a of arquivos.filter((x) => x.nome.includes("features/admin"))) {
    assert.doesNotMatch(semComentarios(a.texto), /localStorage|sessionStorage|indexedDB|document\.cookie/, a.nome);
  }
});

test("a sessão do admin usa armazenamento próprio (sessionStorage) e chave própria", () => {
  const t = readFileSync(join(raiz, "src/services/supabaseAdmin.js"), "utf8");
  assert.match(t, /sessionStorage/);
  assert.match(t, /storageKey: CHAVE_SESSAO_ADMIN/);
  assert.match(t, /detectSessionInUrl: false/);
  assert.doesNotMatch(semComentarios(t), /localStorage/);
});

test("o cliente das famílias continua sem sessão (fluxo inalterado)", () => {
  const t = readFileSync(join(raiz, "src/services/supabaseClient.js"), "utf8");
  assert.match(t, /persistSession: false/);
  assert.match(t, /autoRefreshToken: false/);
});

test("o cliente do admin só é criado sob demanda (não existe em tempo de importação)", () => {
  const t = semComentarios(readFileSync(join(raiz, "src/services/supabaseAdmin.js"), "utf8"));
  assert.doesNotMatch(t, /export const \w+ = createClient/);
  assert.match(t, /function obterClienteAdmin/);
});

test("senha não é armazenada nem registrada: sem uso em storage, logs ou estado global", () => {
  const login = semComentarios(readFileSync(join(raiz, "src/features/admin/LoginAdmin.jsx"), "utf8"));
  assert.doesNotMatch(login, /localStorage|sessionStorage|console/);
  assert.match(login, /setSenha\(""\)/);
});

test(".env.example não contém valores (nenhum segredo)", () => {
  const linhas = readFileSync(join(raiz, ".env.example"), "utf8").split("\n").filter((l) => /^[A-Z_]+=/.test(l));
  assert.ok(linhas.length >= 3);
  for (const l of linhas) assert.match(l, /^[A-Z_]+=$/, "variável com valor preenchido: " + l.split("=")[0]);
});

test("as variáveis VITE_ não incluem nada com cara de segredo", () => {
  const t = readFileSync(join(raiz, ".env.example"), "utf8");
  assert.doesNotMatch(t, /^VITE_.*(SECRET|SERVICE|PASSWORD|SENHA)/im);
});

test("as migrações SQL não foram alteradas por esta funcionalidade (cinco arquivos originais)", () => {
  const nomes = readdirSync(join(raiz, "supabase/migrations")).sort();
  assert.deepEqual(nomes.map((n) => n.replace(/^\d+_/, "")), ["tabelas.sql", "funcoes_internas.sql", "funcoes_familia.sql", "funcoes_admin.sql", "politicas_rls.sql"]);
});
