import Button from "../../components/ui/Button.jsx";
import Card from "../../components/ui/Card.jsx";
import { formatarData, formatarDataEHora } from "./formatadores.js";
import "./Admin.css";

function textoDoLink(link) {
  if (link.situacao === "ativo") return "Ativo";
  if (link.situacao === "revogado") return `Revogado em ${formatarData(link.revogadoEm)}`;
  return "Nenhum link";
}

// Cartão de uma família no painel. Mostra apenas dados não sensíveis.
export default function FamiliaCard({ familia, ocupado, onSubstituir, onRevogar, onAlternarAtiva }) {
  const { apelido, ativa, criadaEm, link, ultimoUso } = familia;
  return (
    <Card>
      <div className="admin__cabecalho-cartao">
        <h3 className="admin__apelido">{apelido}</h3>
        <span className={`admin__selo ${ativa ? "" : "admin__selo--inativa"}`}>{ativa ? "Ativa" : "Inativa"}</span>
      </div>

      <dl className="admin__dados">
        <div><dt>Cadastrada em</dt><dd>{formatarData(criadaEm)}</dd></div>
        <div><dt>Link de acesso</dt><dd>{textoDoLink(link)}</dd></div>
        <div><dt>Último uso</dt><dd>{ultimoUso ? formatarDataEHora(ultimoUso) : "Nunca utilizado"}</dd></div>
      </dl>
      {!ativa && link.situacao === "ativo" && (
        <p className="admin__nota">A família está inativa: o link não funciona até ela ser ativada.</p>
      )}

      <div className="admin__acoes">
        <Button size="small" variant="secondary" disabled={ocupado} aria-label={`Substituir link de ${apelido}`} onClick={onSubstituir}>
          Substituir link
        </Button>
        {link.situacao === "ativo" && (
          <Button size="small" variant="secondary" disabled={ocupado} aria-label={`Revogar link de ${apelido}`} onClick={onRevogar}>
            Revogar link
          </Button>
        )}
        <Button size="small" variant="secondary" disabled={ocupado} aria-label={`${ativa ? "Desativar" : "Ativar"} família ${apelido}`} onClick={onAlternarAtiva}>
          {ativa ? "Desativar" : "Ativar"}
        </Button>
      </div>
    </Card>
  );
}
