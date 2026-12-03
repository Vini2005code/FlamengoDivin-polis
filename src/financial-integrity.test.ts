import {it,expect} from "vitest";
import * as D from "./domain";
import {validateBackup} from "./repository";
function fixture(){const s=D.initialState();s.athletes.push({...D.newAthlete(s.settings),name:"Teste",enrolled:""});D.generateCharges(s,"2026-10");const c=s.charges[0];s.payments.push({id:D.uid(),chargeId:c.id,amount:20000,date:"2026-10-10",method:"Planilha",notes:"200 recebido",cancelled:false,imported:{sheet:"Origem",row:5,mark:"200,00"}});return {s,c};}
it("preserva excedente recebido e limita a taxa de quitação à cobrança devida",()=>{
 const {s,c}=fixture();expect(()=>validateBackup(s)).not.toThrow();expect(D.paid(s,c)).toBe(20000);expect(D.balance(s,c)).toBe(0);D.generateCharges(s,"2026-11");const analysis=D.monthlyAnalysis(s,"2026-11");expect(analysis.historicalRate).toBe(1);expect(analysis.forecast).toBe(12000);
});
it("impede duplicidade de importação e soma de recebimentos superior ao saldo com importação parcial",()=>{
 const {s,c}=fixture();s.payments[0].amount=6000;s.payments.push({...s.payments[0],id:D.uid(),imported:undefined,amount:7000});expect(()=>validateBackup(s)).toThrow(/excedem/);
 s.payments[1].amount=6000;expect(()=>validateBackup(s)).not.toThrow();s.payments[1].imported={sheet:"Outra",row:7,mark:"PAGO"};expect(()=>validateBackup(s)).toThrow(/excedem/);expect(c.amount).toBe(12000);
});
it("validação recusa desconto em reais com fração de centavo",()=>{const {s}=fixture();s.athletes[0].discount=1.5;expect(()=>validateBackup(s)).toThrow(/Atleta inválido/);});
