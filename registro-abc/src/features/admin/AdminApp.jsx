import { useCallback, useEffect, useRef, useState } from "react";
import AppLayout from "../../components/layout/AppLayout.jsx";
import Button from "../../components/ui/Button.jsx";
import LoginAdmin from "./LoginAdmin.jsx";
import PainelAdmin from "./PainelAdmin.jsx";
import { adminConfigurado } from "../../services/supabaseAdmin.js";
import { aoEncerrarSessao, ehAdmin, entrar, sair, verificarSessao } from "../../services/adminApi.js";
import "../registros/RegistroForm.css";
import "./Admin.css";

// Área administrativa (rota #/admin). Estados:
//   verificando -> login | painel | erro | indisponivel
// O painel só aparece depois de: sessão válida (Supabase Auth) E confirmação do
// servidor de que o usuário é administrador (RPC eh_admin).
export default function AdminApp() {
  const [estado, setEstado] = useState(adminConfigurado ? "verificando" : "indisponivel");
  const [email, setEmail] = useState("");
  const [aviso, setAviso] = useState(null);
  const estadoRef = useRef(estado);
  const saindo = useRef(false);
  const iniciou = useRef(false);
  const montado = useRef(false);

  const mudarEstado = useCallback((novo) => { estadoRef.current = novo; setEstado(novo); }, []);

  const irParaLogin = useCallback(async (motivo) => {
    await sair();                    // garante que nenhuma sessão fique guardada
    if (!montado.current) return;
    setEmail("");
    setAviso(motivo ?? null);
    mudarEstado("login");
  }, [mudarEstado]);

  // Com sessão aberta: confirma no servidor que é administrador.
  const confirmarAdmin = useCallback(async (emailDaSessao) => {
    const r = await ehAdmin();
    if (!montado.current) return { ok: false };
    if (!r.ok) {
      if (r.erro === "sessao_expirada") { await irParaLogin("sessao_expirada"); return { ok: false, erro: "sessao_expirada" }; }
      return { ok: false, erro: r.erro };
    }
    if (!r.admin) {
      await irParaLogin("sem_permissao");    // encerra a sessão de quem não é administrador
      return { ok: false, erro: "sem_permissao" };
    }
    setEmail(emailDaSessao);
    mudarEstado("painel");
    return { ok: true };
  }, [irParaLogin, mudarEstado]);

  const verificar = useCallback(async () => {
    mudarEstado("verificando");
    const s = await verificarSessao();
    if (!montado.current) return;
    if (!s.ok) return mudarEstado(s.erro === "nao_configurado" ? "indisponivel" : "erro");
    if (!s.logado) {
      if (s.invalida) await sair();   // apaga a sessão guardada que o servidor recusou
      if (!montado.current) return;
      setAviso(null);
      return mudarEstado("login");
    }
    const r = await confirmarAdmin(s.email);
    if (!r.ok && r.erro && r.erro !== "sem_permissao" && r.erro !== "sessao_expirada") mudarEstado("erro");
  }, [confirmarAdmin, mudarEstado]);

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  useEffect(() => {
    if (!adminConfigurado || iniciou.current) return;
    iniciou.current = true;
    verificar();
  }, [verificar]);

  // Sessão encerrada em outra aba ou por expiração: volta ao login.
  // (Reinscreve a cada entrada no painel, pois o cliente é recriado após um logout.)
  useEffect(() => {
    if (estado !== "painel") return undefined;
    return aoEncerrarSessao(() => {
      if (saindo.current || estadoRef.current !== "painel") return;
      setEmail("");
      setAviso("sessao_encerrada");
      mudarEstado("login");
    });
  }, [estado, mudarEstado]);

  async function aoEntrar(emailDigitado, senha) {
    const r = await entrar(emailDigitado, senha);
    if (!r.ok) return r;
    const c = await confirmarAdmin(r.email);
    return c.ok ? { ok: true } : { ok: false, erro: c.erro ?? "falha_de_comunicacao" };
  }

  async function aoSair() {
    saindo.current = true;
    await sair();
    saindo.current = false;
    setEmail("");
    setAviso(null);
    mudarEstado("login");
  }

  if (estado === "painel") {
    return <PainelAdmin email={email} onSair={aoSair} onSessaoExpirada={() => irParaLogin("sessao_expirada")} />;
  }
  if (estado === "login") return <LoginAdmin onEntrar={aoEntrar} aviso={aviso} />;

  const telas = {
    verificando: { titulo: "Verificando acesso", texto: "Aguarde um instante." },
    erro: { titulo: "Não foi possível conectar", texto: "Verifique sua conexão com a internet e tente novamente.", repetir: true },
    indisponivel: { titulo: "Painel indisponível", texto: "O aplicativo não está configurado corretamente." },
  };
  const tela = telas[estado] ?? telas.erro;
  return (
    <AppLayout>
      <div className="registro__conteudo" role="status" aria-live="polite">
        <h1 className="registro__titulo">{tela.titulo}</h1>
        <p>{tela.texto}</p>
      </div>
      {tela.repetir && (
        <div className="registro__acoes"><Button onClick={verificar}>Tentar novamente</Button></div>
      )}
    </AppLayout>
  );
}
