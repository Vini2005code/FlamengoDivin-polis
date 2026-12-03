import {it,expect} from "vitest";
import * as D from "./domain";
import {navigationTarget,pages} from "./navigation";
function fixture(){const s=D.initialState(),a={...D.newAthlete(s.settings),name:"Atleta",enrolled:""};s.athletes.push(a);D.generateCharges(s,"2026-10");return {s,a,c:s.charges[0]};}
it("todas as opções da sidebar abrem destinos válidos sem carregar filtros de atleta ou dívida",()=>{
 const {s}=fixture();for(const page of pages){const n=navigationTarget(s,page);expect(n.page).toBe(page);expect(n.focus).toBe("");expect(n.chargeId).toBe("");expect(n.category).toBe("");expect(n.month).toBe(D.today().slice(0,7));expect(n.athleteView).toBe("categories");}
 expect(()=>navigationTarget(s,"Página inexistente")).toThrow();
});
it("atalho de cobrança abre exatamente o atleta, cobrança e competência do alerta",()=>{
 const {s,a,c}=fixture();const n=navigationTarget(s,"Financeiro",c.id);expect(n).toMatchObject({page:"Financeiro",focus:a.id,chargeId:c.id,month:"2026-10"});
});
it("pagamentos do atleta não deslocam silenciosamente a competência para a dívida mais antiga",()=>{
 const {s,a}=fixture();expect(navigationTarget(s,"Financeiro",a.id)).toMatchObject({focus:a.id,chargeId:"",month:D.today().slice(0,7)});
});
it("atalho do dashboard leva o período e categoria explícitos sem poluir a próxima navegação neutra",()=>{
 const {s}=fixture();const cat={id:D.uid(),name:"Sub-10",active:true,minAge:0,maxAge:10,teacher:"",schedule:"",location:"",notes:"",parentId:""};s.categories.push(cat);
 expect(navigationTarget(s,"Financeiro","",{month:"2026-11",category:cat.id})).toMatchObject({month:"2026-11",category:cat.id});
 expect(navigationTarget(s,"Financeiro").category).toBe("");expect(navigationTarget(s,"Financeiro","",{category:"ausente"}).category).toBe("");
});
it("ficha e novo atleta ficam na única aba Atletas; registros inativos abrem no arquivo",()=>{
 const {s,a}=fixture();expect(navigationTarget(s,"Todos os atletas",a.id)).toMatchObject({page:"Atletas",focus:a.id,athleteView:"all"});
 expect(navigationTarget(s,"Atletas","new")).toMatchObject({page:"Atletas",focus:"new"});a.status="Inativo";
 expect(navigationTarget(s,"Atletas",a.id).archived).toBe(true);
 expect(navigationTarget(s,"Categorias e turmas","new").focus).toBe("new");
});
