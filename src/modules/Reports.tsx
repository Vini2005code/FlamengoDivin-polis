import {BRDateInput} from "../date-input";
import { SlidersHorizontal } from "lucide-react";
import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import * as D from "../domain";
import { exportTable } from "../files";
import { athleteName, CategorySelect, catName, type Common } from "../shared";
import { Empty, ExportButtons, Field, Pagination, Stats } from "../ui";
export function Reports({ s, safely }: Common) {
  const current = D.today().slice(0, 7);
  const [f, setF] = useState<D.ReportFilter>({
    start: current + "-01",
    end: D.dueDate(current, 31),
    category: "",
    financialCategory: "",
    type: "",
    status: "",
    method: "",
    athlete: "",
  });
  const [mode, setMode] = useState("Movimentações");
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [f, mode]);
  const update = (k: keyof D.ReportFilter, v: string) => setF({ ...f, [k]: v });
  const rows = D.reportRows(s, f);
  const income = rows
      .filter((r) => r.type === "Receita" && r.status === "Realizado")
      .reduce((n, r) => n + r.amount, 0),
    expense = rows
      .filter((r) => r.type === "Despesa" && r.status === "Realizado")
      .reduce((n, r) => n + r.amount, 0);
  const charges = s.charges.filter(
    (c) =>
      (!f.start || c.due >= f.start) &&
      (!f.end || c.due <= f.end) &&
      (!f.category || c.categoryId === f.category) &&
      (!f.athlete || c.athleteId === f.athlete) &&
      (!f.type || f.type === "Receita") &&
      (!f.financialCategory || f.financialCategory === "mensalidades") &&
      (!f.status || D.chargeStatus(s, c) === f.status) &&
      (!f.method ||
        s.payments.some(
          (p) => p.chargeId === c.id && !p.cancelled && p.method === f.method,
        )),
  );
  const expected = charges.reduce((n, c) => n + c.amount, 0);
  const late = charges.filter((c) => D.chargeStatus(s, c) === "Atrasado");
  const pending = charges.reduce((n, c) => n + D.balance(s, c), 0);
  const overdue = late.reduce((n, c) => n + D.balance(s, c), 0);
  const chart = Object.values(
    rows
      .filter((r) => r.status === "Realizado")
      .reduce(
        (out, r) => {
          const month = r.date.slice(0, 7);
          out[month] ??= { name: month, Receitas: 0, Despesas: 0 };
          out[month][r.type === "Receita" ? "Receitas" : "Despesas"] +=
            r.amount / 100;
          return out;
        },
        {} as Record<
          string,
          { name: string; Receitas: number; Despesas: number }
        >,
      ),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const compareStart = new Date(f.start + "T12:00:00Z"),
    compareEnd = new Date(f.end + "T12:00:00Z");
  const span = +compareEnd - +compareStart + 86400000;
  const previousEnd = new Date(+compareStart - 86400000),
    previousStart = new Date(+compareStart - span);
  const previous =
    Number.isFinite(span) && span > 0
      ? D.reportRows(s, {
          ...f,
          start: previousStart.toISOString().slice(0, 10),
          end: previousEnd.toISOString().slice(0, 10),
        })
          .filter((r) => r.type === "Receita" && r.status === "Realizado")
          .reduce((n, r) => n + r.amount, 0)
      : 0;
  const exportRows = () =>
    mode === "Mensalidades"
      ? charges.map((c) => ({
          Atleta: athleteName(s, c.athleteId),
          Categoria: catName(s, c.categoryId),
          Competência: c.month,
          Vencimento: D.dateBR(c.due),
          "Original (R$)": c.original / 100,
          "Devido (R$)": c.amount / 100,
          "Pago (R$)": D.paid(s, c) / 100,
          "Pendente (R$)": D.balance(s, c) / 100,
          Status: D.chargeStatus(s, c),
        }))
      : rows.map((r) => ({
          Data: D.dateBR(r.date),
          Descrição: r.description,
          Tipo: r.type,
          "Frequência da despesa": r.type === "Despesa" ? r.expenseFrequency || "Única" : "",
          "Categoria financeira":
            r.financialCategoryId === "mensalidades"
              ? "Mensalidades"
              : s.financialCategories.find(
                  (c) => c.id === r.financialCategoryId,
                )?.name || "—",
          "Categoria esportiva": catName(s, r.categoryId),
          Atleta: athleteName(s, r.athleteId),
          "Valor (R$)": r.amount / 100,
          Forma: r.method,
          Status: r.status,
        }));
  return (
    <>
      {s.payments.some(p=>p.imported&&!p.date&&!p.cancelled)&&<p className="form-hint">As movimentações de caixa incluem recebimentos com data conhecida. Quitações da planilha sem data permanecem no relatório de mensalidades.</p>}
      <section className="panel report-filter">
        <div className="panel-heading">
          <h2>
            <SlidersHorizontal size={18} />
            Filtros do relatório
          </h2>
          <button
            className="text-button"
            onClick={() => {
              setF({
                start: "",
                end: "",
                category: "",
                financialCategory: "",
                type: "",
                status: "",
                method: "",
                athlete: "",
              });
            }}
          >
            Limpar filtros
          </button>
        </div>
        <div className="report-filter-grid">
          <Field label="De">
            <BRDateInput
              type="date"
              value={f.start}
              onChange={(e) => update("start", e.target.value)}
            />
          </Field>
          <Field label="Até">
            <BRDateInput
              type="date"
              value={f.end}
              min={f.start}
              onChange={(e) => update("end", e.target.value)}
            />
          </Field>
          <Field label="Categoria / turma">
            <CategorySelect
              s={s}
              value={f.category}
              onChange={(v) => update("category", v)}
            />
          </Field>
          <Field label="Categoria financeira">
            <select
              value={f.financialCategory}
              onChange={(e) => update("financialCategory", e.target.value)}
            >
              <option value="">Todas</option>
              <option value="mensalidades">Mensalidades</option>
              {s.financialCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Tipo">
            <select
              value={f.type}
              onChange={(e) => update("type", e.target.value)}
            >
              <option value="">Todos</option>
              <option>Receita</option>
              <option>Despesa</option>
            </select>
          </Field>
          <Field label="Status">
            <select
              value={f.status}
              onChange={(e) => update("status", e.target.value)}
            >
              <option value="">Todos</option>
              {(mode === "Mensalidades"
                ? [
                    "Pago",
                    "Pendente",
                    "Parcialmente pago",
                    "Atrasado",
                    "Isento",
                  ]
                : ["Realizado", "Pendente"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Forma de pagamento">
            <select
              value={f.method}
              onChange={(e) => update("method", e.target.value)}
            >
              <option value="">Todas</option>
              {s.settings.methods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Atleta">
            <select
              value={f.athlete}
              onChange={(e) => update("athlete", e.target.value)}
            >
              <option value="">Todos</option>
              {s.athletes.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Atalho: mês">
            <BRDateInput
              type="month"
              onChange={(e) => {
                if (e.target.value)
                  setF({
                    ...f,
                    start: e.target.value + "-01",
                    end: D.dueDate(e.target.value, 31),
                  });
              }}
            />
          </Field>
          <Field label="Atalho: ano">
            <input
              type="number"
              min="1900"
              max="2200"
              placeholder="AAAA"
              onChange={(e) => {
                const y = Number(e.target.value);
                if (y >= 1900 && y <= 2200)
                  setF({ ...f, start: `${y}-01-01`, end: `${y}-12-31` });
              }}
            />
          </Field>
        </div>
      </section>
      <div className="tabs">
        {["Movimentações", "Mensalidades"].map((t) => (
          <button
            key={t}
            className={mode === t ? "active" : ""}
            onClick={() => {
              setMode(t);
              update("status", "");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {mode === "Movimentações" ? (
        <Stats
          items={[
            {
              label: "Receitas recebidas",
              value: D.money(income),
              positive: true,
            },
            { label: "Despesas realizadas", value: D.money(expense) },
            {
              label: "Saldo realizado",
              value: D.money(income - expense),
              positive: income >= expense,
            },
            {
              label: "Receitas no período anterior",
              value: D.money(previous),
              hint: previous
                ? `${Math.round(((income - previous) / previous) * 100)}% de variação`
                : "Sem base para variação percentual",
            },
          ]}
        />
      ) : (
        <>
          <Stats
            items={[
              { label: "Esperado nas cobranças", value: D.money(expected) },
              {
                label: "Recebido nas cobranças",
                value: D.money(charges.reduce((n, c) => n + D.paid(s, c), 0)),
                positive: true,
              },
              { label: "Saldo pendente", value: D.money(pending) },
              {
                label: "Saldo vencido",
                value: D.money(overdue),
                hint: `${new Set(late.map((c) => c.athleteId)).size} atletas · ${expected ? Math.round((overdue / expected) * 100) : 0}% por valor`,
              },
            ]}
          />
          <p className="form-hint">
            Mensalidades usam a data de vencimento; recebido inclui todos os
            pagamentos vinculados, independentemente da data. Com filtro de
            forma, são exibidas cobranças que tiveram pagamentos nessa forma.
            Valores em aberto ainda não têm forma de pagamento.
          </p>
        </>
      )}
      {mode === "Movimentações" && chart.length > 0 && (
        <section className="panel chart-panel">
          <div className="panel-heading">
            <h2>Receitas versus despesas no período</h2>
          </div>
          <div className="chart">
            <ResponsiveContainer>
              <BarChart data={chart}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip formatter={(v) => D.money(Number(v) * 100)} />
                <Legend />
                <Bar dataKey="Receitas" fill="#17815c" />
                <Bar dataKey="Despesas" fill="#a7b6b0" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      )}
      <section className="panel" style={{ marginTop: 20 }}>
        <div className="panel-heading">
          <div>
            <h2>Detalhamento · {mode.toLowerCase()}</h2>
            <p>Os arquivos exportados respeitam os filtros atuais.</p>
          </div>
          <div className="inline">
            <ExportButtons
              onExport={(format) =>
                safely(() =>
                  exportTable(exportRows(), "relatorio-financeiro", format),
                )
              }
            />
            <button className="secondary" onClick={() => window.print()}>
              Imprimir / PDF
            </button>
          </div>
        </div>
        {exportRows().length ? (
          <>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    {Object.keys(exportRows()[0]).map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {exportRows().map((r, i) => (
                    <tr
                      key={i}
                      className={
                        i < (page - 1) * 20 || i >= page * 20 ? "print-row" : ""
                      }
                    >
                      {Object.entries(r).map(([k, v]) => (
                        <td key={k}>
                          {k.includes("(R$)")
                            ? D.money(Number(v) * 100)
                            : String(v)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              total={exportRows().length}
              onChange={setPage}
            />
          </>
        ) : (
          <Empty
            title="Nenhum registro para os filtros"
            text="Ajuste o período ou registre movimentações e mensalidades."
          />
        )}
      </section>
    </>
  );
}
