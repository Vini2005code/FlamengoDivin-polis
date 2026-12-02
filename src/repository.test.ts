import "fake-indexeddb/auto";
import { expect, it } from "vitest";
import { initialState, newAthlete } from "./domain";
import { loadState, persistState, validateBackup } from "./repository";
it("restaura cópia serializada e preserva a base quando um backup inválido é rejeitado", async () => {
  const loaded = await loadState();
  const saved = validateBackup(JSON.parse(JSON.stringify(loaded.state)));
  const working = structuredClone(saved);
  working.settings.name = "Alteração temporária";
  let revision = await persistState(working, loaded.revision);
  revision = await persistState(saved, revision);
  const restored = await loadState();
  expect(restored.state).toEqual(saved);
  expect(restored.revision).toBe(revision);
  const invalid = structuredClone(saved);
  invalid.settings.dueDay = 99;
  await expect(persistState(invalid, revision)).rejects.toThrow();
  expect((await loadState()).state).toEqual(saved);
});
it("persiste, reabre e rejeita gravações concorrentes de abas desatualizadas", async () => {
  const start = await loadState();
  const state = initialState();
  state.athletes.push({
    ...newAthlete(state.settings),
    name: "Atleta de teste",
    document: "01.234.567-X",
  });
  const revision = await persistState(state, start.revision);
  const reopened = await loadState();
  expect(reopened.state.athletes[0].name).toBe("Atleta de teste");
  expect(reopened.state.athletes[0].document).toBe("01.234.567-X");
  expect(reopened.revision).toBe(revision);
  await expect(persistState(initialState(), start.revision)).rejects.toThrow(
    /outra aba/,
  );
  const again = await loadState();
  expect(again.state.athletes).toHaveLength(1);
});
it("aceita backups anteriores sem CPF ou RG e rejeita documento com tipo inválido", () => {
  const state = initialState();
  state.athletes.push({ ...newAthlete(state.settings), name: "Atleta anterior" });
  expect(validateBackup(structuredClone(state)).athletes[0].document).toBeUndefined();
  (state.athletes[0] as any).document = 123456;
  expect(() => validateBackup(state)).toThrow(/Atleta inválido/);
});
