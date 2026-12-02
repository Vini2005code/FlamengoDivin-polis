import { Check, Upload } from "lucide-react";
import { useState, useEffect } from "react";
import { isLegacy, legacyPlan, type LegacyPlan } from "../legacy";
import { LegacyReview } from "./LegacyReview";
import type { State } from "../domain";
import { dateBR, money } from "../domain";
import {
  XLSX,
  autoMap,
  commitImport,
  fields,
  planImport,
  type ImportField,
  type ImportPlan,
} from "../files";
import { Field, Modal } from "../ui";
type Props = {
  s: State;
  mutate: (fn: (s: State) => void, message?: string) => Promise<boolean>;
  onClose: () => void;
  notify: (s: string) => void;
};
export function ImportDialog({ s, mutate, onClose, notify }: Props) {
  const [legacy, setLegacy] = useState<LegacyPlan | null>(null);
  useEffect(() => {
    let active = true;
    fetch("/importacao-preparada.json")
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (active && p?.format === "gestao-legada-v1") setLegacy(p);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [sheet, setSheet] = useState("");
  const [mode, setMode] = useState<"athletes" | "payments">("athletes");
  const [headerRow, setHeaderRow] = useState(1);
  const [map, setMap] = useState<Record<ImportField, string>>(autoMap([]));
  const [plans, setPlans] = useState<ImportPlan[] | null>(null);
  const [error, setError] = useState("");
  const [filename, setFilename] = useState("");
  const [processing, setProcessing] = useState(false);
  const matrix =
    workbook && sheet
      ? XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheet], {
          header: 1,
          defval: "",
          raw: true,
        })
      : [];
  const headers = (matrix[headerRow - 1] || []).map(String);
  const rows = matrix
    .slice(headerRow)
    .filter((r) => r.some((v) => v !== "" && v != null))
    .map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] ?? ""])));
  const useSheet = (w: XLSX.WorkBook, name: string, row = 1) => {
    const m = XLSX.utils.sheet_to_json<unknown[]>(w.Sheets[name], {
      header: 1,
      defval: "",
    });
    setSheet(name);
    setHeaderRow(row);
    setMap(autoMap((m[row - 1] || []).map(String)));
    setPlans(null);
  };
  const visibleFields = (Object.keys(fields) as ImportField[]).filter((k) =>
    mode === "payments"
      ? ["id", "name", "month", "amount", "date", "method", "notes"].includes(k)
      : !["month", "amount", "date", "method"].includes(k),
  );
  const changePlan = (i: number, patch: Partial<ImportPlan>) =>
    setPlans(plans!.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  if (legacy)
    return (
      <LegacyReview
        plan={legacy}
        s={s}
        mutate={mutate}
        onClose={onClose}
        notify={notify}
      />
    );
  return (
    <Modal title="Importar planilha" onClose={onClose} wide>
      <div className="import-body">
        <div className="import-steps">
          <span className={!workbook ? "active" : ""}>1. Arquivo</span>
          <span className={workbook && !plans ? "active" : ""}>2. Colunas</span>
          <span className={plans ? "active" : ""}>
            3. Revisão e confirmação
          </span>
        </div>
        <p className="form-hint">
          A importação incorpora registros à base atual. Nenhum dado será
          gravado antes da confirmação. Para categorias desconhecidas,
          cadastre-as primeiro.
        </p>
        <div className="form-grid compact-form">
          <Field label="O que você quer importar?">
            <select
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as typeof mode);
                setPlans(null);
              }}
            >
              <option value="athletes">Atletas</option>
              <option value="payments">Pagamentos</option>
            </select>
          </Field>
          <Field label="Arquivo Excel ou CSV">
            <input
              type="file"
              accept=".xls,.xlsx,.csv"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setError("");
                setProcessing(true);
                try {
                  if (file.size > 10000000)
                    throw new Error("Selecione um arquivo até 10 MB.");
                  const w = XLSX.read(await file.arrayBuffer(), {
                    type: "array",
                    cellDates: false,
                    raw: true,
                  });
                  if (!w.SheetNames.length)
                    throw new Error("Arquivo sem planilhas.");
                  if (isLegacy(w)) {
                    setLegacy(legacyPlan(w, file.name, s));
                    return;
                  }
                  const name = w.SheetNames[0];
                  const matrix = XLSX.utils.sheet_to_json<unknown[]>(
                    w.Sheets[name],
                    { header: 1, defval: "" },
                  );
                  if (!matrix.length) throw new Error("Planilha vazia.");
                  const index = matrix
                    .slice(0, 20)
                    .findIndex(
                      (r) =>
                        Object.values(autoMap(r.map(String))).filter(Boolean)
                          .length >= 2,
                    );
                  setWorkbook(w);
                  useSheet(w, name, index >= 0 ? index + 1 : 1);
                  setFilename(file.name);
                } catch (e) {
                  setError((e as Error).message);
                  setWorkbook(null);
                } finally {
                  setProcessing(false);
                }
              }}
            />
          </Field>
        </div>
        {processing && <p role="status">Lendo arquivo…</p>}
        {workbook && (
          <>
            <div className="form-grid compact-form">
              <Field label="Planilha">
                <select
                  value={sheet}
                  onChange={(e) => useSheet(workbook, e.target.value)}
                >
                  {workbook.SheetNames.map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Field>
              <Field label="Linha dos cabeçalhos">
                <input
                  type="number"
                  min="1"
                  max={Math.max(1, matrix.length)}
                  value={headerRow}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (n >= 1 && n <= matrix.length)
                      useSheet(workbook, sheet, n);
                  }}
                />
              </Field>
            </div>
            <p>
              {filename} · {rows.length} linha(s) encontrada(s)
            </p>
            {!plans && (
              <>
                <h3>Confira o mapeamento das colunas</h3>
                <div className="mapping-grid">
                  {visibleFields.map((k) => (
                    <Field label={fields[k]} key={k}>
                      <select
                        value={map[k]}
                        onChange={(e) =>
                          setMap({ ...map, [k]: e.target.value })
                        }
                      >
                        <option value="">Não importar este campo</option>
                        {headers.filter(Boolean).map((h, i) => (
                          <option key={i} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ))}
                </div>
                <button
                  onClick={() => {
                    try {
                      if (!rows.length)
                        throw new Error("A planilha está vazia.");
                      if (rows.length > 5000)
                        throw new Error(
                          "Importe no máximo 5.000 linhas por arquivo.",
                        );
                      if (!map.name && !map.id)
                        throw new Error("Mapeie nome ou identificador.");
                      if (mode === "athletes" && !map.name)
                        throw new Error("Mapeie o nome do atleta.");
                      if (
                        mode === "payments" &&
                        (!map.month || !map.amount || !map.date)
                      )
                        throw new Error(
                          "Mapeie competência, valor pago e data.",
                        );
                      const used = visibleFields
                        .map((k) => map[k])
                        .filter(Boolean);
                      if (
                        new Set(used).size !== used.length ||
                        new Set(headers.filter(Boolean)).size !==
                          headers.filter(Boolean).length
                      )
                        throw new Error(
                          "Há cabeçalhos duplicados ou uma coluna mapeada mais de uma vez. Revise.",
                        );
                      setPlans(
                        planImport(s, rows, map, mode).map((p) => ({
                          ...p,
                          row: p.row + headerRow - 1,
                        })),
                      );
                      setError("");
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  <Check size={17} />
                  Validar e revisar dados
                </button>
              </>
            )}
            {plans && (
              <>
                <div className="import-summary">
                  <span>
                    <strong>
                      {plans.filter((p) => p.action === "new").length}
                    </strong>{" "}
                    novos
                  </span>
                  <span>
                    <strong>
                      {plans.filter((p) => p.action === "update").length}
                    </strong>{" "}
                    atualizações
                  </span>
                  <span>
                    <strong>
                      {plans.filter((p) => p.action === "ignore").length}
                    </strong>{" "}
                    ignorados
                  </span>
                  <span>
                    <strong>
                      {plans.filter((p) => p.action === "review").length}
                    </strong>{" "}
                    conflitos
                  </span>
                  <span>
                    <strong>
                      {plans.filter((p) => p.errors.length).length}
                    </strong>{" "}
                    com avisos
                  </span>
                </div>
                <p className="form-hint">
                  Nomes semelhantes e telefones iguais são apenas sinais de
                  possível duplicata. Revise os dados abaixo; registros ambíguos
                  não são mesclados automaticamente.
                </p>
                <div className="import-preview">
                  {plans.map((p, i) => (
                    <div className="import-row" key={i}>
                      <div>
                        <strong>
                          Linha {p.row} · {String(p.data.name || p.data.id)}
                        </strong>
                        <span>{p.errors.join(" ")}</span>
                      </div>
                      <div className="comparison">
                        <div>
                          <small>Dados da planilha</small>
                          <p>
                            {p.athlete
                              ? `${p.athlete.name} · ${dateBR(p.athlete.birth)} · ${p.athlete.phone || "sem telefone"} · ${p.athlete.guardian || "sem responsável"} · ${money(p.athlete.fee)}`
                              : p.payment
                                ? `${p.payment.month} · ${dateBR(p.payment.date)} · ${money(p.payment.amount)}`
                                : "Dados inválidos"}
                          </p>
                        </div>
                        {p.candidates.length > 0 && (
                          <div>
                            <small>Possíveis correspondências</small>
                            {p.candidates.map((c) => (
                              <p key={c.id}>
                                {c.name} · {dateBR(c.birth)} ·{" "}
                                {c.phone || "sem telefone"} ·{" "}
                                {c.guardian || "sem responsável"} ·{" "}
                                {money(c.fee)}{" "}
                                {!s.athletes.some((a) => a.id === c.id) &&
                                  "(neste arquivo)"}
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="inline">
                        <select
                          aria-label={`Ação para linha ${p.row}`}
                          value={p.action}
                          disabled={p.errors.length > 0}
                          onChange={(e) =>
                            changePlan(i, {
                              action: e.target.value as ImportPlan["action"],
                            })
                          }
                        >
                          <option value="review">Revisar manualmente</option>
                          <option value="new">Adicionar como novo</option>
                          {p.athlete &&
                            p.candidates.some((c) =>
                              s.athletes.some((a) => a.id === c.id),
                            ) && (
                              <option value="update">
                                Atualizar existente
                              </option>
                            )}
                          <option value="ignore">Ignorar</option>
                        </select>
                        {p.action === "update" && (
                          <select
                            aria-label="Registro que será atualizado"
                            value={p.target}
                            onChange={(e) =>
                              changePlan(i, { target: e.target.value })
                            }
                          >
                            <option value="">Escolha o registro</option>
                            {p.candidates
                              .filter((c) =>
                                s.athletes.some((a) => a.id === c.id),
                              )
                              .map((c) => (
                                <option value={c.id} key={c.id}>
                                  {c.name} · {dateBR(c.birth)} · {c.phone}
                                </option>
                              ))}
                          </select>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="inline" style={{ marginTop: 20 }}>
                  <button className="secondary" onClick={() => setPlans(null)}>
                    Voltar ao mapeamento
                  </button>
                  <button
                    disabled={
                      plans.some((p) => p.action === "review") ||
                      plans.every((p) => p.action === "ignore")
                    }
                    onClick={async () => {
                      let count = 0;
                      if (
                        await mutate((s) => {
                          count = commitImport(s, plans);
                        }, "Importação concluída.")
                      ) {
                        notify(
                          `Importação concluída: ${count} registro(s) incorporado(s), ${plans.length - count} ignorado(s).`,
                        );
                        onClose();
                      }
                    }}
                  >
                    <Upload size={17} />
                    Confirmar importação
                  </button>
                </div>
              </>
            )}
          </>
        )}
        {error && (
          <p className="error-box" role="alert">
            {error}
          </p>
        )}
      </div>
      <footer className="modal-footer">
        <button className="secondary" onClick={onClose}>
          Cancelar e fechar
        </button>
      </footer>
    </Modal>
  );
}
