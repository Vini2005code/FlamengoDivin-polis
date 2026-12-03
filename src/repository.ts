import {initializeCohorts} from "./seasons";
import {openDB} from "idb";
import {initialState,validDate,initializeMonthlyFees,log,type State} from "./domain";

const CHECKPOINT_PREFIX="checkpoint:";
const CHECKPOINT_LIMIT=30;
export const STORAGE_WRITER_ID=crypto.randomUUID();
export function isExternalSave(message:any,knownRevision:number){return message?.source!==STORAGE_WRITER_ID&&Number.isSafeInteger(message?.revision)&&message.revision>knownRevision;}
const legacyCopies=new Set(["before-cohort-classification-v1","before-standard-fees-v1","before-data-recovery"]);
const isRecoveryKey=(key:string)=>key.startsWith(CHECKPOINT_PREFIX)||legacyCopies.has(key);
const db=()=>openDB("escolinha-gestao",1,{upgrade(d){d.createObjectStore("app");}});
export type StoredState={state:State;revision:number;savedAt?:string;checksum?:string};
export class StorageConflictError extends Error{constructor(){super("Os dados foram alterados em outra aba. Recarregue a página antes de salvar.");}}
export class StorageRecoveryError extends Error{}
export async function checksum(value:unknown){
 const bytes=new TextEncoder().encode(JSON.stringify(value));
 const digest=await crypto.subtle.digest("SHA-256",bytes);
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
}
export async function verifyStoredEntry(input:unknown):Promise<StoredState>{
 const e=input as StoredState;
 if(!e||!Number.isSafeInteger(e.revision)||e.revision<0)throw new Error("Identificação da versão salva inválida.");
 if(e.checksum!==undefined&&(typeof e.checksum!=="string"||e.checksum!==await checksum(e.state)))throw new Error("A conferência de integridade dos dados salvos falhou.");
 return {...e,state:validateBackup(e.state)};
}
export async function loadState():Promise<StoredState>{
 const d=await db(),entry=await d.get("app","state");
 if(!entry){
   const keys=await d.getAllKeys("app");
   if(keys.some(k=>isRecoveryKey(String(k))))throw new StorageRecoveryError("A base principal não foi encontrada. Há versões locais para recuperação; uma base vazia não será criada sobre elas.");
   return {state:initialState(),revision:0};
 }
 let verified:StoredState;
 try{verified=await verifyStoredEntry(entry);}catch{throw new StorageRecoveryError("Os dados salvos não passaram na conferência de integridade. Use uma cópia de segurança ou uma versão local para recuperar a base.");}
 const state=verified.state;
 const cohortChanged=state.athletes.length?initializeCohorts(state):false;
 const feesChanged=state.athletes.length?initializeMonthlyFees(state):false;
 if(!cohortChanged&&!feesChanged&&entry.checksum&&entry.savedAt)return verified;
 try{
   await persistState(state,entry.revision,[...(cohortChanged?["before-cohort-classification-v1"]:[]),...(feesChanged?["before-standard-fees-v1"]:[])]);
   return loadState();
 }catch(e){if(e instanceof StorageConflictError)return loadState();throw e;}
}
async function commitState(state:State,current:StoredState|undefined,archives:string[]=[],recovering=false){
 const validated=validateBackup(state);
 const d=await db();
 const knownKeys=recovering?(await d.getAllKeys("app")).map(String).filter(k=>k.startsWith(CHECKPOINT_PREFIX)):[];
 const legacyEntries=recovering?await Promise.all((await d.getAllKeys("app")).map(String).filter(k=>legacyCopies.has(k)).map(k=>d.get("app",k))):[];
 const highestCopy=Math.max(knownKeys.reduce((n,key)=>Math.max(n,Number(key.slice(CHECKPOINT_PREFIX.length))||0),0),...legacyEntries.map(e=>Number.isSafeInteger(e?.revision)&&e.revision>=0?e.revision:0));
 const revision=Math.max(Number.isSafeInteger(current?.revision)&&current!.revision>=0?current!.revision:0,highestCopy)+1;
 if(!Number.isSafeInteger(revision))throw new Error("Não foi possível identificar a próxima versão de gravação.");
 const next:StoredState={state:validated,revision,savedAt:new Date().toISOString(),checksum:await checksum(validated)};
 const tx=d.transaction("app","readwrite",{durability:"strict"});
 try{
 const latest=await tx.store.get("state");
 if(JSON.stringify(latest)!==JSON.stringify(current)){tx.abort();await tx.done.catch(()=>{});throw new StorageConflictError();}
 if(current){
   try{
     validateBackup(current.state);
     const key=CHECKPOINT_PREFIX+String(current.revision).padStart(16,"0");
     if(!await tx.store.get(key))await tx.store.put(current,key);
   }catch(e){if(!recovering){tx.abort();await tx.done.catch(()=>{});throw e;}}
 }
 for(const key of archives)if(!await tx.store.get(key))await tx.store.put(current,key);
 if(recovering)await tx.store.put(current??null,"before-data-recovery");
 await tx.store.put(next,"state");
 await tx.store.put(next,CHECKPOINT_PREFIX+String(revision).padStart(16,"0"));
 const keys=(await tx.store.getAllKeys()).map(String).filter(k=>k.startsWith(CHECKPOINT_PREFIX)).sort();
 for(const key of keys.slice(0,Math.max(0,keys.length-CHECKPOINT_LIMIT)))await tx.store.delete(key);
 await tx.done;
 }catch(e){try{tx.abort();}catch{}await tx.done.catch(()=>{});throw e;}
 if(typeof window!=="undefined"&&"BroadcastChannel" in window){const channel=new BroadcastChannel("flamengo-data-saved");channel.postMessage({revision,source:STORAGE_WRITER_ID});channel.close();}
 return revision;
}
export async function persistState(state:State,expectedRevision:number,archives:string[]=[]){
 // Clone before any await so callers cannot change a save already in progress.
 const validated=validateBackup(state);
 const d=await db(),current=await d.get("app","state");
 if((current?.revision??0)!==expectedRevision)throw new StorageConflictError();
 if(current)await verifyStoredEntry(current);
 return commitState(validated,current,archives);
}
export type RecoveryCopy={key:string;revision:number;savedAt:string;athletes:number;charges:number;payments:number};
export async function recoveryCopies():Promise<RecoveryCopy[]>{
 const d=await db(),keys=(await d.getAllKeys("app")).map(String).filter(isRecoveryKey);
 const entries=await Promise.allSettled(keys.map(async key=>{const e=await verifyStoredEntry(await d.get("app",key));return {key,revision:e.revision,savedAt:e.savedAt||"",athletes:e.state.athletes.length,charges:e.state.charges.length,payments:e.state.payments.filter(p=>!p.cancelled).length};}));
 return entries.flatMap(e=>e.status==="fulfilled"?[e.value]:[]).sort((a,b)=>b.revision-a.revision);
}
export async function recoveryPreview(key:string){
 if(!isRecoveryKey(key))throw new Error("Versão de recuperação inválida.");
 const d=await db(),entry=await verifyStoredEntry(await d.get("app",key));
 return {state:entry.state,token:await checksum((await d.get("app","state"))??null)};
}
export async function currentStorageToken(){const d=await db();return checksum((await d.get("app","state"))??null);}
export async function restoreLocalState(input:State,expectedToken:string){
 const state=validateBackup(input),d=await db(),current=await d.get("app","state");
 if(await checksum(current??null)!==expectedToken)throw new StorageConflictError();
 log(state,"Recuperação de cópia de segurança","storage",null,{athletes:state.athletes.length,charges:state.charges.length,payments:state.payments.length});
 return commitState(state,current,[],true);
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

    !!o && ks.every((k) => typeof o[k] === "string");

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

      (a.discountType === "Fixo" && !amount(a.discount)) ||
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

      (!date(p.date) && !(p.date === "" && p.imported)) ||

      (p.imported !== undefined && (!strings(p.imported, ["sheet", "mark"]) || !Number.isInteger(p.imported.row) || p.imported.row < 1)) ||

      typeof p.cancelled !== "boolean" ||

      !strings(p, ["method", "notes"])

    )

      throw new Error("Pagamento inválido.");

  for (const c of b.charges)

    if (

      b.payments.filter((p:any)=>p.chargeId===c.id&&!p.cancelled&&p.imported).length>1 ||
      b.payments.filter((p:any)=>p.chargeId===c.id&&!p.cancelled).reduce((n:number,p:any)=>n+p.amount,0) > Math.max(c.amount,b.payments.filter((p:any)=>p.chargeId===c.id&&!p.cancelled&&p.imported).reduce((n:number,p:any)=>n+p.amount,0))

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

  for (const a of b.athletes) {
    if (a.additionalCategoryIds !== undefined && (!Array.isArray(a.additionalCategoryIds) || new Set(a.additionalCategoryIds).size !== a.additionalCategoryIds.length || a.additionalCategoryIds.some((id: unknown)=>typeof id!=="string" || id===a.categoryId || !b.categories.some((c:any)=>c.id===id)))) throw new Error("Categorias adicionais inválidas.");
  }
  if(b.settings.season!==undefined&&(!Number.isInteger(b.settings.season)||b.settings.season<2000||b.settings.season>2100))throw new Error("Temporada inválida.");
  if(b.settings.cohortInitialized!==undefined&&typeof b.settings.cohortInitialized!=="boolean")throw new Error("Classificação inicial inválida.");
  for(const c of b.categories)if(c.birthYear!==undefined&&(!Number.isInteger(c.birthYear)||c.birthYear<1900||c.birthYear>2100))throw new Error("Ano da categoria inválido.");
  if(b.settings.defaultFee!==undefined&&!amount(b.settings.defaultFee))throw new Error("Mensalidade padrão inválida.");
  if(b.settings.feeDefaultsInitialized!==undefined&&typeof b.settings.feeDefaultsInitialized!=="boolean")throw new Error("Política de mensalidade inválida.");
  if(b.settings.feeSchedule!==undefined&&(!Array.isArray(b.settings.feeSchedule)||new Set(b.settings.feeSchedule.map((r:any)=>r.month)).size!==b.settings.feeSchedule.length||b.settings.feeSchedule.some((r:any)=>!r||!/^\d{4}-(0[1-9]|1[0-2])$/.test(r.month)||!amount(r.amount))))throw new Error("Reajuste inválido.");
  for(const a of b.athletes)if(a.feeMode!==undefined&&!["standard","custom"].includes(a.feeMode))throw new Error("Condição da mensalidade inválida.");
  return structuredClone(b);

}

