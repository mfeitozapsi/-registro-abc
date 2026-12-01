import { useEffect, useRef, useState } from "react";
import { useHistorico } from "./useHistorico.js";
import ListaRegistros from "./ListaRegistros.jsx";
import DetalheRegistro from "./DetalheRegistro.jsx";

// Consulta ao histórico: lista -> detalhe -> lista. "codigoAcesso" é a credencial
// da família: nunca exibir ou registrar. Somente leitura.
export default function Historico({ codigoAcesso, onSair }) {
  const historico = useHistorico(codigoAcesso);
  const [selecionado, setSelecionado] = useState(null);
  const posicaoRef = useRef(0);

  const selecionar = (registro) => {
    posicaoRef.current = window.scrollY; // para voltar ao mesmo ponto da lista
    setSelecionado(registro);
  };

  useEffect(() => {
    if (!selecionado) window.scrollTo(0, posicaoRef.current);
  }, [selecionado]);

  if (selecionado) {
    return (
      <DetalheRegistro
        registro={selecionado}
        onVoltarLista={() => setSelecionado(null)}
        onVoltarInicio={onSair}
      />
    );
  }

  return (
    <ListaRegistros
      {...historico}
      onCarregarMais={historico.carregarMais}
      onTentarNovamente={historico.tentarNovamente}
      onSelecionar={selecionar}
      onVoltarInicio={onSair}
    />
  );
}
