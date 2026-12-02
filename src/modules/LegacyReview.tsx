import { useState } from "react";
import type { State } from "../domain";
import { commitLegacy, type LegacyPlan } from "../legacy";
import { Modal, Stats, SearchBox, Badge } from "../ui";
export function LegacyReview({
  plan,
  s,
  mutate,
  onClose,
  notify,
}: {
  plan: LegacyPlan;
  s: State;
  mutate: (fn: (s: State) => void, message?: string) => Promise<boolean>;
  onClose: () => void;
  notify: (m: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [onlyIssues, setOnlyIssues] = useState(false);
  const rows = plan.athletes.filter(
    (a) =>
      (!query ||
        a.name.toLocaleLowerCase().includes(query.toLocaleLowerCase())) &&
      (!onlyIssues || a.legacy!.issues.length),
  );
  return (
    <Modal title="Revisar gestão original" onClose={onClose} wide>
      <div className="import-body">
        <p>
          As abas foram conciliadas por nome exato e dados compatíveis. Nomes
          próximos e dados divergentes permanecem separados para conferência.
          Todas as linhas de origem serão preservadas na ficha.
        </p>
        <Stats
          items={[
            { label: "Linhas de origem", value: plan.sourceRows },
            { label: "Cadastros conciliados", value: plan.athletes.length },
            {
              label: "Com divergências a conferir",
              value: plan.athletes.filter((a) => a.legacy!.issues.length)
                .length,
            },
            {
              label: "Pagamentos criados",
              value: 0,
              hint: "Sem valores e datas completos",
            },
          ]}
        />
        <div className="insight">
          <div>
            <strong>Marcações preservadas, sem inventar valores</strong>
            <p>
              “PAGO”, bolsas, células vazias e observações ficam na ficha, com
              aba e linha de origem. Nenhuma célula vazia vira dívida ou falta.
              O ano das colunas mensais não é presumido. Mensalidades e
              matrículas precisam ser informadas antes de gerar cobranças.
            </p>
          </div>
        </div>
        <div className="toolbar" style={{ marginTop: 20 }}>
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar na prévia"
          />
          <label className="check-label">
            <input
              type="checkbox"
              checked={onlyIssues}
              onChange={(e) => setOnlyIssues(e.target.checked)}
            />
            Somente divergências
          </label>
        </div>
        <div className="table-scroll" style={{ maxHeight: 350 }}>
          <table>
            <thead>
              <tr>
                <th>Atleta</th>
                <th>Ano</th>
                <th>Fontes</th>
                <th>Conferência</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => (
                <tr key={a.id}>
                  <td>{a.name}</td>
                  <td>{a.legacy!.birthYear || "Não informado"}</td>
                  <td>{a.legacy!.sources.length} linhas</td>
                  <td style={{ whiteSpace: "normal", minWidth: 200 }}>
                    {a.legacy!.issues.length ? (
                      <Badge>Revisar informações</Badge>
                    ) : (
                      <Badge>Fontes compatíveis</Badge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          {plan.sourceSheets
            .map((x) => `${x.name.trim()}: ${x.rows} linhas`)
            .join(" · ")}
        </p>
      </div>
      <footer className="modal-footer">
        <button className="secondary" onClick={onClose}>
          Cancelar
        </button>
        <button
          onClick={async () => {
            let result = { added: 0, skipped: 0 };
            if (
              await mutate((s) => {
                result = commitLegacy(s, plan);
              }, "Gestão incorporada.")
            ) {
              notify(
                `${result.added} atletas incorporados; ${result.skipped} já existentes. Marcações históricas preservadas para conferência.`,
              );
              onClose();
            }
          }}
        >
          Incorporar dados e preservar fontes
        </button>
      </footer>
    </Modal>
  );
}
