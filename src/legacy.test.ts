import { describe, it, expect } from "vitest";
import * as XLSX from "xlsx";
import { legacyPlan, commitLegacy } from "./legacy";
import { initialState, generateCharges, athleteDocument } from "./domain";
import { validateBackup } from "./repository";
import {autoMap,planImport,commitImport} from './files';
function sample() {
  const w = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    w,
    XLSX.utils.aoa_to_sheet([
      [],
      ["", "NOME DO ATLETA"],
      [],
      [],
      [
        "",
        "João Silva",
        "",
        "",
        "2015",
        "10/04/15",
        "",
        "Pai",
        "31999990000",
        "Mãe",
        "37999990000",
        "",
        "PAGO",
        "60,00 ?",
        "",
      ],
    ]),
    "CADASTRO ",
  );
  XLSX.utils.book_append_sheet(
    w,
    XLSX.utils.aoa_to_sheet([
      ["CHAMADA"],
      ["NOME DO ATLETA", "ANO"],
      ["JOAO SILVA", 2015],
      ["Joao Siva", 2015],
    ]),
    "LISTA DE CHAMADA",
  );
  return w;
}
describe("gestão com múltiplas abas e cabeçalhos mesclados", () => {
  it("usa o documento da origem e preserva a fonte após editar ou limpar o campo atual", () => {
    const state = initialState();
    const plan = legacyPlan(sample(), "gestao-teste.xls", state);
    const athlete = plan.athletes[0];
    athlete.legacy!.document = "01.234.567-X";
    expect(athleteDocument(athlete)).toBe("01.234.567-X");
    athlete.document = "000123456";
    expect(athleteDocument(athlete)).toBe("000123456");
    athlete.document = "";
    expect(athleteDocument(athlete)).toBe("");
    expect(athlete.legacy!.document).toBe("01.234.567-X");
  });
  it('importa CSV com acentos e mensalidade ausente sem criar isenção fictícia',()=>{const wb=XLSX.read('Nome;Mensalidade\nJosé da Silva;',{type:'string',raw:true});const rows=XLSX.utils.sheet_to_json<Record<string,unknown>>(wb.Sheets[wb.SheetNames[0]],{defval:''});const s=initialState();const p=planImport(s,rows,autoMap(Object.keys(rows[0])),'athletes');commitImport(s,p);expect(s.athletes[0].feeUnknown).toBe(true);expect(generateCharges(s,'2026-12')).toBe(0);});
  it.each(["xlsx", "xls"] as const)(
    "lê %s, concilia repetições exatas e preserva marcações sem inventar pagamentos",
    (type) => {
      const w = sample();
      const bytes = XLSX.write(w, {
        type: "array",
        bookType: type === "xls" ? "biff8" : "xlsx",
      });
      const p = legacyPlan(
        XLSX.read(bytes, { type: "array" }),
        "gestao." + type,
        initialState(),
      );
      expect(p.sourceRows).toBe(3);
      expect(p.athletes).toHaveLength(2);
      expect(p.athletes[0].birth).toBe("2015-04-10");
      expect(p.athletes[0].legacy?.financial[0].value).toBe("PAGO");
      expect(p.athletes[0].legacy?.sources).toHaveLength(2);
      expect(p.athletes[0].legacy?.motherPhone).toBe("37999990000");
      const s = initialState();
      commitLegacy(s, p);
      expect(s.payments).toHaveLength(0);
      expect(s.attendance).toHaveLength(0);
      expect(generateCharges(s, "2026-12")).toBe(0);
      expect(validateBackup(s)).toEqual(s);
      expect(commitLegacy(s, p).added).toBe(0);
    },
  );
  it("mantém nomes parecidos separados e sinalizados", () => {
    const p = legacyPlan(sample(), "origem.xls", initialState());
    expect(
      p.athletes.every((a) =>
        a.legacy!.issues.some((i) => i.includes("correspondência")),
      ),
    ).toBe(true);
  });
  it("mantém datas conflitantes separadas sem descartar a linha", () => {
    const w = sample();
    const ws = w.Sheets["CADASTRO "];
    XLSX.utils.sheet_add_aoa(
      ws,
      [["", "João Silva", "", "", "2014", "10/04/14"]],
      { origin: "A6" },
    );
    const p = legacyPlan(w, "origem.xls", initialState());
    expect(p.athletes.filter((a) => a.name === "João Silva")).toHaveLength(2);
    const s = initialState();
    commitLegacy(s, p);
    expect(s.athletes.length).toBe(3);
  });
});
