import {useRef,useState} from "react";
import {Check} from "lucide-react";
import * as D from "../domain";
import {markMonthlyPaid,undoQuickPayment} from "../quick-payment";
import type {Common} from "../shared";

export function QuickPayment({s,mutate,athleteId,month=D.today().slice(0,7),chargeId}:Pick<Common,"s"|"mutate">&{athleteId:string;month?:string;chargeId?:string}){
 const lock=useRef(false),[busy,setBusy]=useState(false),[last,setLast]=useState<string|null>(null);
 const a=s.athletes.find(a=>a.id===athleteId);
 const c=chargeId?s.charges.find(c=>c.id===chargeId):s.charges.find(c=>c.athleteId===athleteId&&c.month===month&&!c.extraId);
 if(!a)return null;
 const amount=c?D.balance(s,c):D.monthlyAmount(s,a,month);
 const settled=!!c&&amount===0;
 const unavailable=month>D.today().slice(0,7)||(!c&&!D.chargeGenerationPreview(s,month).eligible.some(x=>x.id===a.id));
 const canUndo=last&&s.payments.some(p=>p.id===last&&p.chargeId===c?.id&&!p.cancelled);
 return <span className="quick-payment"><button type="button" className={`compact quick-pay-button${settled?" settled":""}`} disabled={busy||settled||unavailable} title={settled?`Mensalidade de ${D.monthBR(month)} quitada`:`Registrar ${D.money(amount)} em ${D.dateBR(D.today())}. Forma de pagamento não informada.`} aria-label={`${settled?(c?.amount===0?"Isento":"Pago"):"Marcar pago"} · ${a.name} · ${D.monthBR(month)}`} onClick={async()=>{
 if(lock.current)return;lock.current=true;setBusy(true);
 try{let id:string|null=null;const ok=await mutate(state=>{id=markMonthlyPaid(state,athleteId,month,chargeId);},amount===0?`Isenção de ${D.monthBR(month)} registrada.`:`Mensalidade de ${D.monthBR(month)} paga. Recebimento registrado com a data de hoje.`);if(ok)setLast(id);}finally{lock.current=false;setBusy(false);}
 }}><Check size={14}/>{busy?"Salvando…":settled?(c?.amount===0?"Isento":"Pago"):amount===0?"Registrar isenção":"Marcar pago"}</button>{canUndo&&<button type="button" className="secondary compact" disabled={busy} onClick={async()=>{if(lock.current)return;lock.current=true;setBusy(true);try{if(await mutate(state=>undoQuickPayment(state,last!),"Pagamento desfeito. O saldo foi atualizado."))setLast(null);}finally{lock.current=false;setBusy(false);}}}>Desfazer</button>}</span>;
}
