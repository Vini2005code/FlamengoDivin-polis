import {expect,it} from "vitest";
import * as D from "./domain";
import {ensureMonthlyCharge,markMonthlyPaid,undoQuickPayment} from "./quick-payment";
import {validateBackup} from "./repository";
function setup(){const s=D.initialState(),a={...D.newAthlete(s.settings),name:"Teste",enrolled:"",categoryId:"",fee:12000,discountType:"Percentual" as const,discount:50};s.athletes.push(a);return {s,a,month:D.today().slice(0,7)};}
it("cria apenas a mensalidade do atleta e registra o desconto, data de hoje e forma não informada",()=>{
 const {s,a,month}=setup();s.athletes.push({...a,id:D.uid(),name:"Outro"});
 const id=markMonthlyPaid(s,a.id,month);expect(id).toBeTruthy();expect(s.charges).toHaveLength(1);
 expect(s.payments[0]).toMatchObject({amount:6000,date:D.today(),method:"Não informada"});expect(D.chargeStatus(s,s.charges[0])).toBe("Pago");expect(()=>validateBackup(s)).not.toThrow();
 expect(markMonthlyPaid(s,a.id,month)).toBeNull();expect(s.payments).toHaveLength(1);
});
it("quita apenas o saldo parcial e desfaz somente o novo pagamento sem apagar histórico",()=>{
 const {s,a,month}=setup();D.generateCharges(s,month);D.addPayment(s,{id:D.uid(),chargeId:s.charges[0].id,amount:2000,date:D.today(),method:"Pix",notes:"Parcial",cancelled:false});
 const id=markMonthlyPaid(s,a.id,month)!;expect(s.payments[1].amount).toBe(4000);undoQuickPayment(s,id);
 expect(D.balance(s,s.charges[0])).toBe(4000);expect(s.payments[0].cancelled).toBe(false);expect(s.payments[1].cancelled).toBe(true);expect(s.charges).toHaveLength(1);
 markMonthlyPaid(s,a.id,month);expect(D.balance(s,s.charges[0])).toBe(0);expect(()=>validateBackup(s)).not.toThrow();
});
it("isenta sem gerar receita e preserva a separação de turmas extras",()=>{
 const {s,a,month}=setup();a.discount=100;markMonthlyPaid(s,a.id,month);expect(s.payments).toHaveLength(0);expect(D.chargeStatus(s,s.charges[0])).toBe("Isento");
 const extra={...s.charges[0],id:D.uid(),extraId:"extra",original:9000,amount:9000};s.charges.push(extra);markMonthlyPaid(s,a.id,month,extra.id);
 expect(s.payments[0].chargeId).toBe(extra.id);expect(s.charges[0].amount).toBe(0);
});
it("não cria cobranças para cadastro sem valor ou matrícula futura e exige a cobrança selecionada",()=>{
 const {s,a,month}=setup();a.feeUnknown=true;expect(()=>markMonthlyPaid(s,a.id,month)).toThrow();expect(s.charges).toHaveLength(0);
 a.feeUnknown=false;a.enrolled="2099-01-01";expect(()=>markMonthlyPaid(s,a.id,month)).toThrow();expect(()=>markMonthlyPaid(s,a.id,month,"inexistente")).toThrow();expect(s.payments).toHaveLength(0);
});
it("recebimento detalhado e pagamento rápido reutilizam a mesma mensalidade sem criar outro atleta",()=>{
 const {s,a,month}=setup();const charge=ensureMonthlyCharge(s,a.id,month);
 D.addPayment(s,{id:D.uid(),chargeId:charge.id,amount:1500,date:D.today(),method:"Pix",notes:"Recebimento detalhado",cancelled:false});
 expect(ensureMonthlyCharge(s,a.id,month).id).toBe(charge.id);
 markMonthlyPaid(s,a.id,month);expect(s.athletes).toHaveLength(1);expect(s.charges).toHaveLength(1);expect(s.payments.map(p=>p.amount)).toEqual([1500,4500]);expect(D.balance(s,charge)).toBe(0);expect(()=>validateBackup(s)).not.toThrow();
});
