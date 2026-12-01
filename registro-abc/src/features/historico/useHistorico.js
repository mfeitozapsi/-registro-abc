import { useCallback, useEffect, useRef, useState } from "react";
import { listarRegistros } from "../../services/familiaApi.js";
import { TAMANHO_PAGINA, mesclarRegistros, normalizarRegistros } from "./paginacao.js";

// Carrega o histórico da família dona do código de acesso (o servidor decide quais
// registros devolver). Os dados ficam só na memória: nada é gravado no aparelho.
// estado: "carregando" | "ok" | "erro"
export function useHistorico(codigo) {
  const [estado, setEstado] = useState("carregando");
  const [erro, setErro] = useState(null);
  const [registros, setRegistros] = useState([]);
  const [temMais, setTemMais] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erroMais, setErroMais] = useState(null);

  const montado = useRef(false);
  const iniciou = useRef(false);
  const recebidos = useRef(0);          // quantos registros o servidor já enviou (base do deslocamento)
  const buscandoMais = useRef(false);   // impede toques repetidos em "Carregar mais"

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; };
  }, []);

  const carregarInicial = useCallback(async () => {
    setEstado("carregando");
    setErro(null);
    const resposta = await listarRegistros(codigo, { limite: TAMANHO_PAGINA, deslocamento: 0 });
    if (!montado.current) return;
    if (!resposta.ok) {
      setErro(resposta.erro);
      setEstado("erro");
      return;
    }
    const recebida = Array.isArray(resposta.registros) ? resposta.registros : [];
    recebidos.current = recebida.length;
    setRegistros(mesclarRegistros([], normalizarRegistros(recebida)));
    setTemMais(recebida.length >= TAMANHO_PAGINA);
    setEstado("ok");
  }, [codigo]);

  const carregarMais = useCallback(async () => {
    if (buscandoMais.current) return;
    buscandoMais.current = true;
    setCarregandoMais(true);
    setErroMais(null);
    const resposta = await listarRegistros(codigo, {
      limite: TAMANHO_PAGINA,
      deslocamento: recebidos.current,
    });
    buscandoMais.current = false;
    if (!montado.current) return;
    setCarregandoMais(false);
    if (!resposta.ok) {
      setErroMais(resposta.erro); // a lista já carregada é mantida
      return;
    }
    const recebida = Array.isArray(resposta.registros) ? resposta.registros : [];
    recebidos.current += recebida.length;
    setRegistros((atuais) => mesclarRegistros(atuais, normalizarRegistros(recebida)));
    setTemMais(recebida.length >= TAMANHO_PAGINA);
  }, [codigo]);

  // Carga inicial (uma única vez, mesmo com o StrictMode do React).
  useEffect(() => {
    if (iniciou.current) return;
    iniciou.current = true;
    carregarInicial();
  }, [carregarInicial]);

  return {
    estado, erro, registros, temMais, carregandoMais, erroMais,
    carregarMais, tentarNovamente: carregarInicial,
  };
}
