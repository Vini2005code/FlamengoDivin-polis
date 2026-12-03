import {athleteInGroup} from "../memberships";
import {BRDateInput} from "../date-input";
import { Check, Save } from "lucide-react";
import { useEffect, useState } from "react";
import * as D from "../domain";
import { exportTable } from "../files";
import { athleteName, CategorySelect, catName, type Common } from "../shared";
import { Empty, ExportButtons, Stats } from "../ui";
export function Attendance({
  s,
  mutate,
  safely,
  focus,
}: Common & { focus: string }) {
  const [category, setCategory] = useState(
    focus ? s.athletes.find((a) => a.id === focus)?.categoryId || "" : "",
  );
  const [date, setDate] = useState(D.today());
  const [draft, setDraft] = useState<
    Record<string, { present: boolean; notes: string }>
  >({});
  useEffect(() => {
    const d: typeof draft = {};
    s.attendance
      .filter((r) => r.categoryId === category && r.date === date)
      .forEach(
        (r) => (d[r.athleteId] = { present: r.present, notes: r.notes }),
      );
    setDraft(d);
  }, [s, category, date]);
  const athletes = s.athletes.filter(
    (a) => athleteInGroup(a,category,date),
  );
  const records = s.attendance.filter(
    (r) => !category || r.categoryId === category,
  );
  return (
    <>
      {focus&&<div className="navigation-context"><div><strong>{athleteName(s,focus)}</strong><span>Categoria do atleta selecionada pelo alerta. A chamada continua sendo feita para todo o grupo.</span></div></div>}
      <div className="toolbar">
        <div className="inline">
          <CategorySelect
            s={s}
            value={category}
            onChange={setCategory}
            all={false}
          />
          <BRDateInput
            type="date"
            required
            aria-label="Data do treino"
            max={D.today()}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </div>
        <ExportButtons
          onExport={(f) =>
            safely(() =>
              exportTable(
                records.map((r) => ({
                  Data: D.dateBR(r.date),
                  Categoria: catName(s, r.categoryId),
                  Atleta: athleteName(s, r.athleteId),
                  Presença: r.present ? "Presente" : "Falta",
                  Observações: r.notes,
                })),
                "presencas",
                f,
              ),
            )
          }
        />
      </div>
      <Stats
        items={[
          {
            label: "Presenças registradas",
            value: records.filter((r) => r.present).length,
          },
          {
            label: "Faltas registradas",
            value: records.filter((r) => !r.present).length,
          },
          {
            label: "Frequência do grupo",
            value: records.length
              ? Math.round(
                  (records.filter((r) => r.present).length / records.length) *
                    100,
                ) + "%"
              : "—",
          },
          {
            label: "Atletas com baixa frequência",
            value: s.athletes.filter(
              (a) =>
                (!category || (a.categoryId === category || D.athleteCategoryIds(a).includes(category))) &&
                D.frequency(s, a.id) !== null &&
                D.frequency(s, a.id)! < s.settings.lowAttendance,
            ).length,
          },
        ]}
      />
      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Chamada do treino</h2>
            <p>
              Marque apenas os atletas conferidos. Registros sem marcação não
              entram no cálculo.
            </p>
          </div>
          <button
            className="secondary"
            disabled={!category || !athletes.length}
            onClick={() =>
              setDraft(
                Object.fromEntries(
                  athletes.map((a) => [
                    a.id,
                    { present: true, notes: draft[a.id]?.notes || "" },
                  ]),
                ),
              )
            }
          >
            <Check size={17} />
            Todos presentes
          </button>
        </div>
        {category && athletes.length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Atleta</th>
                    <th>Frequência geral</th>
                    <th>Presença de hoje</th>
                    <th>Observação</th>
                  </tr>
                </thead>
                <tbody>
                  {athletes.map((a) => (
                    <tr key={a.id} className={a.id===focus?"context-row":undefined}>
                      <td>
                        <strong>{a.name}</strong>
                      </td>
                      <td>
                        {D.frequency(s, a.id) === null
                          ? "Sem histórico"
                          : D.frequency(s, a.id) + "%"}
                      </td>
                      <td>
                        <div className="attendance-buttons">
                          <button
                            className={
                              draft[a.id]?.present === true
                                ? "selected present"
                                : "secondary"
                            }
                            onClick={() =>
                              setDraft({
                                ...draft,
                                [a.id]: {
                                  present: true,
                                  notes: draft[a.id]?.notes || "",
                                },
                              })
                            }
                          >
                            Presente
                          </button>
                          <button
                            className={
                              draft[a.id]?.present === false
                                ? "selected absent"
                                : "secondary"
                            }
                            onClick={() =>
                              setDraft({
                                ...draft,
                                [a.id]: {
                                  present: false,
                                  notes: draft[a.id]?.notes || "",
                                },
                              })
                            }
                          >
                            Falta
                          </button>
                          <button
                            className="text-button"
                            onClick={() => {
                              const d = { ...draft };
                              delete d[a.id];
                              setDraft(d);
                            }}
                          >
                            Limpar
                          </button>
                        </div>
                      </td>
                      <td>
                        <input
                          aria-label={`Observação de ${a.name}`}
                          disabled={!draft[a.id]}
                          value={draft[a.id]?.notes || ""}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [a.id]: { ...draft[a.id], notes: e.target.value },
                            })
                          }
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <footer className="modal-footer">
              <button
                onClick={() =>
                  mutate((s) => {
                    if (!D.validDate(date) || date > D.today())
                      throw new Error("Selecione uma data válida até hoje.");
                    const before = s.attendance.filter(
                      (r) => r.date === date && r.categoryId === category,
                    );
                    s.attendance = s.attendance.filter(
                      (r) =>
                        !(
                          r.date === date &&
                          r.categoryId === category &&
                          athletes.some((a) => a.id === r.athleteId)
                        ),
                    );
                    for (const a of athletes) {
                      const r = draft[a.id];
                      if (r)
                        s.attendance.push({
                          id:
                            before.find((x) => x.athleteId === a.id)?.id ||
                            D.uid(),
                          athleteId: a.id,
                          categoryId: category,
                          date,
                          ...r,
                        });
                    }
                    D.log(
                      s,
                      "Registro de presença",
                      category,
                      before,
                      s.attendance.filter(
                        (r) => r.date === date && r.categoryId === category,
                      ),
                    );
                  }, "Chamada salva. Frequências atualizadas.")
                }
              >
                <Save size={17} />
                Salvar chamada
              </button>
            </footer>
          </>
        ) : (
          <Empty
            title={
              category
                ? "Nenhum atleta ativo nesta categoria"
                : "Selecione uma categoria"
            }
            text="Escolha o grupo e a data para registrar a chamada."
          />
        )}
      </section>
    </>
  );
}
