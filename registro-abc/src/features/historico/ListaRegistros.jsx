import { useEffect, useRef } from "react";
import AppLayout from "../../components/layout/AppLayout.jsx";
import Button from "../../components/ui/Button.jsx";
import { formatarDataHoraLocal, resumirTexto } from "./formatadores.js";
import { mensagemDeErroDoHistorico, podeTentarNovamente } from "./mensagensErro.js";
import "../registros/RegistroForm.css";
import "./Historico.css";

// Lista de registros, do mais recente para o mais antigo (ordem entregue pelo servidor).
export default function ListaRegistros({
  estado, erro, registros, temMais, carregandoMais, erroMais,
  onCarregarMais, onTentarNovamente, onSelecionar, onVoltarInicio,
}) {
  const tituloRef = useRef(null);
  useEffect(() => {
    tituloRef.current?.focus({ preventScroll: true });
  }, []);

  const tentarDeNovo = estado === "erro" && podeTentarNovamente(erro);

  return (
    <AppLayout>
      <div className="registro__conteudo">
        <h1 className="registro__titulo" ref={tituloRef} tabIndex={-1}>Histórico de registros</h1>

        {estado === "carregando" && <p role="status">Carregando seus registros…</p>}

        {estado === "erro" && (
          <div className="historico__aviso" role="alert"><p>{mensagemDeErroDoHistorico(erro)}</p></div>
        )}

        {estado === "ok" && registros.length === 0 && (
          <p>Você ainda não tem registros. Os registros que você salvar aparecerão aqui.</p>
        )}

        {estado === "ok" && registros.length > 0 && (
          <ul className="historico__lista">
            {registros.map((registro) => {
              const resumo = resumirTexto(registro.comportamento);
              return (
                <li key={registro.id}>
                  <button type="button" className="historico__item" onClick={() => onSelecionar(registro)}>
                    <span className="historico__data">{formatarDataHoraLocal(registro.ocorrido_em)}</span>
                    {resumo ? (
                      <span className="historico__resumo">{resumo}</span>
                    ) : (
                      <span className="historico__resumo historico__resumo--vazio">Comportamento não preenchido</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {estado === "ok" && erroMais && (
          <div className="historico__aviso" role="alert"><p>{mensagemDeErroDoHistorico(erroMais)}</p></div>
        )}
        {estado === "ok" && carregandoMais && <p role="status" className="historico__status">Carregando mais registros…</p>}
        {estado === "ok" && temMais && (
          <Button variant="secondary" onClick={onCarregarMais} disabled={carregandoMais}>
            {carregandoMais ? "Carregando…" : "Carregar mais registros"}
          </Button>
        )}
      </div>

      <div className="registro__acoes registro__acoes--coluna">
        {tentarDeNovo && <Button onClick={onTentarNovamente}>Tentar novamente</Button>}
        <Button variant={tentarDeNovo ? "secondary" : "primary"} onClick={onVoltarInicio}>
          Voltar ao início
        </Button>
      </div>
    </AppLayout>
  );
}
