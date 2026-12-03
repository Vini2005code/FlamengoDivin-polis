import {useState} from "react";
import * as D from "../domain";
import {type Common,athleteName,catName} from "../shared";
import {Modal,Badge} from "../ui";
import {QuickPayment} from "./QuickPayment";
import {ReceiptDialog} from "./ReceiptDialog";

/** Athlete-scoped ledger, shared by the two views without changing sidebar or filters. */
export function AthletePayments({s,mutate,athleteId,onClose}:Pick<Common,"s"|"mutate">&{athleteId:string;onClose:()=>void}){
 const month=D.today().slice(0,7),a=s.athletes.find(a=>a.id===athleteId)!;
 const [receipt,setReceipt]=useState<{month:string;chargeId?:string}|null>(null);
 const charges=s.charges.filter(c=>c.athleteId===athleteId).sort((a,b)=>b.month.localeCompare(a.month)||a.due.localeCompare(b.due));
 const current=charges.filter(c=>c.month===month),previous=charges.filter(c=>c.month!==month);
 const canCreate=D.chargeGenerationPreview(s,month).eligible.some(a=>a.id===athleteId);
 const renderCharge=(c:D.Charge)=><div className="athlete-payment-row" key={c.id}><div><strong>{D.monthBR(c.month)} · {c.extraId?catName(s,c.extraId):"Mensalidade"}</strong><span>Devido {D.money(c.amount)} · recebido {D.money(D.paid(s,c))} · saldo {D.money(D.balance(s,c))}</span><Badge>{D.chargeStatus(s,c)}</Badge></div><div className="inline"><QuickPayment s={s} mutate={mutate} athleteId={athleteId} month={c.month} chargeId={c.id}/>{D.balance(s,c)>0&&<button className="secondary compact" onClick={()=>setReceipt({month:c.month,chargeId:c.id})}>Detalhar recebimento</button>}</div></div>;
 return <Modal title="Mensalidades do atleta" onClose={onClose} wide><div className="athlete-payments-body"><h3>{athleteName(s,athleteId)}</h3><h4>Mês atual · {D.monthBR(month)}</h4>{!current.some(c=>!c.extraId)&&<div className="athlete-payment-row"><div><strong>Mensalidade · {a.feeUnknown||a.legacy?.feeUnknown?"A definir":D.money(D.monthlyAmount(s,a,month))}</strong><span>Ainda não lançada neste mês</span></div><div className="inline"><QuickPayment s={s} mutate={mutate} athleteId={athleteId}/>{canCreate&&D.monthlyAmount(s,a,month)>0&&<button className="secondary compact" onClick={()=>setReceipt({month})}>Detalhar recebimento</button>}</div></div>}{current.map(renderCharge)}
 <details className="financial-history"><summary>Meses anteriores · {previous.length} lançamentos</summary>{previous.length?previous.map(renderCharge):<p>Nenhuma mensalidade anterior registrada.</p>}</details>
 <details className="financial-history"><summary>Histórico de recebimentos</summary>{s.payments.filter(p=>charges.some(c=>c.id===p.chargeId)).slice().reverse().map(p=><div className="athlete-payment-row" key={p.id}><div><strong>{D.monthBR(charges.find(c=>c.id===p.chargeId)!.month)} · {D.money(p.amount)}</strong><span>{p.date?D.dateBR(p.date):"Data não informada na planilha"} · {p.method}</span><span>{p.notes}</span></div><Badge>{p.cancelled?"Estornado":"Realizado"}</Badge></div>)}</details></div><footer className="modal-footer"><button className="secondary" onClick={onClose}>Fechar</button></footer>{receipt&&<ReceiptDialog s={s} mutate={mutate} athleteId={athleteId} {...receipt} onClose={()=>setReceipt(null)}/>}</Modal>;
}
