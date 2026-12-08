import { useCallback, useEffect, useRef, useState } from "react";
import Button from "../../components/ui/Button.jsx";
import TextInput from "../../components/ui/TextInput.jsx";
import ConfirmDialog from "../../components/ui/ConfirmDialog.jsx";
import FamiliaCard from "./FamiliaCard.jsx";
import DialogoLinkGerado from "./DialogoLinkGerado.jsx";
import { combinarFamiliasELinks } from "./familias.js";
import { montarLinkDeAcesso } from "./linkDeAcesso.js";
import { URL_PUBLICA } from "./urlPublica.js";
import { MENSAGEM_SEM_URL_PUBLICA, mensagemDeOperacao } from "./mensagensAdmin.js";
import {
  criarFamilia, definirAtiva, listarFamiliasELinks, revogarLink, substituirLink,
} from "../../services/adminApi.js";
import "./Admin.css";

// Painel do psicólogo. Só é exibido após login + confirmação de administrador no
// servidor (RPC eh_admin). Mesmo que alguém ignorasse esta tela, as consultas e
// operações abaixo são recusadas pelo servidor (RLS e funções admin_*).
export default function PainelAdmin({ email, onSair, onSessaoExpirada }) {
  const [familias, setFamilias] = useState(null);       // null = carregando
  const [erroLista, setErroLista] = useState(null);
  const [aviso, setAviso] = useState(null);             // { tipo: "ok" | "erro", texto }
  const [apelido, setApelido] = useState("");
  const [erroForm, setErroForm] = useState(null);
  const [criando, setCriando] = useState(false);
  const [ocupado, setOcupado] = useState(false);        // operação em andamento
  const [confirmacao, setConfirmacao] = useState(null); // { tipo, familia }
  const [linkGerado, setLinkGerado] = useState(null);   // { apelido, link, tipo } — só em memória
  const trava = useRef(false);
  const montado = useRef(false);
  const iniciou = useRef(false);

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  const tratarErro = useCallback((erro) => {
    if (erro === "sessao_expirada") { onSessaoExpirada(); return; }
    setAviso({ tipo: "erro", texto: mensagemDeOperacao(erro) });
  }, [onSessaoExpirada]);

  const carregar = useCallback(async () => {
    setErroLista(null);
    const r = await listarFamiliasELinks();
    if (!montado.current) return;
    if (!r.ok) {
      if (r.erro === "sessao_expirada") { onSessaoExpirada(); return; }
      setErroLista(r.erro);
      return;
    }
    setFamilias(combinarFamiliasELinks(r.familias, r.links));
  }, [onSessaoExpirada]);

  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    carregar();
  }, [carregar]);

  // ------------------------------------------------------------ cadastrar família
  async function cadastrar(e) {
    e.preventDefault();
    if (trava.current) return;
    const nome = apelido.trim();
    setAviso(null);
    if (!nome) return setErroForm("Informe o apelido da família.");
    if (nome.length > 80) return setErroForm("Use no máximo 80 caracteres.");
    // Verifica ANTES de criar: sem endereço público não há como montar o link, e o
    // código só existe na resposta da criação (não pode ser perdido).
    if (!URL_PUBLICA) return setErroForm(MENSAGEM_SEM_URL_PUBLICA);

    setErroForm(null);
    trava.current = true;
    setCriando(true);
    const r = await criarFamilia(nome);
    trava.current = false;
    if (!montado.current) return;
    setCriando(false);
    if (!r.ok) {
      if (r.erro === "sessao_expirada") return onSessaoExpirada();
      return setErroForm(mensagemDeOperacao(r.erro));
    }
    setApelido("");
    const link = montarLinkDeAcesso(URL_PUBLICA, r.codigo);
    if (link) {
      setLinkGerado({ apelido: nome, link, tipo: "cadastro" });
    } else {
      setAviso({ tipo: "erro", texto: `A família “${nome}” foi cadastrada, mas não foi possível exibir o link. Use “Substituir link” na lista para gerar um novo.` });
    }
    carregar();
  }

  // ------------------------------------------------------------ ações com confirmação
  async function confirmar() {
    const { tipo, familia } = confirmacao;
    setConfirmacao(null);
    if (trava.current) return;
    // Não revogar o link atual se não houver como exibir o novo (o código só existe uma vez).
    if (tipo === "substituir" && !URL_PUBLICA) {
      setAviso({ tipo: "erro", texto: MENSAGEM_SEM_URL_PUBLICA.replace(" Nenhuma família foi cadastrada.", " Nada foi alterado.") });
      return;
    }
    trava.current = true;
    setOcupado(true);
    setAviso(null);

    let r;
    if (tipo === "substituir") r = await substituirLink(familia.id);
    else if (tipo === "revogar") r = await revogarLink(familia.link.id);
    else r = await definirAtiva(familia.id, !familia.ativa);

    trava.current = false;
    if (!montado.current) return;
    setOcupado(false);
    if (!r.ok) return tratarErro(r.erro);

    if (tipo === "substituir") {
      const link = montarLinkDeAcesso(URL_PUBLICA, r.codigo);
      if (link) setLinkGerado({ apelido: familia.apelido, link, tipo: "substituicao" });
      else setAviso({ tipo: "erro", texto: "O link anterior foi revogado, mas não foi possível exibir o novo. Substitua o link novamente." });
    } else if (tipo === "revogar") {
      setAviso({ tipo: "ok", texto: `Link de “${familia.apelido}” revogado.` });
    } else {
      setAviso({ tipo: "ok", texto: `Família “${familia.apelido}” ${familia.ativa ? "desativada" : "ativada"}.` });
    }
    carregar();
  }

  const textosDeConfirmacao = (c) => {
    const nome = `“${c.familia.apelido}”`;
    if (c.tipo === "substituir") return { mensagem: `Substituir o link de ${nome}? O link atual será revogado e a família precisará usar o novo link.`, rotulo: "Substituir link" };
    if (c.tipo === "revogar") return { mensagem: `Revogar o link de ${nome}? A família não conseguirá mais acessar o aplicativo até receber um novo link.`, rotulo: "Revogar link" };
    return c.familia.ativa
      ? { mensagem: `Desativar ${nome}? Enquanto estiver inativa, o link de acesso não funcionará.`, rotulo: "Desativar família" }
      : { mensagem: `Ativar ${nome}? O link de acesso voltará a funcionar, se não estiver revogado.`, rotulo: "Ativar família" };
  };

  return (
    <div className="admin">
      <header className="admin__topo">
        <div>
          <h1 className="registro__titulo">Registro ABC</h1>
          <p className="admin__sub">Painel do psicólogo</p>
          <p className="admin__sub">Conectado como <strong>{email}</strong></p>
        </div>
        <Button size="small" variant="secondary" onClick={onSair}>Sair</Button>
      </header>

      <section aria-labelledby="titulo-nova" className="admin__secao">
        <h2 id="titulo-nova" className="admin__subtitulo">Nova família</h2>
        <form className="admin__form" onSubmit={cadastrar} noValidate>
          <TextInput
            id="apelido-familia" label="Apelido da família" value={apelido} maxLength={80}
            autoComplete="off" onChange={(e) => setApelido(e.target.value)}
          />
          {erroForm && <div className="admin__aviso" role="alert"><p>{erroForm}</p></div>}
          <Button type="submit" disabled={criando} aria-busy={criando}>
            {criando ? "Cadastrando…" : "Cadastrar família"}
          </Button>
        </form>
      </section>

      {aviso && (
        <div className={`admin__aviso ${aviso.tipo === "ok" ? "" : "admin__aviso--forte"}`} role={aviso.tipo === "ok" ? "status" : "alert"}>
          <p>{aviso.texto}</p>
        </div>
      )}

      <section aria-labelledby="titulo-lista" className="admin__secao">
        <h2 id="titulo-lista" className="admin__subtitulo">Famílias cadastradas</h2>
        {familias === null && !erroLista && <p role="status">Carregando famílias…</p>}
        {erroLista && (
          <div className="admin__aviso" role="alert">
            <p>{mensagemDeOperacao(erroLista)}</p>
            <Button size="small" onClick={() => { setFamilias(null); carregar(); }}>Tentar novamente</Button>
          </div>
        )}
        {familias && familias.length === 0 && <p>Nenhuma família cadastrada ainda.</p>}
        {familias && familias.length > 0 && (
          <ul className="admin__grade">
            {familias.map((f) => (
              <li key={f.id}>
                <FamiliaCard
                  familia={f} ocupado={ocupado}
                  onSubstituir={() => setConfirmacao({ tipo: "substituir", familia: f })}
                  onRevogar={() => setConfirmacao({ tipo: "revogar", familia: f })}
                  onAlternarAtiva={() => setConfirmacao({ tipo: "ativar", familia: f })}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      {confirmacao && (
        <ConfirmDialog
          mensagem={textosDeConfirmacao(confirmacao).mensagem}
          rotuloCancelar="Cancelar"
          rotuloConfirmar={textosDeConfirmacao(confirmacao).rotulo}
          onCancelar={() => setConfirmacao(null)}
          onConfirmar={confirmar}
        />
      )}

      {linkGerado && (
        <DialogoLinkGerado
          apelido={linkGerado.apelido} link={linkGerado.link} tipo={linkGerado.tipo}
          onFechar={() => setLinkGerado(null)}
        />
      )}
    </div>
  );
}
