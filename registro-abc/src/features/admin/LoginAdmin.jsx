import { useRef, useState } from "react";
import AppLayout from "../../components/layout/AppLayout.jsx";
import Button from "../../components/ui/Button.jsx";
import TextInput from "../../components/ui/TextInput.jsx";
import { mensagemDeLogin } from "./mensagensAdmin.js";
import "../registros/RegistroForm.css";
import "./Admin.css";

// Login do psicólogo (Supabase Auth, e-mail e senha). Não há cadastro: contas são
// criadas manualmente no painel do Supabase. A senha fica apenas no campo e é apagada
// após cada tentativa; este app nunca a guarda.
export default function LoginAdmin({ onEntrar, aviso }) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const ocupado = useRef(false);

  async function enviar(e) {
    e.preventDefault();
    if (ocupado.current) return;
    if (!email.trim() || !senha) {
      setErro("campos_vazios");
      return;
    }
    ocupado.current = true;
    setEnviando(true);
    setErro(null);
    const resultado = await onEntrar(email.trim(), senha);
    ocupado.current = false;
    if (!resultado.ok) {            // se deu certo, a tela é trocada pelo painel
      setSenha("");
      setEnviando(false);
      setErro(resultado.erro);
    }
  }

  const mensagem = erro ?? aviso;

  return (
    <AppLayout>
      <form className="registro__conteudo" onSubmit={enviar} noValidate>
        <div className="admin__intro">
          <h1 className="registro__titulo">Registro ABC</h1>
          <p>Acesso do psicólogo</p>
        </div>

        <TextInput
          id="admin-email" label="E-mail" type="email" autoComplete="username"
          value={email} onChange={(e) => setEmail(e.target.value)}
        />
        <TextInput
          id="admin-senha" label="Senha" type="password" autoComplete="current-password"
          value={senha} onChange={(e) => setSenha(e.target.value)}
        />

        {mensagem && (
          <div className="admin__aviso" role="alert"><p>{mensagemDeLogin(mensagem)}</p></div>
        )}

        <Button type="submit" disabled={enviando} aria-busy={enviando}>
          {enviando ? "Entrando…" : "Entrar"}
        </Button>
      </form>
    </AppLayout>
  );
}
