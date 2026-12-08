import { useEffect, useState } from "react";
import Home from "./pages/Home.jsx";
import RegistroForm from "./features/registros/RegistroForm.jsx";
import Historico from "./features/historico/Historico.jsx";
import TelaAcesso from "./features/acesso/TelaAcesso.jsx";
import { useAcessoFamilia } from "./features/acesso/useAcessoFamilia.js";
import AdminApp from "./features/admin/AdminApp.jsx";

// App das FAMÍLIAS (acesso por link). Navegação mínima: verifica o acesso e alterna
// entre a tela inicial, o formulário e o histórico. Funcionamento inalterado.
function AppFamilia() {
  const acesso = useAcessoFamilia();
  const [tela, setTela] = useState("inicio");

  // Sem acesso válido, o formulário não fica disponível.
  if (acesso.estado !== "valido") {
    return <TelaAcesso estado={acesso.estado} onTentarNovamente={acesso.tentarNovamente} />;
  }

  if (tela === "registro") {
    return <RegistroForm codigoAcesso={acesso.codigo} onSair={() => setTela("inicio")} />;
  }
  if (tela === "historico") {
    return <Historico codigoAcesso={acesso.codigo} onSair={() => setTela("inicio")} />;
  }
  return (
    <Home
      onNovoRegistro={() => setTela("registro")}
      onConsultarHistorico={() => setTela("historico")}
    />
  );
}

// A área do psicólogo fica em "#/admin". As famílias usam "#/f/<código>".
// Na rota do admin o app das famílias NÃO é montado: nenhuma validação de link é feita.
const emRotaAdmin = () => window.location.hash === "#/admin";

export default function App() {
  const [admin, setAdmin] = useState(emRotaAdmin);

  useEffect(() => {
    const aoMudarHash = () => setAdmin(emRotaAdmin());
    window.addEventListener("hashchange", aoMudarHash);
    return () => window.removeEventListener("hashchange", aoMudarHash);
  }, []);

  return admin ? <AdminApp /> : <AppFamilia />;
}
