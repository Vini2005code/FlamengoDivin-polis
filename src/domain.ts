export const DEFAULT_LOGO_URL = "/icons/logo-flamengo.png";

export const DEFAULT_SCHOOL_NAME = "Gestão Flamengo Divinópolis";



export type ExtraEnrollment = { categoryId: string; fee: number; dueDay: number; start: string; active: boolean };

export type Activity = { id: string; title: string; date: string; start: string; end: string; location: string; categoryId: string; notes: string; color: string; cancelled: boolean };

export type Athlete = {
  feeMode?: "standard" | "custom";
  additionalCategoryIds?: string[];

  categoryConfirmed?: boolean;

  extras?: ExtraEnrollment[];

  document?: string;

  feeUnknown?: boolean;

  legacy?: {

    birthYear: string;

    father: string;

    fatherPhone: string;

    mother: string;

    motherPhone: string;

    document: string;

    guardianDocument: string;

    feeUnknown: boolean;

    issues: string[];

    sources: { sheet: string; row: number; values: string[] }[];

    financial: { period: string; value: string; sheet: string; row: number }[];

  };

  id: string;

  name: string;

  birth: string;

  categoryId: string;

  enrolled: string;

  status: "Ativo" | "Inativo" | "Aguardando matrícula";

  guardian: string;

  phone: string;

  alternate: string;

  fee: number;

  dueDay: number;

  discountType: "Fixo" | "Percentual" | "Bolsa parcial" | "Isento";

  discount: number;

  position: string;

  foot: string;

  notes: string;

  financialNotes: string;

};

export type Category = {
  birthYear?: number;

  extraFee?: number;

  id: string;

  name: string;

  active: boolean;

  minAge: number;

  maxAge: number;

  teacher: string;

  schedule: string;

  location: string;

  notes: string;

  parentId: string;

};

export type FinancialCategory = {

  id: string;

  name: string;

  type: "Receita" | "Despesa";

  active: boolean;

};

export type Charge = {

  extraId?: string;

  id: string;

  athleteId: string;

  categoryId: string;

  month: string;

  due: string;

  original: number;

  amount: number;

  notes: string;

};

export type Payment = {
  imported?: { sheet: string; row: number; mark: string };

  id: string;

  chargeId: string;

  amount: number;

  date: string;

  method: string;

  notes: string;

  cancelled: boolean;

};

export type Movement = {

  expenseFrequency?: "Mensal" | "Única";

  id: string;

  type: "Receita" | "Despesa";

  description: string;

  financialCategoryId: string;

  categoryId: string;

  athleteId: string;

  amount: number;

  date: string;

  method: string;

  status: "Realizado" | "Pendente" | "Cancelado";

  notes: string;

};

export type Attendance = {

  id: string;

  athleteId: string;

  categoryId: string;

  date: string;

  present: boolean;

  notes: string;

};

export type Audit = {

  id: string;

  date: string;

  action: string;

  entityId: string;

  before: unknown;

  after: unknown;

};

export type Settings = {
  defaultFee?: number;
  feeDefaultsInitialized?: boolean;
  feeSchedule?: {month:string;amount:number}[];
  season?: number;
  cohortInitialized?: boolean;

  name: string;

  info: string;

  logo: string;

  dueDay: number;

  tolerance: number;

  alertDays: number;

  lowAttendance: number;

  methods: string[];

  accent: string;

};

export type State = {

  activities?: Activity[];

  version: 1;

  athletes: Athlete[];

  categories: Category[];

  financialCategories: FinancialCategory[];

  charges: Charge[];

  payments: Payment[];

  movements: Movement[];

  attendance: Attendance[];

  audit: Audit[];

  settings: Settings;

};

export const uid = () => crypto.randomUUID();

export function today() {

  const d = new Date();

  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

}

export const money = (v: number) =>

  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(

    v / 100,

  );

export const dateBR = (s: string) =>

  s ? s.slice(0, 10).split("-").reverse().join("/") : "—";

export const normalize = (s: string) =>

  s

    .normalize("NFD")

    .replace(/[\u0300-\u036f]/g, "")

    .toLowerCase()

    .replace(/\s+/g, " ")

    .trim();

export function cents(value: unknown) {

  const s = String(value ?? "").replace(/R\$|\s/g, "");

  const n = Number(

    s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s,

  );

  if (!Number.isFinite(n) || n < 0 || n > 100000000)

    throw new Error("Valor monetário inválido.");

  return Math.round(n * 100);

}

export function validDate(s: string) {

  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;

  const d = new Date(s + "T12:00:00Z");

  return !isNaN(+d) && d.toISOString().slice(0, 10) === s;

}

export function age(birth: string, at = today()) {

  if (!birth || !validDate(birth) || birth > at) return "—";

  let n = Number(at.slice(0, 4)) - Number(birth.slice(0, 4));

  if (at.slice(5) < birth.slice(5)) n--;

  return n;

}

export function initialState(): State {

  return {

    version: 1,

    athletes: [],

    categories: [],

    financialCategories: [],

    charges: [],

    payments: [],

    movements: [],

    attendance: [],

    audit: [],

    settings: {
      defaultFee: 12000,
      feeDefaultsInitialized: true,

      name: DEFAULT_SCHOOL_NAME,

      info: "",

      logo: "",

      dueDay: 10,

      tolerance: 3,

      alertDays: 5,

      lowAttendance: 70,

      methods: ["Pix", "Dinheiro", "Cartão", "Transferência", "Outro"],

      accent: "#137553",

    },

  };

}

export function newAthlete(settings: Settings): Athlete {
  const currentRule=[...(settings.feeSchedule||[])].filter(r=>r.month<=today().slice(0,7)).sort((a,b)=>b.month.localeCompare(a.month))[0];

  return {

    id: uid(),

    name: "",

    birth: "",

    categoryId: "",

    enrolled: today(),

    status: "Ativo",

    guardian: "",

    phone: "",

    alternate: "",

    fee: currentRule?.amount ?? settings.defaultFee ?? 12000,

    dueDay: settings.dueDay,

    discountType: "Fixo",

    discount: 0,

    position: "",

    foot: "",

    notes: "",

    financialNotes: "",

  };

}

export function athleteDocument(a: Athlete) {

  return a.document ?? a.legacy?.document ?? "";

}

export function finalAmount(a: Athlete) {

  if (a.discountType === "Isento") return 0;

  return Math.max(

    0,

    a.fee -

      (a.discountType === "Fixo"

        ? a.discount

        : Math.round((a.fee * a.discount) / 100)),

  );

}

export function dueDate(month: string, day: number) {

  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month))

    throw new Error("Competência inválida.");

  const [y, m] = month.split("-").map(Number);

  return `${month}-${String(Math.min(day, new Date(y, m, 0).getDate())).padStart(2, "0")}`;

}

export function paid(s: State, c: Charge) {

  return s.payments

    .filter((p) => p.chargeId === c.id && !p.cancelled)

    .reduce((a, p) => a + p.amount, 0);

}

export function balance(s: State, c: Charge) {

  return Math.max(0, c.amount - paid(s, c));

}

export function chargeStatus(s: State, c: Charge, at = today()) {

  if (c.amount === 0) return "Isento";

  if (balance(s, c) === 0) return "Pago";

  const end = new Date(c.due + "T12:00:00Z");

  end.setUTCDate(end.getUTCDate() + s.settings.tolerance);

  if (at > end.toISOString().slice(0, 10)) return "Atrasado";

  return paid(s, c) > 0 ? "Parcialmente pago" : "Pendente";

}

export function chargeGenerationPreview(s: State, month: string) {

  dueDate(month, 1);

  const result = { eligible: [] as Athlete[], existing: 0, missingData: 0, inactive: 0, futureEnrollment: 0 };

  for (const a of s.athletes) {

    if (s.charges.some((c) => c.athleteId === a.id && c.month === month && !c.extraId)) result.existing++;

    else if (a.status !== "Ativo") result.inactive++;

    else if (a.feeUnknown || a.legacy?.feeUnknown) result.missingData++;

    else if (a.enrolled.slice(0, 7) > month) result.futureEnrollment++;

    else result.eligible.push(a);

  }

  return result;

}

export function generateCharges(s: State, month: string) {

  const { eligible } = chargeGenerationPreview(s, month);

  for (const a of eligible) {

    s.charges.push({

      id: uid(),

      athleteId: a.id,

      categoryId: a.categoryId,

      month,

      due: dueDate(month, a.dueDay),

      original: feeForMonth(s,a,month),

      amount: finalAmount({...a,fee:feeForMonth(s,a,month)}),

      notes: a.financialNotes,

    });

  }

  return eligible.length;

}

export function expenseFrequency(m: Movement) {

  return m.expenseFrequency ?? "Única";

}

export function addPayment(s: State, p: Payment) {

  const c = s.charges.find((c) => c.id === p.chargeId);

  if (

    !c ||

    !Number.isSafeInteger(p.amount) ||

    p.amount <= 0 ||

    p.amount > balance(s, c) ||

    !validDate(p.date) ||

    p.date > today()

  )

    throw new Error(

      "Confira a data e o valor: o pagamento deve ser positivo e não exceder o saldo.",

    );

  if (

    s.payments.some(

      (x) =>

        !x.cancelled &&

        x.chargeId === p.chargeId &&

        x.date === p.date &&

        x.amount === p.amount &&

        x.method === p.method,

    )

  )

    throw new Error(

      "Pagamento igual já registrado. Revise o histórico antes de continuar.",

    );

  s.payments.push(p);

}

export function log(

  s: State,

  action: string,

  entityId: string,

  before: unknown,

  after: unknown,

) {

  s.audit.push({

    id: uid(),

    date: new Date().toISOString(),

    action,

    entityId,

    before: structuredClone(before ?? null),

    after: structuredClone(after ?? null),

  });

}

export function saveAthlete(s: State, a: Athlete, allowDuplicate = false) {

  if (

    !a.name.trim() ||

    (a.enrolled && !validDate(a.enrolled)) ||

    a.enrolled > today() ||

    (a.birth && (!validDate(a.birth) || a.birth > today())) ||

    !Number.isInteger(a.dueDay) ||

    a.dueDay < 1 ||

    a.dueDay > 31 ||

    !Number.isSafeInteger(a.fee) ||

    a.fee < 0 ||

    !Number.isFinite(a.discount) ||

    a.discount < 0 ||

    (a.discountType !== "Fixo" && a.discount > 100)

  )

    throw new Error(

      "Confira nome, datas, mensalidade, desconto e dia de vencimento.",

    );

  if (a.categoryId && !s.categories.some((c) => c.id === a.categoryId))

    throw new Error("Categoria não encontrada.");

  const duplicates = findDuplicates(s, a).filter((x) => x.id !== a.id);

  if (duplicates.length && !allowDuplicate)

    throw new Error(

      "Possível duplicata: " +

        duplicates.map((x) => x.name).join(", ") +

        ". Revise ou use a importação para resolver o conflito.",

    );

  const index = s.athletes.findIndex((x) => x.id === a.id);

  log(

    s,

    index < 0 ? "Cadastro de atleta" : "Alteração de atleta",

    a.id,

    index < 0 ? null : s.athletes[index],

    a,

  );

  if (index < 0) s.athletes.push(a);

  else s.athletes[index] = a;

}

function distance(a: string, b: string) {

  let row = Array.from({ length: b.length + 1 }, (_, i) => i);

  for (let i = 1; i <= a.length; i++) {

    const next = [i];

    for (let j = 1; j <= b.length; j++)

      next[j] = Math.min(

        next[j - 1] + 1,

        row[j] + 1,

        row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),

      );

    row = next;

  }

  return row[b.length];

}

export function findDuplicates(s: State, a: Partial<Athlete>) {

  const n = normalize(a.name || "");

  return s.athletes.filter(

    (x) =>

      x.id === a.id ||

      normalize(x.name) === n ||

      (!!a.phone &&

        x.phone.replace(/\D/g, "") === a.phone.replace(/\D/g, "")) ||

      (n.length > 4 && distance(n, normalize(x.name)) <= 2),

  );

}

export function frequency(s: State, id: string) {

  const rows = s.attendance.filter((r) => r.athleteId === id);

  return rows.length

    ? Math.round((rows.filter((r) => r.present).length / rows.length) * 100)

    : null;

}

export type Alert = {

  id: string;

  group: string;

  priority: string;

  description: string;

  date: string;

  page: string;

  ref: string;

};

export function alerts(s: State, at = today()): Alert[] {

  const out: Alert[] = [];

  const soon = new Date(at + "T12:00:00Z");

  soon.setUTCDate(soon.getUTCDate() + s.settings.alertDays);

  for (const c of s.charges) {

    const status = chargeStatus(s, c, at);

    if (

      status === "Atrasado" ||

      (balance(s, c) > 0 &&

        c.due >= at &&

        c.due <= soon.toISOString().slice(0, 10)) ||

      status === "Parcialmente pago" ||

      (paid(s, c) > 0 && balance(s, c) > 0)

    )

      out.push({

        id: c.id,

        group: "Financeiro",

        priority: status === "Atrasado" ? "Alta" : "Média",

        description: `${s.athletes.find((a) => a.id === c.athleteId)?.name} · ${monthBR(c.month)} · ${status} · saldo ${money(balance(s, c))}`,

        date: c.due,

        page: "Financeiro",

        ref: c.athleteId,

      });

  }

  for (const a of s.athletes) {

    if (a.status !== "Ativo") continue;

    if (!a.legacy && (!a.birth || !a.guardian || !a.phone || !a.categoryId))

      out.push({

        id: a.id,

        group: "Cadastros",

        priority: "Baixa",

        description: `${a.name}: cadastro incompleto`,

        date: a.enrolled,

        page: "Atletas",

        ref: a.id,

      });

    if (a.enrolled.slice(0, 7) === at.slice(0, 7))

      out.push({

        id: "new" + a.id,

        group: "Atletas",

        priority: "Baixa",

        description: `${a.name}: matrícula neste mês`,

        date: a.enrolled,

        page: "Atletas",

        ref: a.id,

      });

    const open = s.charges.filter(

      (c) => c.athleteId === a.id && balance(s, c) > 0,

    );

    if (open.length > 1)

      out.push({

        id: "open" + a.id,

        group: "Financeiro",

        priority: "Alta",

        description: `${a.name}: ${open.length} mensalidades em aberto`,

        date: at,

        page: "Financeiro",

        ref: a.id,

      });

    const f = frequency(s, a.id);

    if (f !== null && f < s.settings.lowAttendance)

      out.push({

        id: "freq" + a.id,

        group: "Presença",

        priority: "Média",

        description: `${a.name}: frequência de ${f}%`,

        date: at,

        page: "Presença",

        ref: a.id,

      });

  }

  for (const a of s.athletes) {

    if (a.legacy?.feeUnknown || a.legacy?.issues.length)

      out.push({

        id: "legacy-" + a.id,

        group: "Cadastros",

        priority: "Média",

        description: `${a.name}: ${a.legacy.feeUnknown ? "mensalidade não informada. " : ""}${a.legacy.issues.join(" ")}`,

        date: at,

        page: "Atletas",

        ref: a.id,

      });

  }

  return out;

}

export type ReportFilter = {

  start: string;

  end: string;

  category: string;

  financialCategory: string;

  type: string;

  status: string;

  method: string;

  athlete: string;

};

export type ReportRow = {

  expenseFrequency?: Movement["expenseFrequency"];

  id: string;

  date: string;

  type: string;

  description: string;

  categoryId: string;

  financialCategoryId: string;

  athleteId: string;

  amount: number;

  method: string;

  status: string;

};

export function reportRows(s: State, f: ReportFilter): ReportRow[] {

  const rows: ReportRow[] = [

    ...s.payments

      .filter((p) => !p.cancelled && !!p.date)

      .map((p) => {

        const c = s.charges.find((c) => c.id === p.chargeId)!;

        return {

          id: p.id,

          date: p.date,

          type: "Receita",

          description: `Mensalidade ${monthBR(c.month)}`,

          categoryId: c.categoryId,

          financialCategoryId: "mensalidades",

          athleteId: c.athleteId,

          amount: p.amount,

          method: p.method,

          status: "Realizado",

        };

      }),

    ...s.movements.filter((m) => m.status !== "Cancelado"),

  ];

  return rows.filter(

    (r) =>

      (!f.start || r.date >= f.start) &&

      (!f.end || r.date <= f.end) &&

      (!f.category || r.categoryId === f.category) &&

      (!f.financialCategory || r.financialCategoryId === f.financialCategory) &&

      (!f.type || r.type === f.type) &&

      (!f.status || r.status === f.status) &&

      (!f.method || r.method === f.method) &&

      (!f.athlete || r.athleteId === f.athlete),

  );

}



/** Estimates refer to recorded cohorts, not a guarantee of future cash receipts. */

export function monthlyAnalysis(s: State, month: string, category = "") {

  const months = Array.from({ length: 4 }, (_, i) => {

    const date = new Date(month + "-15T12:00:00");

    date.setMonth(date.getMonth() - i);

    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

  });

  const sums = months.map((m) => {

    const rows = reportRows(s, {

      start: m + "-01",

      end: dueDate(m, 31),

      category,

      financialCategory: "",

      type: "",

      status: "Realizado",

      method: "",

      athlete: "",

    });

    const charges = s.charges.filter(

      (c) => c.month === m && (!category || c.categoryId === category),

    );

    return {

      income: rows

        .filter((r) => r.type === "Receita")

        .reduce((n, r) => n + r.amount, 0),

      expenses: rows

        .filter((r) => r.type === "Despesa")

        .reduce((n, r) => n + r.amount, 0),

      expected: charges.reduce((n, c) => n + c.amount, 0),

      received: charges.reduce((n, c) => n + Math.min(c.amount, paid(s, c)), 0),

      overdue: charges

        .filter((c) => chargeStatus(s, c) === "Atrasado")

        .reduce((n, c) => n + balance(s, c), 0),

    };

  });

  const [current, previous] = sums;

  const notes: string[] = [];

  if (previous.income > 0 && current.income < previous.income)

    notes.push(

      `Recebimentos ${Math.round((1 - current.income / previous.income) * 100)}% abaixo do mês anterior completo. Confira o estágio do mês antes de interpretar a variação.`,

    );

  if (previous.expenses > 0 && current.expenses > previous.expenses)

    notes.push(

      `Despesas ${Math.round((current.expenses / previous.expenses - 1) * 100)}% acima do mês anterior completo.`,

    );

  if (

    current.expected &&

    previous.expected &&

    current.overdue / current.expected > previous.overdue / previous.expected

  )

    notes.push(

      "A competência selecionada tem proporção de saldo vencido maior que a anterior, considerando os saldos atuais.",

    );

  const past = sums.slice(1).filter((x) => x.expected > 0);

  const pastExpected = past.reduce((n, x) => n + x.expected, 0);

  const historicalRate = pastExpected

    ? past.reduce((n, x) => n + x.received, 0) / pastExpected

    : null;

  return {

    notes,

    forecast:

      historicalRate === null || !current.expected

        ? null

        : Math.max(

            current.received,

            Math.round(current.expected * historicalRate),

          ),

    historicalRate,

    baseMonths: past.length,

  };

}



export function isClassified(a: Athlete) { return !!a.categoryId && a.categoryConfirmed !== false && (!a.legacy || a.categoryConfirmed === true); }

export function generateExtraCharges(s: State, month: string) {

  dueDate(month, 1); let count = 0;

  for (const a of s.athletes) for (const e of a.extras || []) {

    if (a.status !== "Ativo" || !e.active || e.start.slice(0,7) > month || !s.categories.some(c=>c.id===e.categoryId&&c.active) || s.charges.some(c=>c.athleteId===a.id&&c.month===month&&c.extraId===e.categoryId)) continue;

    s.charges.push({id:uid(),athleteId:a.id,categoryId:e.categoryId,extraId:e.categoryId,month,due:dueDate(month,e.dueDay),original:e.fee,amount:e.fee,notes:"Turma extra: "+(s.categories.find(c=>c.id===e.categoryId)?.name||"")}); count++;

  } return count;

}


/** Confirmed sporting categories share the athlete identity and base monthly charge. */
export function athleteCategoryIds(a: Athlete): string[] {
  return isClassified(a) ? [...new Set([a.categoryId, ...(a.additionalCategoryIds || [])])] : [];
}

export const monthBR = (s: string) => /^\d{4}-\d{2}$/.test(s) ? s.slice(5)+"/"+s.slice(0,4) : s;

export function standardFee(s:State,month=today().slice(0,7)){
 const rule=[...(s.settings.feeSchedule||[])].filter(r=>r.month<=month).sort((a,b)=>b.month.localeCompare(a.month))[0];
 return rule?.amount??s.settings.defaultFee??12000;
}
export function feeForMonth(s:State,a:Athlete,month=today().slice(0,7)){
 return a.feeMode==="standard"?standardFee(s,month):a.fee;
}
export function monthlyAmount(s:State,a:Athlete,month=today().slice(0,7)){return finalAmount({...a,fee:feeForMonth(s,a,month)});}
export function initializeMonthlyFees(s:State){
 if(s.settings.feeDefaultsInitialized)return false;
 s.settings.defaultFee??=12000;let count=0;
 for(const a of s.athletes){
  if(a.feeUnknown||a.legacy?.feeUnknown){a.fee=s.settings.defaultFee;a.feeUnknown=false;if(a.legacy)a.legacy={...a.legacy,feeUnknown:false};a.feeMode="standard";count++;}
  else if(a.feeMode===undefined)a.feeMode=a.fee===s.settings.defaultFee?"standard":"custom";
 }
 s.settings.feeDefaultsInitialized=true;log(s,"Definição da mensalidade padrão","fees",null,{amount:s.settings.defaultFee,athletes:count});return true;
}
export function scheduleFee(s:State,month:string,amount:number){
 dueDate(month,1);if(!Number.isSafeInteger(amount)||amount<0)throw new Error("Informe um valor válido.");
 const before=structuredClone(s.settings.feeSchedule||[]);
 s.settings.feeSchedule=[...(s.settings.feeSchedule||[]).filter(r=>r.month!==month),{month,amount}].sort((a,b)=>a.month.localeCompare(b.month));
 log(s,"Reajuste da mensalidade padrão",month,before,s.settings.feeSchedule);
}
