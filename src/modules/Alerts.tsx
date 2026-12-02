import { useState } from "react";
import * as D from "../domain";
import { type Common } from "../shared";
import { Badge, Empty } from "../ui";
export function Alerts({
  s,
  go,
}: Common & { go: (p: string, id?: string) => void }) {
  const [group, setGroup] = useState("");
  const [priority, setPriority] = useState("");
  const rows = D.alerts(s).filter(
    (a) =>
      (!group || a.group === group) && (!priority || a.priority === priority),
  );
  return (
    <>
      <div className="toolbar">
        <div className="inline">
          <select
            aria-label="Grupo de alertas"
            value={group}
            onChange={(e) => setGroup(e.target.value)}
          >
            <option value="">Todos os grupos</option>
            {["Financeiro", "Atletas", "Cadastros", "Presença", "Outros"].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
          <select
            aria-label="Prioridade"
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          >
            <option value="">Todas as prioridades</option>
            {["Alta", "Média", "Baixa"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <span className="muted">Alertas calculados automaticamente</span>
      </div>
      <section className="panel">
        {rows.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Prioridade</th>
                  <th>Grupo</th>
                  <th>Descrição</th>
                  <th>Data de referência</th>
                  <th>Ação</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id}>
                    <td>
                      <Badge>{a.priority}</Badge>
                    </td>
                    <td>{a.group}</td>
                    <td>{a.description}</td>
                    <td>{D.dateBR(a.date)}</td>
                    <td>
                      <button
                        className="secondary compact"
                        onClick={() =>
                          go(
                            a.page,
                            a.page === "Financeiro" &&
                              s.charges.some((c) => c.id === a.id)
                              ? a.id
                              : a.ref,
                          )
                        }
                      >
                        Consultar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title="Nenhum alerta neste grupo"
            text="As pendências desaparecem automaticamente quando resolvidas nos registros."
          />
        )}
      </section>
    </>
  );
}
