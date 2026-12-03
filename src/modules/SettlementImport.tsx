import {useState} from "react";
import * as XLSX from "xlsx";
import * as D from "../domain";
import {planSettlements, applySettlements, type SettlementPlan} from "../legacy-payments";
import {type Common, athleteName} from "../shared";
import {Modal} from "../ui";

export function SettlementImport({s,mutate}:Pick<Common,"s"|"mutate">) {
 const [open,setOpen]=useState(false),[error,setError]=useState("");
 const [plan,setPlan]=useState<SettlementPlan|null>(null),[busy,setBusy]=useState(false);
 return <><button className="secondary" onClick={()=>{setOpen(true);setPlan(null);setError("");}}>Conciliar pagamentos da planilha</button>{open&&<Modal title="Pagamentos da gestão original" onClose={()=>!busy&&setOpen(false)} wide>
 <p>Outubro, novembro e dezembro de 2026. Marcações e cores de pagamento confirmadas; bolsa isenta o mês. Valores explícitos são preservados. Células vazias sem cor não geram dívida.</p>
 <label className="field">Planilha original (.xls ou .xlsx)<input aria-label="Planilha de pagamentos original" type="file" accept=".xls,.xlsx" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setPlan(null);setError("");setBusy(true);try{const w=XLSX.read(await file.arrayBuffer(),{cellStyles:true});setPlan(planSettlements(w,s));}catch(err){setError((err as Error).message);}finally{setBusy(false);}}}/></label>
 {error&&<p role="alert">{error}</p>}{plan&&<><div className="settlement-summary">{["2026-10","2026-11","2026-12"].map(month=><span key={month}><strong>{D.monthBR(month)}</strong> · {plan.entries.filter(e=>e.month===month).length} marcações</span>)}</div>
 <p>Sem data informada, a quitação aparece no mês da mensalidade e no histórico. Relatórios por data de caixa consideram apenas recebimentos com data conhecida. Valores acima da mensalidade ficam identificados como excedentes, sem quitar outro mês automaticamente.</p>
 <details><summary>Conferir {plan.entries.length} marcações</summary><div className="table-scroll settlement-preview"><table><thead><tr><th>Atleta</th><th>Mês</th><th>Marcação</th><th>Recebido / condição</th></tr></thead><tbody>{plan.entries.map(e=><tr key={e.athleteId+e.month}><td>{athleteName(s,e.athleteId)}</td><td>{D.monthBR(e.month)}</td><td>{e.mark}<small>{e.sheet} · linha {e.row}</small></td><td>{e.exempt?"Isento":D.money(e.amount)}</td></tr>)}</tbody></table></div></details>
 {(plan.conflicts.length>0||plan.unmatched>0)&&<div role="status"><p>{plan.conflicts.length} divergências e {plan.unmatched} marcações sem correspondência segura ficam para revisão, sem lançamento automático.</p>{plan.conflicts.map(e=><p key={e.athleteId+e.month}>{athleteName(s,e.athleteId)} · {D.monthBR(e.month)}: {e.reason}</p>)}</div>}
 <div className="modal-actions"><button className="secondary" onClick={()=>setOpen(false)}>Cancelar</button><button disabled={busy||!plan.entries.length} onClick={async()=>{setBusy(true);try{let result={added:0,preserved:0};const ok=await mutate(state=>{result=applySettlements(state,plan);},"Conciliação concluída. Os pagamentos existentes foram preservados.");if(ok){setPlan(null);setOpen(false);}}finally{setBusy(false);}}}>Aplicar marcações confirmadas</button></div></>}
 </Modal>}</>;
}
