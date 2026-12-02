import { openDB } from "idb";

import { initialState, validDate, type State } from "./domain";

const db = () =>

  openDB("escolinha-gestao", 1, {

    upgrade(db) {

      db.createObjectStore("app");

    },

  });

export async function loadState(): Promise<{ state: State; revision: number }> {

  const d = await db();

  const entry = await d.get("app", "state");

  return entry

    ? { state: validateBackup(entry.state), revision: entry.revision }

    : { state: initialState(), revision: 0 };

}

export async function persistState(state: State, expectedRevision: number) {

  validateBackup(state);

  const d = await db();

  const tx = d.transaction("app", "readwrite");

  const current = await tx.store.get("state");

  if ((current?.revision ?? 0) !== expectedRevision) {

    tx.abort();

    await tx.done.catch(() => {});

    throw new Error(

      "Os dados foram alterados em outra aba. Recarregue a página antes de salvar.",

    );

  }

  const revision = expectedRevision + 1;

  await tx.store.put({ state, revision }, "state");

  await tx.done;

  return revision;

}

export function validateBackup(input: unknown): State {

  const b = input as any;

  if (!b || b.version !== 1 || !b.settings)

    throw new Error("Backup incompatível.");

  const keys = [

    "athletes",

    "categories",

    "financialCategories",

    "charges",

    "payments",

    "movements",

    "attendance",

    "audit",

  ];

  for (const key of keys) {

    if (

      !Array.isArray(b[key]) ||

      b[key].some((x: any) => !x || typeof x.id !== "string") ||

      new Set(b[key].map((x: any) => x.id)).size !== b[key].length

    )

      throw new Error(`Coleção inválida: ${key}`);

  }

  const strings = (o: any, ks: string[]) =>

    ks.every((k) => typeof o[k] === "string");

  const amount = (x: any) => Number.isSafeInteger(x) && x >= 0;

  const date = (x: any) => typeof x === "string" && validDate(x);

  if (

    (b.settings.logo &&

      !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(

        b.settings.logo,

      )) ||

    !/^#[0-9a-fA-F]{6}$/.test(b.settings.accent)

  )

    throw new Error("Imagem ou cor de aparência inválida.");

  if (

    !strings(b.settings, ["name", "info", "logo", "accent"]) ||

    !Array.isArray(b.settings.methods) ||

    !b.settings.methods.length ||

    !b.settings.methods.every((v: any) => typeof v === "string" && v.trim()) ||

    !Number.isInteger(b.settings.dueDay) ||

    b.settings.dueDay < 1 ||

    b.settings.dueDay > 31 ||

    !Number.isInteger(b.settings.tolerance) ||

    b.settings.tolerance < 0 ||

    !Number.isInteger(b.settings.alertDays) ||

    b.settings.alertDays < 0 ||

    !Number.isFinite(b.settings.lowAttendance) ||

    b.settings.lowAttendance < 0 ||

    b.settings.lowAttendance > 100

  )

    throw new Error("Configurações inválidas.");

  for (const c of b.categories)

    if (

      !strings(c, [

        "name",

        "teacher",

        "schedule",

        "location",

        "notes",

        "parentId",

      ]) ||

      typeof c.active !== "boolean" ||

      !c.name.trim() ||

      !Number.isFinite(c.minAge) ||

      !Number.isFinite(c.maxAge) ||

      c.minAge < 0 ||

      c.maxAge < c.minAge ||

      (c.parentId &&

        !b.categories.some(

          (p: any) => p.id === c.parentId && p.id !== c.id && !p.parentId,

        ))

    )

      throw new Error("Categoria inválida.");

  for (const c of b.financialCategories)

    if (

      !strings(c, ["name"]) ||

      !c.name.trim() ||

      !["Receita", "Despesa"].includes(c.type) ||

      typeof c.active !== "boolean"

    )

      throw new Error("Categoria financeira inválida.");

  for (const a of b.athletes)

    if (

      !strings(a, [

        "name",

        "birth",

        "categoryId",

        "enrolled",

        "guardian",

        "phone",

        "alternate",

        "position",

        "foot",

        "notes",

        "financialNotes",

      ]) ||

      !a.name.trim() ||

      (a.document !== undefined && typeof a.document !== "string") ||

      (a.feeUnknown!==undefined&&typeof a.feeUnknown!=='boolean') ||

      (a.enrolled && !date(a.enrolled)) ||

      (a.birth && !date(a.birth)) ||

      !amount(a.fee) ||

      !Number.isInteger(a.dueDay) ||

      a.dueDay < 1 ||

      a.dueDay > 31 ||

      !["Ativo", "Inativo", "Aguardando matrícula"].includes(a.status) ||

      !["Fixo", "Percentual", "Bolsa parcial", "Isento"].includes(

        a.discountType,

      ) ||

      !Number.isFinite(a.discount) ||

      a.discount < 0 ||

      (a.discountType !== "Fixo" && a.discount > 100) ||

      (a.categoryId && !b.categories.some((c: any) => c.id === a.categoryId))

    )

      throw new Error("Atleta inválido.");

  const chargeKeys = new Set();

  for (const a of b.athletes) {

    const l = a.legacy;

    if (!l) continue;

    if (

      !strings(l, [

        "birthYear",

        "father",

        "fatherPhone",

        "mother",

        "motherPhone",

        "document",

        "guardianDocument",

      ]) ||

      typeof l.feeUnknown !== "boolean" ||

      !Array.isArray(l.issues) ||

      !l.issues.every((v: unknown) => typeof v === "string") ||

      !Array.isArray(l.sources) ||

      !l.sources.every(

        (r: any) =>

          strings(r, ["sheet"]) &&

          Number.isInteger(r.row) &&

          r.row > 0 &&

          Array.isArray(r.values) &&

          r.values.every((v: unknown) => typeof v === "string"),

      ) ||

      !Array.isArray(l.financial) ||

      !l.financial.every(

        (r: any) =>

          strings(r, ["period", "value", "sheet"]) &&

          Number.isInteger(r.row) &&

          r.row > 0,

      )

    )

      throw new Error("Informações de origem inválidas.");

  }

  for (const c of b.charges) {

    const key = c.athleteId + "|" + c.month + "|" + (c.extraId || "");

    if (

      chargeKeys.has(key) ||

      !b.athletes.some((a: any) => a.id === c.athleteId) ||

      !amount(c.original) ||

      !amount(c.amount) ||

      c.amount > c.original ||

      !date(c.due) ||

      !/^\d{4}-(0[1-9]|1[0-2])$/.test(c.month) ||

      !strings(c, ["categoryId", "notes"]) ||

      (c.categoryId && !b.categories.some((x: any) => x.id === c.categoryId))

    )

      throw new Error("Mensalidade inválida ou duplicada.");

    chargeKeys.add(key);

  }

  for (const p of b.payments)

    if (

      !b.charges.some((c: any) => c.id === p.chargeId) ||

      !amount(p.amount) ||

      p.amount === 0 ||

      !date(p.date) ||

      typeof p.cancelled !== "boolean" ||

      !strings(p, ["method", "notes"])

    )

      throw new Error("Pagamento inválido.");

  for (const c of b.charges)

    if (

      b.payments

        .filter((p: any) => p.chargeId === c.id && !p.cancelled)

        .reduce((n: number, p: any) => n + p.amount, 0) > c.amount

    )

      throw new Error("Pagamentos excedem o valor devido.");

  for (const m of b.movements)

    if (

      !strings(m, [

        "description",

        "financialCategoryId",

        "categoryId",

        "athleteId",

        "method",

        "notes",

      ]) ||

      !amount(m.amount) ||

      !date(m.date) ||

      !["Receita", "Despesa"].includes(m.type) ||

      (m.expenseFrequency !== undefined &&

        (m.type !== "Despesa" || !["Mensal", "Única"].includes(m.expenseFrequency))) ||

      !["Realizado", "Pendente", "Cancelado"].includes(m.status) ||

      (m.athleteId && !b.athletes.some((a: any) => a.id === m.athleteId)) ||

      (m.categoryId && !b.categories.some((c: any) => c.id === m.categoryId)) ||

      (m.financialCategoryId &&

        !b.financialCategories.some(

          (c: any) => c.id === m.financialCategoryId && c.type === m.type,

        ))

    )

      throw new Error("Movimentação inválida.");

  const attendanceKeys = new Set();

  for (const r of b.attendance) {

    const k = r.athleteId + "|" + r.date + "|" + r.categoryId;

    if (

      attendanceKeys.has(k) ||

      !b.athletes.some((a: any) => a.id === r.athleteId) ||

      !b.categories.some((c: any) => c.id === r.categoryId) ||

      !date(r.date) ||

      typeof r.present !== "boolean" ||

      typeof r.notes !== "string"

    )

      throw new Error("Presença inválida ou duplicada.");

    attendanceKeys.add(k);

  }

  for (const r of b.audit)

    if (

      !strings(r, ["date", "action", "entityId"]) ||

      isNaN(Date.parse(r.date))

    )

      throw new Error("Histórico inválido.");

  for (const a of b.athletes) {

    if (a.categoryConfirmed !== undefined && typeof a.categoryConfirmed !== "boolean") throw new Error("Classificação inválida.");

    if (a.extras !== undefined && (!Array.isArray(a.extras) || new Set(a.extras.map((e:any)=>e.categoryId)).size !== a.extras.length || a.extras.some((e:any)=>!e || !b.categories.some((c:any)=>c.id===e.categoryId) || !amount(e.fee) || !date(e.start) || !Number.isInteger(e.dueDay) || e.dueDay<1 || e.dueDay>31 || typeof e.active!=="boolean"))) throw new Error("Turma extra inválida.");

  }

  for (const c of b.charges) if(c.extraId !== undefined && (typeof c.extraId!=="string" || !b.categories.some((x:any)=>x.id===c.extraId))) throw new Error("Cobrança extra inválida.");

  if(b.activities !== undefined && (!Array.isArray(b.activities) || new Set(b.activities.map((e:any)=>e.id)).size!==b.activities.length || b.activities.some((e:any)=>!e || !strings(e,["id","title","date","start","end","location","categoryId","notes","color"]) || !e.title.trim() || !date(e.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(e.end) || e.start>=e.end || !/^#[a-fA-F0-9]{6}$/.test(e.color) || typeof e.cancelled!=="boolean" || (e.categoryId&&!b.categories.some((c:any)=>c.id===e.categoryId))))) throw new Error("Atividade inválida.");

  return structuredClone(b);

}

