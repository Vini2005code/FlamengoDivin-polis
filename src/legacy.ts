import * as XLSX from "xlsx";
import {
  normalize,
  newAthlete,
  uid,
  validDate,
  log,
  findDuplicates,
  type Athlete,
  type State,
} from "./domain";
export type LegacyPlan = {
  format: "gestao-legada-v1";
  filename: string;
  athletes: Athlete[];
  sourceRows: number;
  sourceSheets: { name: string; rows: number }[];
};
const clean = (v: unknown) =>
  String(v ?? "")
    .replace(/\s+/g, " ")
    .trim();
const value = (v: unknown) => (["-", "0"].includes(clean(v)) ? "" : clean(v));
export function isLegacy(w: XLSX.WorkBook) {
  return (
    w.SheetNames.some((n) => normalize(n) === "cadastro") &&
    w.SheetNames.some((n) => normalize(n) === "lista de chamada")
  );
}
export function legacyPlan(
  w: XLSX.WorkBook,
  filename: string,
  s: State,
): LegacyPlan {
  if (!isLegacy(w)) throw new Error("Estrutura da gestão não reconhecida.");
  const plan: LegacyPlan = {
    format: "gestao-legada-v1",
    filename,
    athletes: [],
    sourceRows: 0,
    sourceSheets: [],
  };
  for (const sheet of w.SheetNames) {
    const rows = XLSX.utils.sheet_to_json<unknown[]>(w.Sheets[sheet], {
      header: 1,
      defval: "",
      raw: false,
      range: 0,
    });
    let count = 0;
    rows.forEach((r, index) => {
      let name = "",
        year = "",
        birth = "",
        father = "",
        fatherPhone = "",
        mother = "",
        motherPhone = "",
        document = "",
        guardianDocument = "";
      let flags: {
        period: string;
        value: string;
        sheet: string;
        row: number;
      }[] = [];
      if (normalize(sheet) === "cadastro") {
        if (index < 4) return;
        name = value(r[1]);
        year = value(r[4]);
        birth = value(r[5]);
        document = value(r[6]);
        father = value(r[7]);
        fatherPhone = value(r[8]);
        mother = value(r[9]);
        motherPhone = value(r[10]);
        guardianDocument = value(r[11]);
        flags = [12, 13, 14].map((c, i) => ({
          period: ["Outubro", "Novembro", "Dezembro"][i],
          value: clean(r[c]),
          sheet,
          row: index + 1,
        }));
      } else if (normalize(sheet) === "planilha3") {
        if (index < 3) return;
        if (value(r[0])) {
          name = value(r[0]);
          year = value(r[1]);
          father = value(r[2]);
          fatherPhone = value(r[3]);
          mother = value(r[4]);
          motherPhone = value(r[5]);
          flags = [6, 7].map((c, i) => ({
            period: ["Outubro", "Novembro"][i],
            value: clean(r[c]),
            sheet,
            row: index + 1,
          }));
        } else if (value(r[2])) {
          name = value(r[2]);
          year = value(r[3]);
        }
      } else if (normalize(sheet) === "lista de chamada") {
        name = value(r[0]);
        year = value(r[1]);
      } else return;
      if (!name || /^(nome do atleta|chamada|total)/.test(normalize(name)))
        return;
      count++;
      plan.sourceRows++;
      const issues: string[] = [];
      let iso = "";
      if (birth) {
        const m = birth.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/);
        if (m) {
          const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
          iso = `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
        }
        if (!validDate(iso)) {
          iso = "";
          issues.push("Nascimento inválido na origem: " + birth);
        }
      }
      if (!/^20\d{2}$/.test(year)) year = "";
      if (iso && year && iso.slice(0, 4) !== year)
        issues.push("Ano de nascimento difere da data completa.");
      const candidates = plan.athletes.filter(
        (a) => normalize(a.name) === normalize(name),
      );
      const compatible = candidates.filter(
        (a) =>
          (!iso || !a.birth || a.birth === iso) &&
          (!year || !a.legacy!.birthYear || a.legacy!.birthYear === year),
      );
      let a = compatible.length === 1 ? compatible[0] : undefined;
      if (!a) {
        a = {
          ...newAthlete(s.settings),
          name,
          birth: iso,
          enrolled: "",
          legacy: {
            birthYear: year || iso.slice(0, 4),
            father: "",
            fatherPhone: "",
            mother: "",
            motherPhone: "",
            document: "",
            guardianDocument: "",
            feeUnknown: true,
            issues: [],
            sources: [],
            financial: [],
          },
        };
        plan.athletes.push(a);
        if (candidates.length) {
          issues.push(
            "Mesmo nome com dados divergentes: cadastros mantidos separados para revisão.",
          );
          candidates.forEach((x) =>
            x.legacy!.issues.push(
              "Mesmo nome em outro cadastro com dados divergentes.",
            ),
          );
        }
      }
      const l = a.legacy!;
      if (iso && !a.birth) a.birth = iso;
      if (year && !l.birthYear) l.birthYear = year;
      for (const [k, v] of Object.entries({
        father,
        fatherPhone,
        mother,
        motherPhone,
        document,
        guardianDocument,
      })) {
        const key = k as "father";
        if (v) {
          if (l[key] && normalize(l[key]) !== normalize(v))
            issues.push(`Informação divergente em ${k}: consultar fontes.`);
          else l[key] = v;
        }
      }
      l.sources.push({ sheet, row: index + 1, values: r.map(clean) });
      l.financial.push(...flags);
      l.issues = [...new Set([...l.issues, ...issues])];
      a.guardian = l.father || l.mother;
      a.phone = l.fatherPhone || l.motherPhone;
      a.alternate = [l.mother, l.motherPhone].filter(Boolean).join(" · ");
    });
    plan.sourceSheets.push({ name: sheet, rows: count });
  }
  // Approximate names remain separate. Only flag them; never silently merge.
  for (const a of plan.athletes) {
    const others = findDuplicates({ ...s, athletes: plan.athletes }, a).filter(
      (x) => x.id !== a.id && normalize(x.name) !== normalize(a.name),
    );
    if (others.length)
      a.legacy!.issues.push(
        "Possível correspondência: " + others.map((x) => x.name).join(", "),
      );
  }
  return plan;
}
export function commitLegacy(s: State, plan: LegacyPlan) {
  if (plan.format !== "gestao-legada-v1")
    throw new Error("Arquivo preparado incompatível.");
  let added = 0,
    skipped = 0;
  for (const input of plan.athletes) {
    const existing = s.athletes.filter(
      (a) =>
        normalize(a.name) === normalize(input.name) &&
        a.birth === input.birth &&
        a.legacy?.birthYear === input.legacy?.birthYear,
    );
    if (existing.length) {
      skipped++;
      continue;
    }
    if (
      s.athletes.some(
        (a) => normalize(a.name) === normalize(input.name) && !a.legacy,
      )
    )
      throw new Error(
        "Conflito com cadastro existente: " +
          input.name +
          ". Revise antes de incorporar.",
      );
    const a = structuredClone(input);
    a.id = uid();
    const year = a.legacy!.birthYear;
    if (year) {
      const name = "Nascidos em " + year;
      let c = s.categories.find((c) => c.name === name);
      if (!c) {
        c = {
          id: uid(),
          name,
          active: true,
          minAge: 0,
          maxAge: 99,
          teacher: "",
          schedule: "",
          location: "",
          notes:
            "Grupo de organização por ano informado na planilha. Não representa categoria competitiva confirmada.",
          parentId: "",
        };
        s.categories.push(c);
      }
      a.categoryId = c.id;
    }
    a.notes =
      "Importado da gestão original. Matrícula e mensalidade não informadas. Consulte as fontes e marcações na ficha.";
    s.athletes.push(a);
    log(s, "Importação da gestão original", a.id, null, {
      filename: plan.filename,
      sources: a.legacy!.sources.map((x) => ({ sheet: x.sheet, row: x.row })),
    });
    added++;
  }
  log(s, "Conciliação da gestão original", "legacy-import", null, {
    filename: plan.filename,
    sourceRows: plan.sourceRows,
    added,
    skipped,
  });
  return { added, skipped };
}
