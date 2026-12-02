import * as XLSX from "xlsx";
import {
  addPayment,
  cents,
  findDuplicates,
  log,
  newAthlete,
  normalize,
  saveAthlete,
  today,
  uid,
  validDate,
  type Athlete,
  type State,
} from "./domain";
export { XLSX };
export function exportTable(
  rows: Record<string, unknown>[],
  name: string,
  format: "xlsx" | "csv",
) {
  if (!rows.length)
    throw new Error("Não há registros para exportar com estes filtros.");
  const safe = rows.map((r) =>
    Object.fromEntries(
      Object.entries(r).map(([k, v]) => [
        k,
        typeof v === "string" && /^[=+@\-\t\r]/.test(v) ? "'" + v : v,
      ]),
    ),
  );
  const ws = XLSX.utils.json_to_sheet(safe);
  ws["!cols"] = Object.keys(safe[0]).map(() => ({ wch: 25 }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Dados");
  XLSX.writeFile(wb, `${name}-${today()}.${format}`, { bookType: format });
}
export const fields = {
  id: "Identificador interno",
  name: "Nome do atleta",
  birth: "Data de nascimento",
  document: "CPF ou RG do atleta",
  category: "Categoria / turma",
  enrolled: "Data de matrícula",
  status: "Status",
  guardian: "Responsável",
  phone: "Telefone",
  fee: "Mensalidade (R$)",
  dueDay: "Dia de vencimento",
  month: "Competência (AAAA-MM)",
  amount: "Valor pago (R$)",
  date: "Data do pagamento",
  method: "Forma de pagamento",
  notes: "Observações",
};
export type ImportField = keyof typeof fields;
const aliases: Record<ImportField, string[]> = {
  id: ["id", "identificador", "codigo", "identificador interno"],
  name: ["nome", "nome do atleta", "aluno", "atleta", "nome completo"],
  birth: ["nascimento", "data de nascimento", "data nascimento"],
  document: ["cpf", "rg", "cpf ou rg", "cpf/rg", "cpf ou rg do atleta", "cpf do atleta", "rg do atleta", "documento do atleta"],
  category: ["categoria", "turma", "categoria / turma"],
  enrolled: ["matricula", "data de matricula"],
  status: ["status", "situacao"],
  guardian: ["responsavel", "nome do responsavel"],
  phone: ["telefone", "celular", "telefone do responsavel"],
  fee: ["mensalidade", "valor mensalidade", "mensalidade (r$)"],
  dueDay: ["vencimento", "dia de vencimento"],
  month: ["competencia", "mes", "competencia (aaaa-mm)"],
  amount: ["valor", "valor pago", "pagamento", "valor pago (r$)"],
  date: ["data", "data pagamento", "data do pagamento"],
  method: ["forma de pagamento", "forma", "metodo"],
  notes: ["observacoes", "observacao"],
};
export function autoMap(headers: string[]) {
  return Object.fromEntries(
    Object.entries(aliases).map(([field, names]) => [
      field,
      headers.find((h) => names.includes(normalize(h))) || "",
    ]),
  ) as Record<ImportField, string>;
}
export function parseDate(v: unknown) {
  if (v === undefined || v === null || v === "") return "";
  if (typeof v === "number") {
    const d = XLSX.SSF.parse_date_code(v);
    if (!d) throw new Error("Data inválida");
    return `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}`;
  }
  const s = String(v).trim();
  if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split("/");
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")}`;
  }
  if (!validDate(s)) throw new Error("Data inválida: " + s);
  return s;
}
export type ImportPlan = {
  row: number;
  data: Record<string, unknown>;
  athlete?: Athlete;
  payment?: {
    athleteId: string;
    month: string;
    amount: number;
    date: string;
    method: string;
    notes: string;
  };
  candidates: Athlete[];
  action: "new" | "update" | "ignore" | "review";
  target: string;
  errors: string[];
};
export function planImport(
  s: State,
  rows: Record<string, unknown>[],
  mapping: Record<ImportField, string>,
  mode: "athletes" | "payments",
): ImportPlan[] {
  const seen = new Set<string>();
  const batch: Athlete[] = [];
  const paymentPreview=structuredClone(s);
  return rows.map((raw, i) => {
    const data = Object.fromEntries(
      Object.keys(fields).map((k) => [k, raw[mapping[k as ImportField]] ?? ""]),
    );
    const plan: ImportPlan = {
      row: i + 2,
      data,
      candidates: [],
      action: "new",
      target: "",
      errors: [],
    };
    try {
      if (mode === "athletes") {
        if (!String(data.name).trim()) throw new Error("Nome obrigatório.");
        const cat = String(data.category).trim();
        const category = s.categories.find(
          (c) => normalize(c.name) === normalize(cat),
        );
        if (cat && !category)
          throw new Error(
            `Categoria “${cat}” não cadastrada. Crie-a antes de importar.`,
          );
        const a = {
          ...newAthlete(s.settings),
          id: String(data.id || uid()),
          name: String(data.name).trim(),
          birth: parseDate(data.birth),
          document: String(data.document).trim(),
          enrolled: parseDate(data.enrolled) || today(),
          categoryId: category?.id || "",
          guardian: String(data.guardian),
          phone: String(data.phone),
          fee: cents(data.fee),
          feeUnknown: data.fee==='',
          dueDay: Number(data.dueDay || s.settings.dueDay),
          notes: String(data.notes),
        };
        if (data.status) {
          const status = ["Ativo", "Inativo", "Aguardando matrícula"].find(
            (x) => normalize(x) === normalize(String(data.status)),
          );
          if (!status) throw new Error("Status desconhecido.");
          a.status = status as Athlete["status"];
        }
        const check = structuredClone(s);
        check.athletes = [];
        saveAthlete(check, a, true);
        plan.athlete = a;
        plan.candidates = findDuplicates(
          { ...s, athletes: [...s.athletes, ...batch] },
          a,
        );
        batch.push(a);
        const existing = plan.candidates.filter((x) =>
          s.athletes.some((y) => y.id === x.id),
        );
        plan.target = existing[0]?.id || "";
        if (plan.candidates.length) plan.action = "review";
      } else {
        const matches = data.id
          ? s.athletes.filter((a) => a.id === String(data.id))
          : s.athletes.filter(
              (a) => normalize(a.name) === normalize(String(data.name)),
            );
        if (matches.length !== 1)
          throw new Error(
            "Atleta não encontrado ou nome ambíguo. Use o identificador interno.",
          );
        const athleteId = matches[0].id;
        const month = String(data.month).trim();
        const c = s.charges.find(
          (c) => c.athleteId === athleteId && c.month === month,
        );
        if (!c)
          throw new Error(
            "Gere a mensalidade desta competência antes de importar o pagamento.",
          );
        const p = {
          athleteId,
          month,
          amount: cents(data.amount),
          date: parseDate(data.date),
          method: String(data.method || s.settings.methods[0]),
          notes: String(data.notes),
        };
        const key = [athleteId, month, p.amount, p.date, p.method].join("|");
        if (
          seen.has(key) ||
          s.payments.some(
            (x) =>
              !x.cancelled &&
              x.chargeId === c.id &&
              x.amount === p.amount &&
              x.date === p.date &&
              x.method === p.method,
          )
        ) {
          plan.action = "ignore";
          plan.errors.push("Pagamento duplicado: será ignorado.");
        } else {
          addPayment(paymentPreview, {
            id: uid(),
            chargeId: c.id,
            ...p,
            cancelled: false,
          });
        }
        seen.add(key);
        plan.payment = p;
      }
    } catch (e) {
      plan.errors.push((e as Error).message);
      plan.action = "ignore";
    }
    return plan;
  });
}
export function commitImport(s: State, plans: ImportPlan[]) {
  if (plans.some((p) => p.action === "review"))
    throw new Error("Revise todos os conflitos antes de confirmar.");
  let count = 0;
  for (const p of plans) {
    if (p.action === "ignore") continue;
    if (p.errors.length) throw new Error("Há dados inválidos selecionados.");
    if (p.athlete) {
      if (p.action === "update") {
        const original = s.athletes.find((a) => a.id === p.target);
        if (!original)
          throw new Error("Selecione o registro que será atualizado.");
        const updated = { ...original };
        for (const k of [
          "name",
          "birth",
          "document",
          "enrolled",
          "status",
          "guardian",
          "phone",
          "fee",
          "dueDay",
          "notes",
        ] as const) {
          if (p.data[k] !== "" && p.data[k] !== null)
            (updated as any)[k] = p.athlete[k];
        }
        if (p.data.category) updated.categoryId = p.athlete.categoryId;
        if(p.data.fee!=='')updated.feeUnknown=false;
        saveAthlete(s, updated, true);
      } else {
        const athlete = {
          ...p.athlete,
          id: s.athletes.some((a) => a.id === p.athlete!.id)
            ? uid()
            : p.athlete.id,
        };
        saveAthlete(s, athlete, true);
      }
    } else if (p.payment) {
      const c = s.charges.find(
        (c) =>
          c.athleteId === p.payment!.athleteId && c.month === p.payment!.month,
      )!;
      const payment = {
        id: uid(),
        chargeId: c.id,
        amount: p.payment.amount,
        date: p.payment.date,
        method: p.payment.method,
        notes: p.payment.notes,
        cancelled: false,
      };
      addPayment(s, payment);
      log(s, "Importação de pagamento", payment.id, null, payment);
    }
    count++;
  }
  log(s, "Importação de planilha", "import", null, {
    count,
    ignored: plans.length - count,
  });
  return count;
}
