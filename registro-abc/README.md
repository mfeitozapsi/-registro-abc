# Registro ABC

Aplicativo web responsivo (prioridade: smartphones) para pais e responsáveis
registrarem situações do cotidiano, em quatro partes: **Antecedente**,
**Comportamento**, **Intervenção** e **Consequência imediata**.

> **Situação atual:** formulário de registro em 5 etapas com ajuda contextual,
> tela de revisão, acesso das famílias por link exclusivo e salvamento real no
> Supabase, consulta ao histórico de registros e painel do psicólogo. Ainda não há
> exportação.

## Tecnologias

- **React 18**: interface organizada em componentes reutilizáveis.
- **Vite 5**: ambiente de desenvolvimento rápido e build simples.
- CSS puro com variáveis (sem frameworks): fácil de ler e alterar.

## Como executar

Requisito: [Node.js](https://nodejs.org) versão 18 ou superior.

```bash
npm install     # instala as dependências (uma vez)
npm run dev     # inicia em http://localhost:5173
```

Para ver no celular durante o desenvolvimento, conecte-o à mesma rede Wi-Fi
e abra o endereço "Network" exibido no terminal.

Outros comandos:

```bash
npm run build     # gera a versão final na pasta dist/
npm run preview   # testa a versão final localmente
```

## Estrutura

```
registro-abc/
├── brand-originals/      PNGs originais da marca (intactos, fora do app)
├── public/favicon.png
├── scripts/verificar-conexao.mjs   teste de conexão com o Supabase
├── tests/                testes unitários (unit/) e de interface (e2e/)
├── .env.example          modelo das variáveis de ambiente
├── supabase/             banco de dados: migrações SQL, testes e instruções (ver supabase/README.md)
├── src/
│   ├── assets/brand/     logotipos redimensionados usados pelo app
│   ├── components/
│   │   ├── brand/        BrandSignature (logotipo)
│   │   ├── help/         HelpButton (botão "?" e janela de ajuda)
│   │   ├── layout/       AppLayout (cabeçalho, conteúdo, rodapé)
│   │   └── ui/           Button, Card, TextInput, TextArea, Modal, ConfirmDialog
│   ├── config/app.js     nome, textos e os 4 componentes do registro
│   ├── features/
│   │   └── registros/    formulário em 5 etapas (RegistroForm, RegistroRevisao, steps.js)
│   ├── pages/Home.jsx    tela inicial
│   ├── services/         conexão com o Supabase (supabaseClient, familiaApi, seguranca)
│   │   (features/acesso: link e validação | features/historico: histórico | features/admin: painel)
│   └── styles/           tokens.css (paleta) e base.css
└── index.html
```

## Identidade visual

- A paleta oficial está **somente** em `src/styles/tokens.css`. Os
  componentes usam nomes de função (`--fundo`, `--acao`, `--texto`...), então
  mudar a aparência é mudar um único arquivo.
- Não adicionar outras cores.
- O logotipo aparece apenas na tela inicial, como assinatura discreta
  (`BrandSignature`). Use a versão marrom em fundo claro e a versão clara
  (`tone="dark"`) apenas em fundo escuro. Não recolorir, recortar nem distorcer.

## Banco de dados e conexão com o Supabase

A estrutura do banco está em `supabase/` (ver `supabase/README.md`) e já foi
executada no projeto Supabase. O app usa `src/services/` para conversar com ele.

**Configuração (uma vez):**
1. `cp .env.example .env.local`
2. Preencha `VITE_SUPABASE_URL` (Project Settings > API) e
   `VITE_SUPABASE_PUBLISHABLE_KEY` (a chave **pública**: publishable ou anon).
3. `npm install`

**Nunca** coloque a chave secreta (`sb_secret_...`) ou `service_role` no `.env`:
tudo que começa com `VITE_` fica visível no navegador. O app e o script de teste
recusam chaves secretas.

**Testar a conexão (sem dados de famílias):** `npm run verificar:supabase`.
Resultado esperado: `✓ Conexão OK. O servidor respondeu "link_invalido"...`.
(O teste grava uma tentativa falha inofensiva; para apagá-la, no SQL Editor:
`delete from abc_interno.tentativas_falhas;`)

## Acesso das famílias e salvamento

- Cada família recebe um link no formato `https://SEU-SITE/#/f/<código>`.
  O código fica depois do `#` (não é enviado ao servidor do site), é guardado no
  aparelho para a família voltar ao app e é apagado da barra de endereço.
- Ao abrir o app, o código é validado (`familia_validar_acesso`). Se for inválido,
  revogado ou estiver bloqueado, o formulário não é liberado e uma mensagem
  simples é exibida. Sem link, o app orienta a abrir o link recebido.
- "Salvar registro" grava no Supabase (`familia_criar_registro`). A tela de
  conclusão só aparece depois da confirmação do servidor. Se falhar, os dados
  continuam na tela e é possível tentar de novo. Toques repetidos não duplicam o envio.
- O código de acesso é uma credencial privada: nunca é exibido, registrado em
  console ou incluído em mensagens de erro.
- Atenção: em aparelho **compartilhado**, quem abrir o app nele terá o acesso da
  família. Para encerrar um acesso, o psicólogo revoga/substitui o link.

## Histórico de registros

"Consultar histórico" (tela inicial) lista os registros da família, do mais recente
para o mais antigo, com data e horário no fuso do aparelho e um resumo de até 100
caracteres do comportamento. Tocar em um registro abre o detalhe, que exibe os
quatro campos **exatamente como foram enviados** (sem cortar, corrigir ou
reformatar). "Carregar mais registros" busca as páginas seguintes (50 por vez).

- Usa apenas `familia_listar_registros` (via `src/services/familiaApi.js`); o
  servidor identifica a família pelo código de acesso. Somente leitura.
- Os registros ficam só na memória da tela; nada é gravado no aparelho.
- Código em `src/features/historico/`.

## Painel do psicólogo (`#/admin`)

Área administrativa em `https://SEU-SITE/#/admin` (as famílias usam `#/f/<código>`).

- **Login:** e-mail e senha (Supabase Auth). Não há cadastro público: a conta é criada
  por você no painel do Supabase (`supabase/manual/criar_admin.sql`).
- **Permissão:** conferida **no servidor** (RPC `eh_admin`, políticas RLS e funções
  `admin_*`). Contas comuns não veem nada, mesmo ignorando a interface.
- **Sessão:** guardada em `sessionStorage` (própria do painel), com chave
  `registro-abc-admin-auth`. Sobrevive a recarregar a página e é apagada ao fechar a
  aba. O cliente do painel é separado do cliente das famílias, que continua sem sessão.
- **O que faz:** lista famílias (apelido, cadastro, ativa/inativa, situação do link e
  último uso); cadastra família; substitui e revoga links; ativa e desativa famílias.
- **Link de acesso:** exibido **uma única vez** (o banco só guarda o hash). Fica só na
  memória da janela: não vai para localStorage, sessionStorage nem logs.
- **Nunca** consulta `token_hash`. Não usa `service_role`.

**Configuração necessária** (além das variáveis do Supabase):
1. `VITE_URL_PUBLICA_APP` = endereço de **produção** do app (ex.: `https://registro-abc.vercel.app`).
   Os links das famílias são montados com ele, nunca com o endereço da página aberta.
   Na **Vercel**, defina o mesmo valor em *Production*, *Preview* e *Development*.
2. No Supabase, em Authentication, mantenha **desativado** o cadastro público de usuários.
3. Crie o usuário administrador e execute `supabase/manual/criar_admin.sql`.
4. Recomendado: ativar a verificação em dois passos e, depois, `supabase/opcional/exigir_mfa_admin.sql`.

## Testes

```bash
npm test            # 80 testes unitários (sem rede, sem dependências extras)
npm run test:e2e    # 64 testes de interface em navegador real (Chromium)
```
Os testes de interface precisam de `npm install` e de
`npx playwright install chromium`. Todos usam um Supabase **falso** e códigos
**fictícios**: nenhum dado real e nenhuma chamada ao seu projeto.

## Próximas etapas (não iniciadas)

Telas de registro, histórico, exportação, contas de usuário, separação por
família e banco de dados.
