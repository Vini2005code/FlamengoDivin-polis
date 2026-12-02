import { describe, expect, it } from "vitest";
import * as D from "./domain";
import { autoMap, commitImport, parseDate, planImport, XLSX } from "./files";
import { validateBackup } from "./repository";
function fixture() {
  const s = D.initialState();
  const a = {
    ...D.newAthlete(s.settings),
    name: "João da Silva",
    birth: "2015-04-10",
    enrolled: "2025-01-01",
    fee: 12000,
  };
  D.saveAthlete(s, a);
  D.generateCharges(s, "2026-02");
  return { s, a, c: s.charges[0] };
}
it.each([
  ["CPF", "001.002.003-00"],
  ["RG", "01.234.567-X"],
  ["CPF ou RG do atleta", "000123456"],
])("importa %s como texto e mantém o documento em atualizações parciais", (column, value) => {
  const s = D.initialState();
  const rows = [{ Nome: "Atleta documento", [column]: value }];
  const plans = planImport(s, rows, autoMap(Object.keys(rows[0])), "athletes");
  expect(plans[0].errors).toEqual([]);
  commitImport(s, plans);
  expect(D.athleteDocument(s.athletes[0])).toBe(value);
  const update = planImport(s, [{ Nome: "Atleta documento", Mensalidade: 50 }], autoMap(["Nome", "Mensalidade"]), "athletes");
  update[0].action = "update";
  update[0].target = s.athletes[0].id;
  commitImport(s, update);
  expect(D.athleteDocument(s.athletes[0])).toBe(value);
});

it("atualiza CPF ou RG por importação sem substituir outros dados", () => {
  const { s, a } = fixture();
  const plans = planImport(s, [{ Nome: a.name, RG: "01.234.567-X" }], autoMap(["Nome", "RG"]), "athletes");
  plans[0].action = "update";
  plans[0].target = a.id;
  commitImport(s, plans);
  expect(s.athletes[0].document).toBe("01.234.567-X");
  expect(s.athletes[0].birth).toBe(a.birth);
});
function payment(c: D.Charge, amount: number, date = "2026-02-05"): D.Payment {
  return {
    id: D.uid(),
    chargeId: c.id,
    amount,
    date,
    method: "Pix",
    notes: "",
    cancelled: false,
  };
}
describe("regras financeiras", () => {
  it("preserva o original, gera uma única cobrança por atleta e competência", () => {
    const { s, c } = fixture();
    expect(c.amount).toBe(12000);
    expect(c.original).toBe(12000);
    expect(D.generateCharges(s, "2026-02")).toBe(0);
    expect(s.charges).toHaveLength(1);
  });
  it.each([
    ["Fixo", 2000, 10000],
    ["Percentual", 25, 9000],
    ["Bolsa parcial", 50, 6000],
    ["Isento", 0, 0],
  ] as const)("calcula %s", (discountType, discount, amount) => {
    const { a } = fixture();
    expect(D.finalAmount({ ...a, discountType, discount })).toBe(amount);
  });
  it("respeita vencimento, tolerância e primeiro dia de atraso", () => {
    const { s, c } = fixture();
    expect(D.chargeStatus(s, c, "2026-02-10")).toBe("Pendente");
    expect(D.chargeStatus(s, c, "2026-02-13")).toBe("Pendente");
    expect(D.chargeStatus(s, c, "2026-02-14")).toBe("Atrasado");
  });
  it("soma pagamentos parciais e quita somente quando o saldo é zero", () => {
    const { s, c } = fixture();
    D.addPayment(s, payment(c, 5000));
    expect(D.balance(s, c)).toBe(7000);
    expect(D.chargeStatus(s, c, "2026-02-06")).toBe("Parcialmente pago");
    D.addPayment(s, payment(c, 7000, "2026-02-06"));
    expect(D.chargeStatus(s, c, "2026-03-01")).toBe("Pago");
    expect(D.balance(s, c)).toBe(0);
  });
  it("estorno reabre saldo e não entra em relatório de recebimentos", () => {
    const { s, c } = fixture();
    const p = payment(c, 12000);
    D.addPayment(s, p);
    p.cancelled = true;
    expect(D.balance(s, c)).toBe(12000);
    expect(D.chargeStatus(s, c, "2026-03-01")).toBe("Atrasado");
    expect(
      D.reportRows(s, {
        start: "",
        end: "",
        category: "",
        financialCategory: "",
        type: "",
        status: "",
        method: "",
        athlete: "",
      }),
    ).toHaveLength(0);
  });
  it("rejeita valor negativo, excesso e duplicação de pagamento", () => {
    const { s, c } = fixture();
    expect(() => D.addPayment(s, payment(c, -1))).toThrow();
    expect(() => D.addPayment(s, payment(c, 12001))).toThrow();
    D.addPayment(s, payment(c, 5000));
    expect(() => D.addPayment(s, payment(c, 5000))).toThrow(/igual/);
  });
  it("isento nunca fica atrasado", () => {
    const { s, c } = fixture();
    c.amount = 0;
    expect(D.chargeStatus(s, c, "2026-12-01")).toBe("Isento");
  });
  it("limita dias 29–31 ao final do mês e trata ano bissexto", () => {
    expect(D.dueDate("2026-02", 31)).toBe("2026-02-28");
    expect(D.dueDate("2024-02", 31)).toBe("2024-02-29");
    expect(() => D.dueDate("2026-13", 10)).toThrow();
  });
  it("não gera antes da matrícula nem para inativos e preserva cobranças antigas", () => {
    const { s, a } = fixture();
    a.status = "Inativo";
    D.saveAthlete(s, a, true);
    expect(D.generateCharges(s, "2026-03")).toBe(0);
    expect(s.charges).toHaveLength(1);
    a.status = "Ativo";
    a.enrolled = "2026-04-01";
    D.saveAthlete(s, a, true);
    expect(D.generateCharges(s, "2026-03")).toBe(0);
  });
  it("parseia reais sem erros de ponto flutuante", () => {
    expect(D.cents("1.234,56")).toBe(123456);
    expect(D.cents("0.29")).toBe(29);
    expect(() => D.cents("abc")).toThrow();
  });
});
describe("atletas, histórico e presença", () => {
  it("edita, muda categoria e desativa sem excluir financeiro", () => {
    const { s, a, c } = fixture();
    const category: D.Category = {
      id: D.uid(),
      name: "Grupo A",
      active: true,
      minAge: 0,
      maxAge: 99,
      teacher: "",
      schedule: "",
      location: "",
      notes: "",
      parentId: "",
    };
    s.categories.push(category);
    D.saveAthlete(
      s,
      { ...a, categoryId: category.id, fee: 15000, status: "Inativo" },
      true,
    );
    expect(s.athletes).toHaveLength(1);
    expect(s.athletes[0].categoryId).toBe(category.id);
    expect(c.original).toBe(12000);
    expect(c.categoryId).toBe("");
    expect(s.audit.at(-1)?.before).toMatchObject({ fee: 12000 });
  });
  it("detecta acentos, espaços, nome aproximado e telefone compartilhado", () => {
    const { s, a } = fixture();
    a.phone = "(21) 99999-0000";
    D.saveAthlete(s, a, true);
    expect(D.findDuplicates(s, { name: "  JOAO  DA SILVA " })).toHaveLength(1);
    expect(D.findDuplicates(s, { name: "João da Siva" })).toHaveLength(1);
    expect(
      D.findDuplicates(s, { name: "Pedro", phone: "21999990000" }),
    ).toHaveLength(1);
    expect(() => D.saveAthlete(s, { ...a, id: D.uid() })).toThrow(/duplicata/);
  });
  it("rejeita data impossível e nascimento futuro", () => {
    const { s, a } = fixture();
    expect(() => D.saveAthlete(s, { ...a, birth: "2026-02-30" })).toThrow();
    expect(() => D.saveAthlete(s, { ...a, birth: "2099-01-01" })).toThrow();
  });
  it("calcula idade e frequência sem supor presença em dias não marcados", () => {
    const { s, a } = fixture();
    expect(D.age("2015-04-10", "2026-04-09")).toBe(10);
    expect(D.frequency(s, a.id)).toBeNull();
    s.attendance.push(
      {
        id: D.uid(),
        athleteId: a.id,
        categoryId: "",
        date: "2026-01-01",
        present: true,
        notes: "",
      },
      {
        id: D.uid(),
        athleteId: a.id,
        categoryId: "",
        date: "2026-01-02",
        present: false,
        notes: "",
      },
    );
    expect(D.frequency(s, a.id)).toBe(50);
  });
});
describe("importação segura", () => {
  it("reconhece aliases e prévia não altera a base; cancelar descarta plano", () => {
    const s = D.initialState();
    const map = autoMap(["Aluno", "Mensalidade", "Data de nascimento"]);
    const plans = planImport(
      s,
      [
        {
          Aluno: "Maria Santos",
          Mensalidade: "150,50",
          "Data de nascimento": "10/04/2015",
        },
      ],
      map,
      "athletes",
    );
    expect(plans[0].athlete?.fee).toBe(15050);
    expect(s.athletes).toHaveLength(0);
    commitImport(s, plans);
    expect(s.athletes).toHaveLength(1);
  });
  it("exige revisão ao reimportar e permite ignorar ou atualizar sem apagar campos não mapeados", () => {
    const { s, a } = fixture();
    const map = autoMap(["Nome", "Mensalidade"]);
    const plans = planImport(
      s,
      [{ Nome: a.name, Mensalidade: 150 }],
      map,
      "athletes",
    );
    expect(plans[0].action).toBe("review");
    expect(() => commitImport(s, plans)).toThrow(/Revise/);
    plans[0].action = "update";
    plans[0].target = a.id;
    commitImport(s, plans);
    expect(s.athletes[0].fee).toBe(15000);
    expect(s.athletes[0].birth).toBe(a.birth);
    expect(s.athletes).toHaveLength(1);
  });
  it("detecta duplicatas dentro da própria planilha", () => {
    const s = D.initialState();
    const plans = planImport(
      s,
      [{ Nome: "Pedro Santos" }, { Nome: "PEDRO SANTOS" }],
      autoMap(["Nome"]),
      "athletes",
    );
    expect(plans[1].action).toBe("review");
  });
  it("suporta importação parcial e ignora registros inválidos", () => {
    const s = D.initialState();
    const plans = planImport(
      s,
      [
        { Nome: "Ana", Mensalidade: 100 },
        { Nome: "", Mensalidade: "abc" },
      ],
      autoMap(["Nome", "Mensalidade"]),
      "athletes",
    );
    expect(plans[1].errors.length).toBeGreaterThan(0);
    expect(commitImport(s, plans)).toBe(1);
    expect(s.athletes[0].name).toBe("Ana");
  });
  it("arquivo vazio e colunas desconhecidas não gravam nada", () => {
    const s = D.initialState();
    expect(planImport(s, [], autoMap([]), "athletes")).toEqual([]);
    const p = planImport(s, [{ X: "abc" }], autoMap(["X"]), "athletes");
    expect(p[0].action).toBe("ignore");
    expect(commitImport(s, p)).toBe(0);
    expect(s.athletes).toHaveLength(0);
  });
  it("não cria categoria silenciosamente", () => {
    const s = D.initialState();
    const p = planImport(
      s,
      [{ Nome: "Ana", Categoria: "Sub-9" }],
      autoMap(["Nome", "Categoria"]),
      "athletes",
    );
    expect(p[0].errors[0]).toContain("não cadastrada");
  });
  it("importa pagamentos e ignora reimportações", () => {
    const { s, a } = fixture();
    const rows = [
      {
        Nome: a.name,
        Competência: "2026-02",
        Valor: "50,00",
        Data: "05/02/2026",
        Forma: "Pix",
      },
    ];
    const map = autoMap(Object.keys(rows[0]));
    let p = planImport(s, rows, map, "payments");
    expect(p[0].errors).toEqual([]);
    commitImport(s, p);
    expect(s.payments).toHaveLength(1);
    p = planImport(s, rows, map, "payments");
    expect(p[0].action).toBe("ignore");
    commitImport(s, p);
    expect(s.payments).toHaveLength(1);
  });
  it("lê Excel e CSV reais com cabeçalhos e datas", () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet([{ Aluno: "José", Mensalidade: 120 }]),
      "Atletas",
    );
    const bytes = XLSX.write(wb, { type: "array", bookType: "xlsx" });
    const loaded = XLSX.read(bytes, { type: "array" });
    expect(XLSX.utils.sheet_to_json(loaded.Sheets.Atletas)).toEqual([
      { Aluno: "José", Mensalidade: 120 },
    ]);
    const csv = XLSX.read("Nome;Mensalidade\nAna;120", { type: "string" });
    expect(
      XLSX.utils.sheet_to_json(csv.Sheets[csv.SheetNames[0]]),
    ).toHaveLength(1);
    expect(parseDate(46054)).toMatch(/^2026-/);
  });
});
describe("backup e relatórios", () => {
  it("não inventa estimativa sem histórico e usa a taxa das cobranças anteriores", () => {
    const { s, c } = fixture();
    expect(D.monthlyAnalysis(s, "2026-03").forecast).toBeNull();
    D.addPayment(s, payment(c, 6000));
    D.generateCharges(s, "2026-03");
    const result = D.monthlyAnalysis(s, "2026-03");
    expect(result.forecast).toBe(6000);
    expect(result.baseMonths).toBe(1);
    expect(result.historicalRate).toBe(0.5);
  });
  it("valida backup completo e rejeita referências quebradas, valores inválidos e cobranças duplicadas", () => {
    const { s, c } = fixture();
    expect(validateBackup(JSON.parse(JSON.stringify(s)))).toEqual(s);
    const broken = structuredClone(s);
    broken.charges.push({ ...c, id: D.uid() });
    expect(() => validateBackup(broken)).toThrow();
    const negative = structuredClone(s);
    negative.athletes[0].fee = -1;
    expect(() => validateBackup(negative)).toThrow();
    const orphan = structuredClone(s);
    orphan.athletes = [];
    expect(() => validateBackup(orphan)).toThrow();
    expect(() => validateBackup({ version: 3 })).toThrow();
  });
  it("combina filtros sem misturar despesas e receita nem contar cancelados", () => {
    const { s, c } = fixture();
    D.addPayment(s, payment(c, 5000));
    s.movements.push({
      id: D.uid(),
      type: "Despesa",
      description: "Campo",
      financialCategoryId: "",
      categoryId: "",
      athleteId: "",
      amount: 2000,
      date: "2026-02-05",
      method: "Pix",
      status: "Realizado",
      notes: "",
    });
    const f: D.ReportFilter = {
      start: "2026-02-01",
      end: "2026-02-28",
      category: "",
      financialCategory: "",
      type: "Receita",
      status: "Realizado",
      method: "Pix",
      athlete: c.athleteId,
    };
    expect(D.reportRows(s, f)).toHaveLength(1);
    expect(D.reportRows(s, { ...f, method: "Dinheiro" })).toHaveLength(0);
    expect(
      D.reportRows(s, { ...f, athlete: "", type: "Despesa" }).reduce(
        (n, r) => n + r.amount,
        0,
      ),
    ).toBe(2000);
  });
});
