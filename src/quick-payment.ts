import * as D from "./domain";

/** Reuses one base charge across both athlete views and all sporting categories. */
export function ensureMonthlyCharge(s:D.State, athleteId:string, month:string, chargeId?:string) {
 D.dueDate(month,1);
 if(month>D.today().slice(0,7)) throw new Error("Selecione o mês atual ou um mês anterior para registrar com a data de hoje.");
 const a=s.athletes.find(a=>a.id===athleteId);
 if(!a)throw new Error("Atleta não encontrado.");
 let c=chargeId?s.charges.find(c=>c.id===chargeId&&c.athleteId===a.id&&c.month===month):s.charges.find(c=>c.athleteId===a.id&&c.month===month&&!c.extraId);
 if(chargeId&&!c)throw new Error("Mensalidade não encontrada.");
 if(!c){
   if(!D.chargeGenerationPreview(s,month).eligible.some(x=>x.id===a.id))throw new Error("Confira o cadastro e o valor da mensalidade antes de marcar o pagamento.");
   c={id:D.uid(),athleteId:a.id,categoryId:a.categoryId,month,due:D.dueDate(month,a.dueDay),original:D.feeForMonth(s,a,month),amount:D.monthlyAmount(s,a,month),notes:a.financialNotes};
   s.charges.push(c);
 }
 return c;
}

/** Settles only the selected monthly charge. */
export function markMonthlyPaid(s:D.State,athleteId:string,month:string,chargeId?:string){
 const c=ensureMonthlyCharge(s,athleteId,month,chargeId);
 const amount=D.balance(s,c);
 if(!amount)return null;
 const p:D.Payment={id:D.uid(),chargeId:c.id,amount,date:D.today(),method:"Não informada",notes:"Quitação rápida pelo botão Marcar pago.",cancelled:false};
 D.addPayment(s,p);
 D.log(s,"Pagamento com um toque",c.id,null,p);
 return p.id;
}

export function undoQuickPayment(s:D.State,paymentId:string){
 const p=s.payments.find(p=>p.id===paymentId);
 if(!p||p.cancelled)return;
 if(p.imported||p.notes!=="Quitação rápida pelo botão Marcar pago.")throw new Error("Use o histórico financeiro para ajustar este pagamento.");
 const before=structuredClone(p);p.cancelled=true;
 D.log(s,"Desfeito pagamento com um toque",p.chargeId,before,p);
}
