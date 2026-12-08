import { useState } from "react";
import Modal from "../../components/ui/Modal.jsx";
import Button from "../../components/ui/Button.jsx";
import { copiarTexto } from "./copiar.js";
import "./Admin.css";

// Mostra o link de acesso UMA ÚNICA VEZ. O código existe só na memória desta janela:
// não vai para localStorage, sessionStorage, banco ou console. Esc e toque fora NÃO
// fecham a janela (evita perder o link por engano); só o botão "Fechar".
export default function DialogoLinkGerado({ apelido, link, tipo, onFechar }) {
  const [copiado, setCopiado] = useState(false);
  const [falhouCopia, setFalhouCopia] = useState(false);
  const [confirmandoFechar, setConfirmandoFechar] = useState(false);

  async function copiar() {
    const ok = await copiarTexto(link);
    setCopiado(ok);
    setFalhouCopia(!ok);
    if (ok) setConfirmandoFechar(false);
  }

  const titulo = tipo === "substituicao" ? "Novo link gerado" : "Família cadastrada";
  const resumo = tipo === "substituicao"
    ? `O link anterior de “${apelido}” foi revogado e um novo link foi gerado.`
    : `A família “${apelido}” foi cadastrada.`;

  return (
    <Modal titulo={titulo} onClose={() => {}}>
      <p>{resumo}</p>
      <div className="admin__aviso admin__aviso--forte" role="note">
        <p><strong>Este link só será exibido agora.</strong> Copie e envie à família antes de
        fechar. Se perdê-lo, será preciso substituir o link.</p>
      </div>

      <textarea
        className="field__control admin__link"
        readOnly rows={4} value={link} aria-label="Link de acesso da família"
        autoComplete="off" spellCheck={false}
        onFocus={(e) => e.target.select()}
      />

      {copiado && <p role="status" className="admin__ok">Link copiado.</p>}
      {falhouCopia && (
        <p role="alert">Não foi possível copiar automaticamente. Toque no link, selecione o texto e copie manualmente.</p>
      )}

      <Button onClick={copiar}>Copiar link</Button>

      {confirmandoFechar ? (
        <div className="admin__aviso" role="alert">
          <p>Você ainda não copiou o link. Ele não poderá ser exibido de novo.</p>
          <div className="admin__acoes">
            <Button size="small" onClick={() => setConfirmandoFechar(false)}>Voltar e copiar</Button>
            <Button size="small" variant="secondary" onClick={onFechar}>Fechar mesmo assim</Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => (copiado ? onFechar() : setConfirmandoFechar(true))}>
          Fechar
        </Button>
      )}
    </Modal>
  );
}
