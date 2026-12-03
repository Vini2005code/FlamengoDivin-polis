import * as XLSX from "xlsx";
import * as D from "./domain";

export type Settlement = { athleteId: string; month: string; amount: number; exempt: boolean; date: string; sheet: string; row: number; mark: string };
export type SettlementPlan = { entries: Settlement[]; conflicts: { athleteId: string; month: string; reason: string }[]; unmatched: number };
// Only the payment columns from the supplied workbook use these confirmed colors.
const paidColors = new Set(["2CEE0E", "AADCF7"]);
export function planSettlements(w: XLSX.WorkBook, s: D.State): SettlementPlan {
  if (!w.SheetNames.some(n => D.normalize(n) === "cadastro")) throw new Error("Selecione a planilha original da gestão.");
  const candidates = new Map<string, Settlement[]>();
  const plan: SettlementPlan = { entries: [], conflicts: [], unmatched: 0 };
  for (const sheet of w.SheetNames) {
    const n = D.normalize(sheet);
    const columns = n === "cadastro" ? [12, 13, 14] : n === "planilha3" ? [6, 7] : [];
    if (!columns.length) continue;
    const ws = w.Sheets[sheet];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false, defval: "" });
    for (let r = n === "cadastro" ? 4 : 3; r < rows.length; r++) {
      // Planilha3 also has a parallel list without any payment columns.
      if (!String(rows[r][n === "cadastro" ? 1 : 0] || "").trim()) continue;
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const cell = ws[XLSX.utils.encode_cell({ r, c: col })];
        const mark = String(rows[r][col] || "").trim();
        const color = String((cell?.s as { fgColor?: {rgb?: string} } | undefined)?.fgColor?.rgb || "").toUpperCase();
        if (!mark && !paidColors.has(color)) continue;
        if (/^(outubro|novembro|dezembro)$/i.test(mark)) continue;
        // Rows can move when the secretary inserts or removes lines. Match the
        // preserved source identity, never a row number or an approximate name.
        const identityColumns = n === "cadastro" ? [1,4,5,6] : [0,1];
        const matches = s.athletes.filter(a => a.legacy?.sources.some(source =>
          D.normalize(source.sheet) === n && identityColumns.every((column,index) => {
            const original = D.normalize(source.values[column] || "");
            const actual = D.normalize(String(rows[r][column] || ""));
            return index === 0 ? original === actual : !original || !actual || original === actual;
          })
        ));
        if (matches.length !== 1) { plan.unmatched++; continue; }
        const a = matches[0];
        const month = `2026-${10 + i}`;
        const amountMatch = mark.match(/^(\d+[.,]\d{2})\s*\??$/);
        const amount = amountMatch ? Math.round(Number(amountMatch[1].replace(",", ".")) * 100) : D.monthlyAmount(s, a, month);
        const exempt = D.normalize(mark) === "bolsa";
        const dateMatch = mark.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
        const date = dateMatch ? `${dateMatch[3].length === 2 ? "20" : ""}${dateMatch[3]}-${dateMatch[2].padStart(2, "0")}-${dateMatch[1].padStart(2, "0")}` : "";
        const entry = { athleteId: a.id, month, amount: exempt ? 0 : amount, exempt, date: D.validDate(date) ? date : "", sheet, row: r + 1, mark: mark || `Cor ${color}` };
        const key = `${a.id}|${month}`;
        candidates.set(key, [...(candidates.get(key) || []), entry]);
      }
    }
  }
  for (const entries of candidates.values()) {
    const first = entries[0];
    const dates = [...new Set(entries.map(e => e.date).filter(Boolean))];
    if (entries.some(e => e.amount !== first.amount || e.exempt !== first.exempt) || dates.length > 1) {
      plan.conflicts.push({ athleteId: first.athleteId, month: first.month, reason: "Marcações divergentes entre as linhas de origem" });
    } else plan.entries.push({ ...first, date: dates[0] || "" });
  }
  return plan;
}

export function applySettlements(s: D.State, plan: SettlementPlan) {
  let added = 0, preserved = 0;
  for (const e of plan.entries) {
    const a = s.athletes.find(a => a.id === e.athleteId);
    if (!a) throw new Error("Atleta não encontrado.");
    let c = s.charges.find(c => c.athleteId === a.id && c.month === e.month && !c.extraId);
    // Preserve all existing financial work, including cancelled imports.
    if (c && (s.payments.some(p => p.chargeId === c!.id) || e.exempt || c.amount !== D.monthlyAmount(s,a,e.month))) { preserved++; continue; }
    if (!c) {
      c = { id: D.uid(), athleteId: a.id, categoryId: a.categoryId, month: e.month, due: D.dueDate(e.month,a.dueDay), original: D.feeForMonth(s,a,e.month), amount: e.exempt ? 0 : D.monthlyAmount(s,a,e.month), notes: `Planilha: ${e.sheet}, linha ${e.row} · ${e.mark}` };
      s.charges.push(c);
    }
    if (!e.exempt && e.amount > 0) s.payments.push({ id: D.uid(), chargeId: c.id, amount: e.amount, date: e.date, method: "Não informada (planilha)", notes: `Origem: ${e.sheet}, linha ${e.row} · ${e.mark}${e.date ? "" : " · Data de recebimento não informada"}`, cancelled: false, imported: { sheet: e.sheet, row: e.row, mark: e.mark } });
    added++;
  }
  D.log(s, "Conciliação de mensalidades da planilha", "2026-10/2026-12", null, {added,preserved,conflicts:plan.conflicts.length});
  return { added, preserved };
}
