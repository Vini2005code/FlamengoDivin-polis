import { expect, it } from "vitest";
import { initialState, newAthlete } from "./domain";
import { compareAthletesByAge, groupAthletesByAge } from "./athlete-groups";
it("agrupa pela idade atual, respeita aniversário e deixa nascimento desconhecido ao final", () => {
  const settings = initialState().settings;
  const a = { ...newAthlete(settings), birth: "2016-12-02" };
  const b = { ...newAthlete(settings), birth: "2016-12-01" };
  const c = newAthlete(settings);
  const groups = groupAthletesByAge([c, b, a], "2026-12-01");
  expect(groups.map((g) => g.label)).toEqual([
    "9 anos",
    "10 anos",
    "Idade a confirmar",
  ]);
  expect(groups[0].athletes[0].id).toBe(a.id);
});
it("não atribui idade exata quando a origem tem apenas o ano", () => {
  const a = {
    ...newAthlete(initialState().settings),
    legacy: { birthYear: "2016" },
  } as any;
  const group = groupAthletesByAge([a], "2026-12-01")[0];
  expect(group.label).toBe("9–10 anos");
  expect(group.hint).toContain("data a confirmar");
});
it("não apresenta idade negativa para data futura inconsistente da origem", () => {
  const a = {
    ...newAthlete(initialState().settings),
    birth: "2026-12-12",
    legacy: { birthYear: "2016" },
  } as any;
  expect(groupAthletesByAge([a], "2026-12-01")[0].label).toBe("Idade a confirmar");
});

it('não agrupa como idade confirmada quando ano e nascimento se contradizem',()=>{const a={...newAthlete(initialState().settings),birth:'2022-01-01',legacy:{birthYear:'2012'}} as any;expect(groupAthletesByAge([a],'2026-12-01')[0].label).toBe('Idade a confirmar');});

it("ordena por nascimento inclusive dentro da mesma idade e permite inverter", () => {
  const base = newAthlete(initialState().settings);
  const younger = { ...base, id: "younger", name: "Zeca", birth: "2016-10-01" };
  const older = { ...base, id: "older", name: "Ana", birth: "2016-02-01" };
  const oldest = { ...base, id: "oldest", birth: "2015-01-01" };
  const rows = [older, oldest, younger];
  expect([...rows].sort((a, b) => compareAthletesByAge(a, b, "youngest", "2026-12-02")).map(a => a.id)).toEqual(["younger", "older", "oldest"]);
  expect([...rows].sort((a, b) => compareAthletesByAge(a, b, "oldest", "2026-12-02")).map(a => a.id)).toEqual(["oldest", "older", "younger"]);
});

it("mantém datas ausentes e contraditórias no fim nas duas direções", () => {
  const base = newAthlete(initialState().settings);
  const known = { ...base, id: "known", birth: "2016-01-01" };
  const absent = { ...base, id: "absent", name: "Ana" };
  const conflict = { ...base, id: "conflict", name: "Bia", birth: "2021-01-01", legacy: { birthYear: "2012" } } as any;
  for (const direction of ["youngest", "oldest"] as const) {
    expect([absent, conflict, known].sort((a, b) => compareAthletesByAge(a, b, direction, "2026-12-02")).map(a => a.id)).toEqual(["known", "absent", "conflict"]);
  }
});

it("inclui anos estimados na ordem cronológica sem alterar o nascimento", () => {
  const base = newAthlete(initialState().settings);
  const estimated = { ...base, id: "estimated", legacy: { birthYear: "2018" } } as any;
  const older = { ...base, id: "older", birth: "2017-12-31" };
  const younger = { ...base, id: "younger", birth: "2019-01-01" };
  expect([older, estimated, younger].sort((a, b) => compareAthletesByAge(a, b, "youngest", "2026-12-02")).map(a => a.id)).toEqual(["younger", "estimated", "older"]);
  expect(estimated.birth).toBe("");
});
