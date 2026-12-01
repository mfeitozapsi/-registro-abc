
import { useState } from "react";
import Home from "./pages/Home.jsx";
import RegistroForm from "./features/registros/RegistroForm.jsx";
import TelaAcesso from "./features/acesso/TelaAcesso.jsx";
import Historico from "./features/historico/Historico.jsx";
import { useAcessoFamilia } from "./features/acesso/useAcessoFamilia.js";

export default function App() {
  const acesso = useAcessoFamilia();
  const [tela, setTela] = useState("inicio");

  if (acesso.estado !== "valido") {
    return (
      <TelaAcesso
        estado={acesso.estado}
        onTentarNovamente={acesso.tentarNovamente}
      />
    );
  }

  if (tela === "registro") {
    return (
      <RegistroForm
        codigoAcesso={acesso.codigo}
        onSair={() => setTela("inicio")}
      />
    );
  }

  if (tela === "historico") {
    return (
      <Historico
        codigoAcesso={acesso.codigo}
        onSair={() => setTela("inicio")}
      />
    );
  }

  return (
    <Home
      onNovoRegistro={() => setTela("registro")}
      onConsultarHistorico={() => setTela("historico")}
    />
  );
}
