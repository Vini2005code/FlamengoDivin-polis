import * as D from "./domain";
export const pages=["Dashboard","Atletas","Calendário semanal","Financeiro","Presença","Categorias e turmas","Relatórios","Alertas","Configurações"] as const;
export type Page=typeof pages[number];
export type NavigationContext={month?:string;category?:string};
export type Navigate=(page:string,id?:string,context?:NavigationContext)=>void;

/** Sidebar is neutral; contextual shortcuts carry only explicit, validated context. */
export function navigationTarget(s:D.State,target:string,id="",context:NavigationContext={}){
 const page=target==="Todos os atletas"?"Atletas":target;
 if(!pages.includes(page as Page))throw new Error("Destino de navegação não reconhecido.");
 const athlete=s.athletes.find(a=>a.id===id);
 const charge=page==="Financeiro"?s.charges.find(c=>c.id===id):undefined;
 const month=charge?.month||context.month||D.today().slice(0,7);
 D.dueDate(month,1);
 return {page:page as Page,focus:charge?.athleteId||athlete?.id||((id==="new"&&(page==="Atletas"||page==="Categorias e turmas"))?"new":""),
   athleteView:target==="Todos os atletas"||!!athlete?"all":"categories",
   archived:page==="Atletas"&&athlete?.status==="Inativo",
   month,category:s.categories.some(c=>c.id===context.category)?context.category!:"",chargeId:charge?.id||""};
}
