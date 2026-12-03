import * as D from "../domain";
import {ensureMonthlyCharge} from "../quick-payment";
import {BRDateInput} from "../date-input";
import {type Common,athleteName,formValue} from "../shared";
import {Modal,Field} from "../ui";

export function ReceiptDialog({s,mutate,athleteId,month,chargeId,onClose}:Pick<Common,"s"|"mutate">&{athleteId:string;month:string;chargeId?:string;onClose:()=>void}){
 const a=s.athletes.find(a=>a.id===athleteId)!;
 const c=chargeId?s.charges.find(c=>c.id===chargeId):s.charges.find(c=>c.athleteId===athleteId&&c.month===month&&!c.extraId);
 const balance=c?D.balance(s,c):D.monthlyAmount(s,a,month);
 return <Modal title="Registrar pagamento" onClose={onClose}><form onSubmit={async e=>{
 e.preventDefault();const f=new FormData(e.currentTarget);
 if(await mutate(state=>{const charge=chargeId?state.charges.find(x=>x.id===chargeId&&x.athleteId===athleteId&&x.month===month):ensureMonthlyCharge(state,athleteId,month);if(!charge)throw new Error("Mensalidade não encontrada.");const p:D.Payment={id:D.uid(),chargeId:charge.id,amount:D.cents(f.get("amount")),date:formValue(f,"date"),method:formValue(f,"method"),notes:formValue(f,"notes"),cancelled:false};D.addPayment(state,p);D.log(state,"Registro de pagamento",charge.id,null,p);},"Pagamento registrado. O saldo foi atualizado."))onClose();
 }}><div className="form-grid"><p className="span-2">{athleteName(s,athleteId)} · {D.monthBR(month)}<br/>Saldo restante: <strong>{D.money(balance)}</strong></p>
 <Field label="Valor recebido (R$) *"><input autoFocus type="number" name="amount" min="0.01" max={balance/100} step="0.01" required defaultValue={balance/100}/></Field>
 <Field label="Data do pagamento *"><BRDateInput type="date" name="date" max={D.today()} defaultValue={D.today()} required/></Field>
 <Field label="Forma de pagamento"><select name="method">{s.settings.methods.map(x=><option key={x}>{x}</option>)}</select></Field>
 <Field label="Observação" wide><textarea name="notes"/></Field><p className="form-hint span-2">Para pagamentos parciais, informe apenas o valor recebido agora.</p></div>
 <footer className="modal-footer"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button type="submit">Confirmar pagamento</button></footer></form></Modal>;
}
