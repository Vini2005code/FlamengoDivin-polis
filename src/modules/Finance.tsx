import { CircleHelp, Pencil, Plus, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import * as D from "../domain";
import { exportTable } from "../files";
import {
  athleteName,
  CategorySelect,
  catName,
  Confirm,
  formValue,
  type Common,
  type Mutate,
} from "../shared";
import {
  Badge,
  Empty,
  ExportButtons,
  Field,
  Modal,
  Pagination,
  SearchBox,
  Stats,
} from "../ui";
export function Finance({
  s,
  mutate,
  notify,
  safely,
  month,
  setMonth,
  focus,
}: Common & { month: string; setMonth: (m: string) => void; focus: string }) {
  const [tab, setTab] = useState("Mensalidades");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState(focus ? athleteName(s, focus) : "");
  const [status, setStatus] = useState("");
  const [expenseFilter, setExpenseFilter] = useState("");
  const [payment, setPayment] = useState<D.Charge | null>(null);
  const [movement, setMovement] = useState<D.Movement | null>(null);
  const [editCharge, setEditCharge] = useState<D.Charge | null>(null);
  const [confirm, setConfirm] = useState<{
    title: string;
    text: string;
    action: () => void;
  } | null>(null);
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [month, category, query, status, tab, expenseFilter]);
  const generation = D.chargeGenerationPreview(s, month);
  const generationTotal = generation.eligible.reduce((n, a) => n + D.finalAmount(a), 0);
  const isMovementTab = tab === "Despesas" || tab === "Outras receitas";
  const charges = s.charges.filter(
    (c) =>
      c.month === month &&
      (!category || c.categoryId === category) &&
      (!query ||
        D.normalize(athleteName(s, c.athleteId)).includes(
          D.normalize(query),
        )) &&
      (!status || D.chargeStatus(s, c) === status),
  );
  const periodMovements = s.movements.filter(
    (m) =>
      m.date.slice(0, 7) === month &&
      (!category || m.categoryId === category) &&
      (!query ||
        D.normalize(m.description + " " + athleteName(s, m.athleteId)).includes(
          D.normalize(query),
        )) &&
      (!status || m.status === status),
  );
  const expenses = periodMovements.filter(m => m.type === "Despesa");
  const movements = periodMovements.filter(m =>
    tab === "Despesas"
      ? m.type === "Despesa" && (!expenseFilter || D.expenseFrequency(m) === expenseFilter)
      : m.type === "Receita",
  );
  const expenseTotal = (frequency: "Mensal" | "Única") => expenses.filter(m => m.status !== "Cancelado" && D.expenseFrequency(m) === frequency).reduce((n, m) => n + m.amount, 0);
  const chargeIds = charges.map((c) => c.id);
  const payments = s.payments.filter((p) => chargeIds.includes(p.chargeId));
  const newMove = (type: D.Movement["type"]): D.Movement => ({
    id: D.uid(),
    type,
    description: "",
    financialCategoryId: "",
    categoryId: "",
    athleteId: "",
    amount: 0,
    date: D.dueDate(month, Number(D.today().slice(8))),
    method: s.settings.methods[0],
    status: "Realizado",
    notes: "",
    expenseFrequency: type === "Despesa" ? expenseFilter === "Mensal" ? "Mensal" : "Única" : undefined,
  });
  const exportRows = () =>
    tab === "Mensalidades"
      ? charges.map((c) => ({
          Atleta: athleteName(s, c.athleteId),
          Categoria: catName(s, c.categoryId),
          Competência: c.month,
          Vencimento: D.dateBR(c.due),
          "Original (R$)": c.original / 100,
          "Devido (R$)": c.amount / 100,
          "Pago (R$)": D.paid(s, c) / 100,
          "Saldo (R$)": D.balance(s, c) / 100,
          Status: D.chargeStatus(s, c),
        }))
      : tab === "Pagamentos"
        ? payments.map((p) => ({
            Atleta: athleteName(
              s,
              s.charges.find((c) => c.id === p.chargeId)!.athleteId,
            ),
            Data: D.dateBR(p.date),
            "Valor (R$)": p.amount / 100,
            Forma: p.method,
            Status: p.cancelled ? "Estornado" : "Realizado",
            Observação: p.notes,
          }))
        : movements.map((m) => ({
            Descrição: m.description,
            Tipo: m.type,
            "Frequência da despesa": m.type === "Despesa" ? D.expenseFrequency(m) : "",
            Data: D.dateBR(m.date),
            Categoria:
              s.financialCategories.find((c) => c.id === m.financialCategoryId)
                ?.name || "—",
            "Valor (R$)": m.amount / 100,
            Status: m.status,
            Forma: m.method,
          }));
  return (
    <>
      <div className="toolbar">
        <div className="inline">
          <input
            type="month"
            required
            aria-label="Competência financeira"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
          <CategorySelect s={s} value={category} onChange={setCategory} />
        </div>
        <div className="inline">
          <button
            className="secondary"
            onClick={() => setMovement(newMove(tab === "Outras receitas" ? "Receita" : "Despesa"))}
          >
            <Plus size={17} />
            {tab === "Despesas" ? "Nova despesa" : tab === "Outras receitas" ? "Nova receita" : "Receita ou despesa"}
          </button>
          {tab === "Mensalidades" && <button
            disabled={!generation.eligible.length}
            onClick={() =>
              setConfirm({
                title: "Gerar mensalidades?",
                text: `Novas cobranças de ${month}: ${generation.eligible.length}, no total de ${D.money(generationTotal)}. A geração considera atletas ativos de todas as categorias com valor definido, aplicando descontos e bolsas. Cobranças existentes preservadas: ${generation.existing}. A ação não registra pagamentos nem envia boletos.`,
                action: async () => {
                  let n = 0;
                  const ok = await mutate((s) => {
                    n = D.generateCharges(s, month);
                    D.log(s, "Geração de mensalidades", month, null, {
                      count: n,
                      month,
                    });
                  }, "Geração concluída. Cobranças existentes foram preservadas.");
                  if (ok) {
                    notify(`${n} mensalidade(s) gerada(s).`);
                    setConfirm(null);
                  }
                },
              })
            }
          >
            <Plus size={17} />
            Gerar mensalidades
          </button>}
        </div>
      </div>
      <button className="secondary" onClick={async()=>{if(!window.confirm("Gerar cobranças extras do mês selecionado?"))return;let n=0;await mutate(s=>{n=D.generateExtraCharges(s,month);D.log(s,"Cobranças extras",month,null,{count:n});});notify(`${n} cobranças extras geradas.`);}}>Gerar cobranças das turmas extras</button>
      <Stats
        items={tab === "Despesas" ? [
          { label: "Despesas mensais", value: D.money(expenseTotal("Mensal")), hint: "Recorrentes no mês selecionado" },
          { label: "Despesas únicas", value: D.money(expenseTotal("Única")), hint: "Gastos pontuais do mês" },
          { label: "Despesas pagas", value: D.money(expenses.filter(m => m.status === "Realizado").reduce((n, m) => n + m.amount, 0)) },
          { label: "Despesas pendentes", value: D.money(expenses.filter(m => m.status === "Pendente").reduce((n, m) => n + m.amount, 0)) },
        ] : tab === "Outras receitas" ? [
          { label: "Receitas previstas", value: D.money(movements.filter(m => m.status !== "Cancelado").reduce((n, m) => n + m.amount, 0)) },
          { label: "Receitas recebidas", value: D.money(movements.filter(m => m.status === "Realizado").reduce((n, m) => n + m.amount, 0)), positive: true },
          { label: "Receitas pendentes", value: D.money(movements.filter(m => m.status === "Pendente").reduce((n, m) => n + m.amount, 0)) },
          { label: "Receitas canceladas", value: D.money(movements.filter(m => m.status === "Cancelado").reduce((n, m) => n + m.amount, 0)) },
        ] : [
          {
            label: "Total esperado",
            value: D.money(charges.reduce((n, c) => n + c.amount, 0)),
          },
          {
            label: "Recebido nas cobranças",
            value: D.money(charges.reduce((n, c) => n + D.paid(s, c), 0)),
            positive: true,
          },
          {
            label: "Saldo pendente",
            value: D.money(charges.reduce((n, c) => n + D.balance(s, c), 0)),
          },
          {
            label: "Descontos e bolsas",
            value: D.money(
              charges.reduce((n, c) => n + c.original - c.amount, 0),
            ),
          },
        ]}
      />
      <div className="tabs finance-tabs">
        {["Mensalidades", "Pagamentos", "Despesas", "Outras receitas"].map((t) => (
          <button
            key={t}
            className={t === tab ? "active" : ""}
            onClick={() => {
              setTab(t);
              setStatus("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {tab === "Mensalidades" && <div className="charge-generation-guide">
        <CircleHelp size={21} aria-hidden="true" />
        <div><strong>Como funciona gerar mensalidades?</strong><p>Cria as cobranças do mês selecionado com o valor, desconto e vencimento de cada atleta ativo. Depois, use <b>Receber</b> para registrar o pagamento. Nenhum boleto ou mensagem é enviado.</p>
          <div className="charge-generation-summary"><span><b>{generation.eligible.length}</b> {generation.eligible.length === 1 ? "pronta" : "prontas"} para gerar · {D.money(generationTotal)}</span><span><b>{generation.existing}</b> {generation.existing === 1 ? "já gerada" : "já geradas"}</span>{generation.missingData > 0 && <span className="generation-pending"><b>{generation.missingData}</b> com mensalidade a definir</span>}</div>
          {generation.missingData > 0 && <p>Complete o valor da mensalidade no cadastro desses atletas. Valores marcados como “a definir” ficam fora da geração.</p>}
        </div>
      </div>}
      <section className="panel">
        {tab === "Despesas" && <div className="expense-directory-heading"><div><h2>Despesas do mês</h2><p>Mensais são gastos recorrentes; únicas são gastos pontuais. Cada lançamento pertence ao mês informado.</p></div><div className="view-switch" role="group" aria-label="Frequência das despesas">{[{value:"",label:"Todas"},{value:"Mensal",label:"Mensais"},{value:"Única",label:"Únicas"}].map(item => <button key={item.label} className={expenseFilter === item.value ? "selected" : ""} aria-pressed={expenseFilter === item.value} onClick={() => setExpenseFilter(item.value)}>{item.label}<span>{expenses.filter(m => !item.value || D.expenseFrequency(m) === item.value).length}</span></button>)}</div></div>}
        <div className="table-filters">
          <SearchBox
            value={query}
            onChange={setQuery}
            placeholder="Buscar atleta ou descrição"
          />
          <select
            aria-label="Status financeiro"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="">Todos os status</option>
            {(isMovementTab
              ? ["Realizado", "Pendente", "Cancelado"]
              : ["Pago", "Pendente", "Parcialmente pago", "Atrasado", "Isento"]
            ).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <ExportButtons
            onExport={(f) =>
              safely(() => exportTable(exportRows(), "financeiro", f))
            }
          />
        </div>
        {tab === "Mensalidades" &&
          (charges.length ? (
            <>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Atleta / competência</th>
                      <th>Vencimento</th>
                      <th>Original</th>
                      <th>Devido</th>
                      <th>Já pago</th>
                      <th>Saldo</th>
                      <th>Situação</th>
                      <th>Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {charges.slice((page - 1) * 20, page * 20).map((c) => (
                      <tr key={c.id}>
                        <td>
                          <strong>{athleteName(s, c.athleteId)}</strong>
                          <small>
                            {c.month} · {c.extraId ? "Extra: " : "Mensalidade: "}{catName(s, c.categoryId)}
                          </small>
                        </td>
                        <td>{D.dateBR(c.due)}</td>
                        <td>{D.money(c.original)}</td>
                        <td>{D.money(c.amount)}</td>
                        <td>{D.money(D.paid(s, c))}</td>
                        <td>{D.money(D.balance(s, c))}</td>
                        <td>
                          <Badge>{D.chargeStatus(s, c)}</Badge>
                          {D.paid(s, c) > 0 && D.balance(s, c) > 0 && (
                            <small>Pagamento parcial</small>
                          )}
                        </td>
                        <td>
                          <div className="inline">
                            {D.balance(s, c) > 0 && (
                              <button
                                className="compact"
                                onClick={() => setPayment(c)}
                              >
                                Receber
                              </button>
                            )}
                            <button
                              className="icon-button"
                              aria-label="Ajustar mensalidade"
                              onClick={() => setEditCharge(c)}
                            >
                              <Pencil size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={page}
                total={charges.length}
                onChange={setPage}
              />
            </>
          ) : (
            <Empty
              title="Nenhuma mensalidade neste período"
              text="Cadastre atletas e gere as mensalidades do mês. A geração nunca duplica cobranças existentes."
            />
          ))}
        {tab === "Pagamentos" &&
          (payments.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Atleta</th>
                    <th>Pagamento</th>
                    <th>Competência</th>
                    <th>Valor</th>
                    <th>Forma</th>
                    <th>Status</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => {
                    const c = s.charges.find((c) => c.id === p.chargeId)!;
                    return (
                      <tr key={p.id}>
                        <td>
                          {athleteName(s, c.athleteId)}
                          <small>{p.notes}</small>
                        </td>
                        <td>{D.dateBR(p.date)}</td>
                        <td>{c.month}</td>
                        <td>{D.money(p.amount)}</td>
                        <td>{p.method}</td>
                        <td>
                          <Badge>
                            {p.cancelled ? "Estornado" : "Realizado"}
                          </Badge>
                        </td>
                        <td>
                          {!p.cancelled && (
                            <button
                              className="secondary compact"
                              onClick={() =>
                                setConfirm({
                                  title: "Estornar pagamento?",
                                  text: "O pagamento será preservado no histórico e o saldo da mensalidade será recalculado. Para corrigir um pagamento, estorne e registre novamente.",
                                  action: async () => {
                                    if (
                                      await mutate((s) => {
                                        const x = s.payments.find(
                                          (x) => x.id === p.id,
                                        )!;
                                        const before = { ...x };
                                        x.cancelled = true;
                                        D.log(
                                          s,
                                          "Estorno de pagamento",
                                          c.id,
                                          before,
                                          x,
                                        );
                                      })
                                    )
                                      setConfirm(null);
                                  },
                                })
                              }
                            >
                              <RotateCcw size={15} />
                              Estornar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title="Nenhum pagamento registrado"
              text="Use Receber em uma mensalidade para registrar um pagamento integral ou parcial."
            />
          ))}
        {isMovementTab &&
          (movements.length ? (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Descrição</th>
                    <th>{tab === "Despesas" ? "Frequência" : "Tipo"}</th>
                    <th>Categoria financeira</th>
                    <th>Data</th>
                    <th>Valor</th>
                    <th>Status</th>
                    <th>Ação</th>
                  </tr>
                </thead>
                <tbody>
                  {movements.map((m) => (
                    <tr key={m.id}>
                      <td>{m.description}</td>
                      <td>{m.type === "Despesa" ? <span className={`expense-frequency ${D.expenseFrequency(m) === "Mensal" ? "is-monthly" : ""}`}>{D.expenseFrequency(m)}</span> : m.type}</td>
                      <td>
                        {s.financialCategories.find(
                          (c) => c.id === m.financialCategoryId,
                        )?.name || "Sem categoria"}
                      </td>
                      <td>{D.dateBR(m.date)}</td>
                      <td>{D.money(m.amount)}</td>
                      <td>
                        <Badge>{m.status}</Badge>
                      </td>
                      <td>
                        {m.status !== "Cancelado" && (
                          <button
                            className="icon-button"
                            aria-label={`Editar ${m.description}`}
                            onClick={() => setMovement(m)}
                          >
                            <Pencil size={17} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title={tab === "Despesas" ? expenseFilter ? `Nenhuma despesa ${expenseFilter === "Mensal" ? "mensal" : "única"} neste período` : "Nenhuma despesa neste período" : "Nenhuma outra receita neste período"}
              text={tab === "Despesas" ? "Cadastre um gasto e escolha se ele é mensal ou único." : "Registre outras entradas. As mensalidades recebidas aparecem automaticamente nos relatórios."}
            />
          ))}
      </section>
      {payment && (
        <Modal title="Registrar pagamento" onClose={() => setPayment(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const p: D.Payment = {
                id: D.uid(),
                chargeId: payment.id,
                amount: D.cents(f.get("amount")),
                date: formValue(f, "date"),
                method: formValue(f, "method"),
                notes: formValue(f, "notes"),
                cancelled: false,
              };
              if (
                await mutate((s) => {
                  D.addPayment(s, p);
                  D.log(s, "Registro de pagamento", p.chargeId, null, p);
                }, "Pagamento registrado. O saldo foi atualizado.")
              )
                setPayment(null);
            }}
          >
            <div className="form-grid">
              <p className="span-2">
                {athleteName(s, payment.athleteId)} · {payment.month}
                <br />
                Saldo restante:{" "}
                <strong>{D.money(D.balance(s, payment))}</strong>
              </p>
              <Field label="Valor recebido (R$) *">
                <input
                  autoFocus
                  type="number"
                  name="amount"
                  min="0.01"
                  max={D.balance(s, payment) / 100}
                  step="0.01"
                  required
                  defaultValue={D.balance(s, payment) / 100}
                />
              </Field>
              <Field label="Data do pagamento *">
                <input
                  type="date"
                  name="date"
                  max={D.today()}
                  defaultValue={D.today()}
                  required
                />
              </Field>
              <Field label="Forma de pagamento">
                <select name="method">
                  {s.settings.methods.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </Field>
              <Field label="Observação" wide>
                <textarea name="notes" />
              </Field>
              <p className="form-hint span-2">
                Para pagamentos parciais, informe apenas o valor recebido agora.
              </p>
            </div>
            <footer className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setPayment(null)}
              >
                Cancelar
              </button>
              <button type="submit">Confirmar pagamento</button>
            </footer>
          </form>
        </Modal>
      )}
      {editCharge && (
        <Modal title="Ajustar mensalidade" onClose={() => setEditCharge(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const amount = D.cents(f.get("amount"));
              if (
                await mutate((s) => {
                  const c = s.charges.find((c) => c.id === editCharge.id)!;
                  if (amount < D.paid(s, c) || amount > c.original)
                    throw new Error(
                      "O valor devido deve ficar entre o total pago e o valor original.",
                    );
                  const before = { ...c };
                  c.amount = amount;
                  c.due = formValue(f, "due");
                  c.notes = formValue(f, "notes");
                  D.log(s, "Ajuste de mensalidade", c.id, before, c);
                })
              )
                setEditCharge(null);
            }}
          >
            <div className="form-grid">
              <p className="span-2">
                Original preservado: {D.money(editCharge.original)}. Para
                isenção, informe zero.
              </p>
              <Field label="Valor final devido (R$)">
                <input
                  type="number"
                  min={D.paid(s, editCharge) / 100}
                  max={editCharge.original / 100}
                  step="0.01"
                  required
                  name="amount"
                  defaultValue={editCharge.amount / 100}
                />
              </Field>
              <Field label="Vencimento">
                <input
                  type="date"
                  required
                  name="due"
                  defaultValue={editCharge.due}
                />
              </Field>
              <Field label="Motivo do ajuste *" wide>
                <textarea
                  name="notes"
                  required
                  defaultValue={editCharge.notes}
                />
              </Field>
            </div>
            <footer className="modal-footer">
              <button
                type="button"
                className="secondary"
                onClick={() => setEditCharge(null)}
              >
                Cancelar
              </button>
              <button>Salvar ajuste</button>
            </footer>
          </form>
        </Modal>
      )}
      {movement && (
        <MovementForm
          s={s}
          movement={movement}
          mutate={mutate}
          onClose={() => setMovement(null)}
        />
      )}
      {confirm && (
        <Confirm
          {...confirm}
          onClose={() => setConfirm(null)}
          onConfirm={confirm.action}
        />
      )}
    </>
  );
}

function MovementForm({
  s,
  movement: m,
  mutate,
  onClose,
}: {
  s: D.State;
  movement: D.Movement;
  mutate: Mutate;
  onClose: () => void;
}) {
  const [type, setType] = useState(m.type);
  return (
    <Modal title="Receita ou despesa" onClose={onClose} wide>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const item = {
            ...m,
            type,
            expenseFrequency: type === "Despesa" ? formValue(f, "expenseFrequency") as "Mensal" | "Única" : undefined,
            ...Object.fromEntries(
              [
                "description",
                "financialCategoryId",
                "categoryId",
                "athleteId",
                "date",
                "method",
                "status",
                "notes",
              ].map((k) => [k, formValue(f, k)]),
            ),
            amount: D.cents(f.get("amount")),
          } as D.Movement;
          if (
            await mutate((s) => {
              if (item.amount <= 0)
                throw new Error("Informe um valor positivo.");
              const i = s.movements.findIndex((x) => x.id === m.id);
              D.log(
                s,
                i < 0
                  ? "Criação de movimentação"
                  : "Correção / cancelamento de movimentação",
                item.id,
                i < 0 ? null : s.movements[i],
                item,
              );
              if (i < 0) s.movements.push(item);
              else s.movements[i] = item;
            })
          )
            onClose();
        }}
      >
        <div className="form-grid">
          <Field label="Tipo">
            <select
              value={type}
              onChange={(e) => setType(e.target.value as D.Movement["type"])}
            >
              <option>Receita</option>
              <option>Despesa</option>
            </select>
          </Field>
          <Field label="Categoria financeira">
            <select
              name="financialCategoryId"
              key={type}
              defaultValue={type === m.type ? m.financialCategoryId : ""}
            >
              <option value="">Sem categoria</option>
              {s.financialCategories
                .filter(
                  (c) =>
                    c.type === type &&
                    (c.active || c.id === m.financialCategoryId),
                )
                .map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </Field>
          <Field label="Descrição *" wide>
            <input name="description" required defaultValue={m.description} />
          </Field>
          {type === "Despesa" && <Field label="Frequência da despesa" wide>
            <select name="expenseFrequency" aria-label="Frequência da despesa" aria-describedby="expense-frequency-hint" defaultValue={D.expenseFrequency(m)}><option value="Mensal">Mensal</option><option value="Única">Única</option></select>
            <small id="expense-frequency-hint" className="expense-frequency-hint">Mensal: aluguel, salários e outros gastos recorrentes. Única: compra de material ou outro gasto pontual. A classificação não cria lançamentos automaticamente em outros meses.</small>
          </Field>}
          <Field label="Valor (R$) *">
            <input
              type="number"
              name="amount"
              min="0.01"
              step="0.01"
              required
              defaultValue={m.amount / 100}
            />
          </Field>
          <Field label="Data *">
            <input type="date" name="date" required defaultValue={m.date} />
          </Field>
          <Field label="Forma de pagamento">
            <select name="method" defaultValue={m.method}>
              {s.settings.methods.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select name="status" defaultValue={m.status}>
              {["Realizado", "Pendente", "Cancelado"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </Field>
          <Field label="Categoria esportiva">
            <select name="categoryId" defaultValue={m.categoryId}>
              <option value="">Sem associação</option>
              {s.categories.map((c) => (
                <option value={c.id} key={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Atleta associado">
            <select name="athleteId" defaultValue={m.athleteId}>
              <option value="">Sem associação</option>
              {s.athletes.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Observações / motivo da correção" wide>
            <textarea
              name="notes"
              required={s.movements.some((x) => x.id === m.id)}
              defaultValue={m.notes}
            />
          </Field>
          <p className="form-hint span-2">
            Registre mensalidades pela opção Receber, para evitar duplicar
            receitas. Alterações e cancelamentos ficam no histórico.
          </p>
        </div>
        <footer className="modal-footer">
          <button type="button" className="secondary" onClick={onClose}>
            Cancelar
          </button>
          <button>Salvar movimentação</button>
        </footer>
      </form>
    </Modal>
  );
}
