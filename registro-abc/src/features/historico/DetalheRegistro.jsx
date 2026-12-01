import { useEffect, useRef } from "react";
import AppLayout from "../../components/layout/AppLayout.jsx";
import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import { STEPS } from "../registros/steps.js";
import { formatarDataHoraLocal } from "./formatadores.js";
import "../registros/RegistroForm.css";
import "./Historico.css";

// Detalhe de um registro. Os quatro campos são exibidos INTEGRALMENTE, exatamente
// como foram enviados: sem cortar, corrigir, formatar ou interpretar. O texto é
// apresentado com as quebras de linha e os espaços originais (white-space: pre-wrap).
// Só quando o campo está vazio (ou só tem espaços) aparece "Não preenchido".
const vazio = (texto) => typeof texto !== "string" || texto.trim() === "";

export default function DetalheRegistro({ registro, onVoltarLista, onVoltarInicio }) {
  const tituloRef = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    tituloRef.current?.focus();
  }, []);

  return (
    <AppLayout>
      <div className="registro__conteudo">
        <h1 className="registro__titulo" ref={tituloRef} tabIndex={-1}>Detalhes do registro</h1>

        <ul className="historico__lista">
          {STEPS.map((etapa) => {
            const conteudo = etapa.id === "dataHora"
              ? formatarDataHoraLocal(registro.ocorrido_em)
              : registro[etapa.id];
            return (
              <li key={etapa.id}>
                <Card>
                  <h2 className="historico__titulo-cartao">{etapa.title}</h2>
                  {vazio(conteudo) ? (
                    <p className="historico__texto historico__texto--vazio">Não preenchido</p>
                  ) : (
                    <p className="historico__texto" data-campo={etapa.id}>{conteudo}</p>
                  )}
                </Card>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="registro__acoes registro__acoes--coluna">
        <Button onClick={onVoltarLista}>Voltar à lista</Button>
        <Button variant="secondary" onClick={onVoltarInicio}>Voltar ao início</Button>
      </div>
    </AppLayout>
  );
}
