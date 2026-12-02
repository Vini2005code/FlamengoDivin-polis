import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import * as D from "./domain";
import { loadState, persistState, validateBackup } from "./repository";

function expense(frequency?: D.Movement["expenseFrequency"]): D.Movement {
  return {
    id: D.uid(), type: "Despesa", description: "Aluguel do campo",
    financialCategoryId: "", categoryId: "", athleteId: "", amount: 50000,
    date: "2026-02-10", method: "Pix", status: "Pendente", notes: "",
    ...(frequency ? { expenseFrequency: frequency } : {}),
  };
}

describe("despesas mensais e únicas", () => {
  it("preserva as duas classificações ao salvar e reabrir a base", async () => {
    const state = D.initialState();
    state.movements.push(expense("Mensal"), expense("Única"));
    const before = await loadState();
    await persistState(state, before.revision);
    const reopened = await loadState();
    expect(reopened.state.movements.map(D.expenseFrequency)).toEqual(["Mensal", "Única"]);
    expect(reopened.state.movements.map(m => m.amount)).toEqual([50000, 50000]);
  });

  it("mantém lançamentos antigos compatíveis e rejeita frequência inválida", () => {
    const state = D.initialState();
    state.movements.push(expense());
    expect(validateBackup(state)).toEqual(state);
    expect(D.expenseFrequency(state.movements[0])).toBe("Única");
    (state.movements[0] as any).expenseFrequency = "Semanal";
    expect(() => validateBackup(state)).toThrow(/Movimentação inválida/);
    state.movements[0].expenseFrequency = "Mensal";
    state.movements[0].type = "Receita";
    expect(() => validateBackup(state)).toThrow(/Movimentação inválida/);
  });

  it("mantém a frequência nos relatórios sem contar despesas canceladas", () => {
    const state = D.initialState();
    state.movements.push(expense("Mensal"), { ...expense("Única"), status: "Realizado" }, { ...expense("Mensal"), status: "Cancelado" });
    const rows = D.reportRows(state, { start: "2026-02-01", end: "2026-02-28", category: "", financialCategory: "", type: "Despesa", status: "", method: "", athlete: "" });
    expect(rows.map(r => r.expenseFrequency)).toEqual(["Mensal", "Única"]);
    expect(rows.reduce((sum, r) => sum + r.amount, 0)).toBe(100000);
    expect(state.movements).toHaveLength(3);
  });
});

describe("prévia da geração de mensalidades", () => {
  it("gera exatamente a prévia, aplica desconto e isenção e não repete o mês", () => {
    const state = D.initialState();
    const base = D.newAthlete(state.settings);
    const make = (name: string, patch: Partial<D.Athlete> = {}): D.Athlete => ({ ...base, id: D.uid(), name, enrolled: "2025-01-01", fee: 10000, ...patch });
    const ready = make("Pronto", { discountType: "Percentual", discount: 10, dueDay: 31 });
    const exempt = make("Isento", { discountType: "Isento" });
    state.athletes.push(ready, exempt,
      make("Valor a definir", { feeUnknown: true }),
      make("Matrícula ausente", { enrolled: "", feeUnknown: true }),
      make("Matrícula posterior", { enrolled: "2026-03-01" }),
      make("Inativo", { status: "Inativo" }),
      make("Aguardando", { status: "Aguardando matrícula" }),
    );
    const preview = D.chargeGenerationPreview(state, "2026-02");
    expect(preview.eligible.map(a => a.id)).toEqual([ready.id, exempt.id]);
    expect(preview.missingData).toBe(2);
    expect(preview.futureEnrollment).toBe(1);
    expect(preview.inactive).toBe(2);
    expect(state.charges).toHaveLength(0);
    expect(D.generateCharges(state, "2026-02")).toBe(preview.eligible.length);
    expect(state.charges.map(c => c.amount)).toEqual([9000, 0]);
    expect(state.charges[0].due).toBe("2026-02-28");
    expect(state.payments).toHaveLength(0);
    expect(D.chargeGenerationPreview(state, "2026-02").existing).toBe(2);
    const saved = structuredClone(state.charges);
    expect(D.generateCharges(state, "2026-02")).toBe(0);
    expect(state.charges).toEqual(saved);
  });

  it("não cria nada quando só há cadastros pendentes e rejeita mês inválido", () => {
    const state = D.initialState();
    state.athletes.push({ ...D.newAthlete(state.settings), name: "Pendente", feeUnknown: true });
    expect(D.chargeGenerationPreview(state, "2026-02").eligible).toHaveLength(0);
    expect(D.generateCharges(state, "2026-02")).toBe(0);
    expect(state.charges).toHaveLength(0);
    expect(() => D.generateCharges(state, "2026-13")).toThrow();
  });
});
