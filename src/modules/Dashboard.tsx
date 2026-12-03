import {athleteInGroup} from "../memberships";
import type {Navigate} from "../navigation";
import {BRDateInput} from "../date-input";
import {
  ArrowUpRight,
  Bell,
  CalendarCheck,
  Users,
  Wallet,
} from "lucide-react";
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
import { CategorySelect, type Common } from "../shared";
import { Empty, Stats } from "../ui";
export function Dashboard({
  s,
  month,
  setMonth,
  category,
  setCategory,
  go,
}: Common & {
  month: string;
  setMonth: (m: string) => void;
  category: string;
  setCategory: (m: string) => void;
  go: Navigate;
}) {
  const athletes = s.athletes.filter(
    (a) => !category || athleteInGroup(a,category),
  );
  const charges = s.charges.filter(
    (c) => c.month === month && (!category || c.categoryId === category),
  );
  const rows = D.reportRows(s, {
    start: month + "-01",
    end: D.dueDate(month, 31),
    category,
    financialCategory: "",
    type: "",
    status: "Realizado",
    method: "",
    athlete: "",
  });
  const income = rows
      .filter((r) => r.type === "Receita")
      .reduce((n, r) => n + r.amount, 0),
    expense = rows
      .filter((r) => r.type === "Despesa")
      .reduce((n, r) => n + r.amount, 0);
  const expected = charges.reduce((n, c) => n + c.amount, 0);
  const pending = charges.reduce((n, c) => n + D.balance(s, c), 0);
  const overdue = charges.filter((c) => D.chargeStatus(s, c) === "Atrasado");
  const late = overdue.reduce((n, c) => n + D.balance(s, c), 0);
  const allAlerts = D.alerts(s).filter(
    (a) => !category || athletes.some((x) => x.id === a.ref),
  );
  const history = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(month + "-15T12:00:00");
    d.setMonth(d.getMonth() - 5 + i);
    const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const r = D.reportRows(s, {
      start: m + "-01",
      end: D.dueDate(m, 31),
      category,
      financialCategory: "",
      type: "",
      status: "Realizado",
      method: "",
      athlete: "",
    });
    return {
      name: d.toLocaleDateString("pt-BR", { month: "short" }),
      Receitas:
        r
          .filter((r) => r.type === "Receita")
          .reduce((n, r) => n + r.amount, 0) / 100,
      Despesas:
        r
          .filter((r) => r.type === "Despesa")
          .reduce((n, r) => n + r.amount, 0) / 100,
      Atletas: athletes.filter((a) => a.enrolled && a.enrolled.slice(0, 7) <= m)
        .length,
    };
  });
  const previous = history[4].Receitas * 100;
  const growth = previous
    ? Math.round(((income - previous) / previous) * 100)
    : null;
  const analysis = D.monthlyAnalysis(s, month, category);
  return (
    <>
      <div className="filterbar">
        <div className="section-kicker">
          <CalendarCheck size={18} />
          Resumo do período
        </div>
        <div className="inline">
          <BRDateInput
            type="month"
            aria-label="Mês do dashboard"
            value={month}
            required
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
          <CategorySelect s={s} value={category} onChange={setCategory} />
        </div>
      </div>
      <Stats
        items={[
          {
            label: "Atletas cadastrados",
            value: athletes.length,
            hint: `${athletes.filter((a) => a.status === "Ativo").length} ativos · ${athletes.filter((a) => a.status === "Inativo").length} inativos`,
          },
          {
            label: "Receita com data de recebimento",
            value: D.money(income),
            hint:
              growth === null
                ? "Sem base de comparação anterior"
                : `${growth > 0 ? "+" : ""}${growth}% em relação ao mês anterior`,
            positive: true,
          },
          {
            label: "Despesas do mês",
            value: D.money(expense),
            hint: "Movimentações realizadas",
          },
          {
            label: "Saldo do período",
            value: D.money(income - expense),
            hint: "Receitas recebidas menos despesas",
            positive: income - expense >= 0,
          },
        ]}
      />
      {s.athletes.some((a) => a.legacy) && (
        <div className="insight" style={{ marginBottom: 22, marginTop: 0 }}>
          <Users size={24} />
          <div>
            <strong>Gestão original incorporada</strong>
            <p>
              {s.athletes.filter((a) => a.legacy).length} cadastros com fontes
              preservadas ·{" "}
              {s.athletes.filter((a) => a.legacy?.issues.length).length} com
              informações a conferir. As condições de mensalidade podem ser ajustadas em cada cadastro.
            </p>
          </div>
          <button className="secondary" onClick={() => go("Todos os atletas")}>
            Conferir cadastros
          </button>
        </div>
      )}
      {s.payments.some(p=>p.imported&&!p.date&&!p.cancelled)&&<p className="form-hint">Quitações da planilha sem data estão nas mensalidades e no histórico. O caixa por período considera apenas recebimentos com data informada.</p>}
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Receitas e despesas</h2>
              <p>A evolução dos últimos seis meses</p>
            </div>
            <span className="subtle">Valores em R$</span>
          </div>
          {history.some((r) => r.Receitas || r.Despesas) ? (
            <div className="chart">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={history} barGap={5}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} />
                  <YAxis axisLine={false} tickLine={false} />
                  <Tooltip formatter={(v) => D.money(Number(v) * 100)} />
                  <Legend />
                  <Bar
                    dataKey="Receitas"
                    fill="#17815c"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Despesas"
                    fill="#a7b6b0"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <Empty
              title="Seu financeiro começa aqui"
              text="Registre pagamentos e despesas para acompanhar a evolução."
            >
              <button className="secondary" onClick={() => go("Financeiro", "", {month,category})}>
                Abrir financeiro
              </button>
            </Empty>
          )}
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Mensalidades do mês</h2>
              <p>Competência {month.split("-").reverse().join("/")}</p>
            </div>
            <Wallet size={20} className="muted" />
          </div>
          <div className="expected">
            <span>Valor esperado</span>
            <strong>{D.money(expected)}</strong>
          </div>
          <div className="progress-track">
            <i
              style={{
                width: `${expected ? Math.min(100, ((expected - pending) / expected) * 100) : 0}%`,
              }}
            />
          </div>
          <div className="summary-list">
            <div>
              <span>
                <i className="dot green" />
                Quitado / isento
              </span>
              <strong>
                {charges.filter((c) => D.balance(s, c) === 0).length}{" "}
                mensalidades
              </strong>
            </div>
            <div>
              <span>
                <i className="dot amber" />
                Em aberto
              </span>
              <strong>{D.money(pending)}</strong>
            </div>
            <div>
              <span>
                <i className="dot red" />
                Valor vencido
              </span>
              <strong className="danger-text">{D.money(late)}</strong>
            </div>
            <div>
              <span>Inadimplência por valor</span>
              <strong>
                {expected ? Math.round((late / expected) * 100) : 0}%
              </strong>
            </div>
          </div>
          <button className="text-button" onClick={() => go("Financeiro", "", {month,category})}>
            Consultar mensalidades <ArrowUpRight size={16} />
          </button>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>O que precisa da minha atenção?</h2>
              <p>Uma visão rápida das pendências</p>
            </div>
            <span className="count">{allAlerts.length}</span>
          </div>
          {allAlerts.length ? (
            <div className="attention-list">
              {allAlerts.slice(0, 4).map((a) => (
                <button
                  key={a.id}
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
                  <div
                    className={
                      "alert-icon " + (a.priority === "Alta" ? "red" : "amber")
                    }
                  >
                    <Bell size={17} />
                  </div>
                  <div>
                    <strong>{a.group}</strong>
                    <span>
                      {a.group === "Financeiro"
                        ? `${a.priority === "Alta" ? "Pendência financeira" : "Mensalidade a conferir"} · ${D.dateBR(a.date)}`
                        : a.group === "Cadastros"
                          ? "Cadastro com informações pendentes"
                          : a.group === "Presença"
                            ? "Frequência abaixo do limite"
                            : "Matrícula neste mês"}
                    </span>
                  </div>
                  <ArrowUpRight size={17} />
                </button>
              ))}
            </div>
          ) : (
            <Empty
              title="Tudo em dia por aqui"
              text="As pendências dos seus registros aparecerão nesta área."
            />
          )}
          <button className="text-button" onClick={() => go("Alertas")}>
            Ver central de alertas <ArrowUpRight size={16} />
          </button>
        </section>
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Atletas por categoria</h2>
              <p>Distribuição dos cadastros</p>
            </div>
            <Users size={20} className="muted" />
          </div>
          {athletes.length ? (
            <div className="category-bars">
              {[
                ...s.categories.map((c) => ({ id: c.id, name: c.name })),
                { id: "", name: "Sem categoria" },
              ]
                .map((c) => ({
                  name: c.name,
                  count: athletes.filter((a) => a.categoryId === c.id).length,
                }))
                .filter((c) => c.count)
                .map((c) => (
                  <div key={c.name}>
                    <div>
                      <span>{c.name}</span>
                      <strong>{c.count} atletas</strong>
                    </div>
                    <div className="progress-track">
                      <i
                        style={{
                          width: `${(c.count / athletes.length) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
            </div>
          ) : (
            <Empty
              title="Monte seus primeiros grupos"
              text="Cadastre categorias e atletas para visualizar a distribuição."
            />
          )}
          <div className="panel-bottom">
            <span>Novas matrículas no mês</span>
            <strong>
              {athletes.filter((a) => a.enrolled.slice(0, 7) === month).length}
            </strong>
          </div>
        </section>
      </div>
      {(analysis.notes.length > 0 || analysis.forecast !== null) && (
        <section className="panel panel-padding" style={{ marginTop: 22 }}>
          <h2>Análise dos registros</h2>
          {analysis.notes.map((note) => (
            <p key={note}>{note}</p>
          ))}
          {analysis.forecast !== null && (
            <p>
              Estimativa de quitação das cobranças desta competência:{" "}
              <strong>{D.money(analysis.forecast)}</strong>. Base:{" "}
              {Math.round(analysis.historicalRate! * 100)}% recebido sobre o
              devido em {analysis.baseMonths} competência(s) dos três meses
              anteriores, com os pagamentos conhecidos hoje. A estimativa não
              garante recebimento nem sua data.
            </p>
          )}
        </section>
      )}
      <section className="panel chart-panel" style={{ marginTop: 20 }}>
        <div className="panel-heading">
          <div>
            <h2>Evolução de matrículas</h2>
            <p>
              Cadastros acumulados até cada mês; inclui atletas hoje inativos
            </p>
          </div>
        </div>
        {athletes.some((a) => a.enrolled) ? (
          <div className="chart small-chart">
            <ResponsiveContainer>
              <BarChart data={history}>
                <XAxis dataKey="name" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="Atletas" fill="#17815c" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="panel-padding muted">
            Sem datas de matrícula informadas para analisar a evolução.
          </p>
        )}
      </section>
    </>
  );
}
