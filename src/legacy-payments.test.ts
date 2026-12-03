import {expect,it} from "vitest";
import * as XLSX from "xlsx";
import * as D from "./domain";
import {validateBackup} from "./repository";
import {applySettlements,planSettlements} from "./legacy-payments";

function fixture(mark="PAGO",color="") {
 const s=D.initialState();
 const row=Array(15).fill("");row[1]="Atleta teste";row[12]=mark;
 const a={...D.newAthlete(s.settings),name:row[1],legacy:{birthYear:"",father:"",fatherPhone:"",mother:"",motherPhone:"",document:"",guardianDocument:"",feeUnknown:false,issues:[],sources:[{sheet:"CADASTRO ",row:5,values:row}],financial:[]}};
 s.athletes.push(a);
 const ws=XLSX.utils.aoa_to_sheet([[],[],[],[],row]);
 if(color)ws.M5={t:"s",v:mark,s:{fgColor:{rgb:color}}};
 return {s,w:{SheetNames:["CADASTRO "],Sheets:{"CADASTRO ":ws}} as XLSX.WorkBook};
}
it("reconhece cor sem texto, preserva a origem e não inventa data nem duplica pagamentos",()=>{
 const {s,w}=fixture("","2CEE0E");const p=planSettlements(w,s);
 expect(p.entries).toHaveLength(1);applySettlements(s,p);applySettlements(s,p);
 expect(s.charges).toHaveLength(1);expect(s.payments).toHaveLength(1);
 expect(s.payments[0].date).toBe("");expect(D.chargeStatus(s,s.charges[0])).toBe("Pago");expect(validateBackup(s)).toEqual(s);
 expect(D.reportRows(s,{start:"",end:"",category:"",financialCategory:"",type:"",status:"",method:"",athlete:""})).toHaveLength(0);
});
it("não cria dívidas a partir de células sem marcação",()=>{
 const {s,w}=fixture("");applySettlements(s,planSettlements(w,s));expect(s.charges).toHaveLength(0);
});
it("bolsa isenta somente a competência e valores explícitos mantêm parcial e excedente",()=>{
 for(const [mark,paid,status] of [["BOLSA",0,"Isento"],["60,00 ?",6000,"Atrasado"],["200,00?",20000,"Pago"]] as const){
 const {s,w}=fixture(mark);applySettlements(s,planSettlements(w,s));
 expect(D.paid(s,s.charges[0])).toBe(paid);expect(D.chargeStatus(s,s.charges[0],"2026-12-03")).toBe(status);
 expect(s.athletes[0].discountType).toBe("Fixo");expect(()=>validateBackup(s)).not.toThrow();
 }
});
it("preserva datas explícitas e dados financeiros existentes",()=>{
 const {s,w}=fixture("26/11/26");const plan=planSettlements(w,s);expect(plan.entries[0].date).toBe("2026-11-26");
 applySettlements(s,plan);s.payments[0].cancelled=true;expect(applySettlements(s,plan).preserved).toBe(1);expect(s.payments).toHaveLength(1);
});
it("rejeita marcações incompatíveis para o mesmo atleta/mês e linha com nome diferente",()=>{
 const {s,w}=fixture();const row=Array(15).fill("");row[1]="Atleta teste";row[12]="BOLSA";
 XLSX.utils.sheet_add_aoa(w.Sheets["CADASTRO "],[row],{origin:"A6"});s.athletes[0].legacy!.sources.push({sheet:"CADASTRO ",row:6,values:row});
 const plan=planSettlements(w,s);expect(plan.conflicts).toHaveLength(1);expect(plan.entries).toHaveLength(0);
 const other=fixture();other.w.Sheets["CADASTRO "].B5.v="Outra pessoa";expect(planSettlements(other.w,other.s).unmatched).toBe(1);
});
it("continua exigindo data e limite de valor para recebimentos manuais",()=>{
 const {s,w}=fixture();applySettlements(s,planSettlements(w,s));delete s.payments[0].imported;
 expect(()=>validateBackup(s)).toThrow(/Pagamento inválido/);
 s.payments[0].date="2026-10-10";s.payments[0].amount=20000;expect(()=>validateBackup(s)).toThrow(/excedem/);
});
it("reconhece uma linha movida sem associar homônimos com anos divergentes",()=>{
 const {s,w}=fixture();s.athletes[0].legacy!.sources[0].row=20;
 expect(planSettlements(w,s).entries).toHaveLength(1);
 const other=structuredClone(s.athletes[0]);other.id=D.uid();s.athletes.push(other);
 expect(planSettlements(w,s).entries).toHaveLength(0);
 expect(planSettlements(w,s).unmatched).toBe(1);
});
