import {it,expect} from "vitest";
import * as D from "./domain";
import {athleteInGroup} from "./memberships";
it("chamada e categorias consideram o mesmo atleta nos dois Subs e na turma extra vigente",()=>{
 const a={...D.newAthlete(D.initialState().settings),categoryId:"sub13",categoryConfirmed:true,additionalCategoryIds:["sub15"],extras:[{categoryId:"personal",fee:9000,dueDay:10,start:"2026-11-01",active:true}]};
 expect(athleteInGroup(a,"sub13","2026-12-03")).toBe(true);expect(athleteInGroup(a,"sub15","2026-12-03")).toBe(true);expect(athleteInGroup(a,"personal","2026-12-03")).toBe(true);
 expect(athleteInGroup(a,"personal","2026-10-01")).toBe(false);a.extras[0].active=false;expect(athleteInGroup(a,"personal","2026-12-03")).toBe(false);
 a.status="Inativo";expect(athleteInGroup(a,"sub13")).toBe(false);
});
it("não apresenta classificação não confirmada como vínculo de categoria",()=>{
 const a={...D.newAthlete(D.initialState().settings),categoryId:"sub13",categoryConfirmed:false};expect(athleteInGroup(a,"sub13")).toBe(false);expect(athleteInGroup(a,"")).toBe(false);
});
