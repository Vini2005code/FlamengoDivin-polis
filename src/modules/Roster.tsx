import {AthleteForm,AthleteDetail} from "./Athletes";
import {AthletePayments} from "./AthletePayments";
import {ChevronDown} from "lucide-react";
import {QuickPayment} from "./QuickPayment";
import {FeePolicy} from "./FeePolicy";
import {compareCategories} from "../seasons";
import {athleteAge} from "../athlete-groups";
import {useState} from "react";
import * as D from "../domain";
import {type Common,catName} from "../shared";
import {Badge,Empty,SearchBox} from "../ui";
export function Roster({s,mutate}:Common) {
 const month=D.today().slice(0,7);
 const current=(a:D.Athlete)=>s.charges.filter(c=>c.athleteId===a.id&&c.month===month&&!c.extraId);
 const currentStatus=(a:D.Athlete)=>{const cs=current(a);return !cs.length?"Não lançado":D.chargeStatus(s,cs[0]);};
 const [editing,setEditing]=useState("");
 const [view,setView]=useState("");
 const [payments,setPayments]=useState("");
 const [q,setQ]=useState(""); const [filter,setFilter]=useState("");
 const debt=(a:D.Athlete)=>s.charges.filter(c=>c.athleteId===a.id).reduce((n,c)=>n+D.balance(s,c),0);
 const rows=s.athletes.filter(a=>a.status==="Ativo"&&D.isClassified(a)&&D.normalize(a.name).includes(D.normalize(q))&&(!filter||currentStatus(a)===filter));

 return <><div className="toolbar"><FeePolicy s={s} mutate={mutate}/><SearchBox value={q} onChange={setQ} placeholder="Buscar atleta"/><select aria-label="Situação financeira dos atletas" value={filter} onChange={e=>setFilter(e.target.value)}><option value="">Todas as situações</option>{["Pago","Isento","Pendente","Parcialmente pago","Atrasado","Não lançado"].map(x=><option key={x}>{x}</option>)}</select></div>{s.categories.filter(c=>rows.some(a=>D.athleteCategoryIds(a).includes(c.id))).sort(compareCategories).map(c=><details className="panel cohort-group" key={c.id} open={q ? true : undefined}><summary className="panel-heading"><h2>{c.name} <small>· {c.minAge} a {c.maxAge} anos</small></h2><span>{rows.filter(a=>D.athleteCategoryIds(a).includes(c.id)).length} atletas</span><ChevronDown className="group-chevron" size={18} aria-hidden="true"/></summary><div className="table-scroll"><table><thead><tr><th>Atleta / categoria</th><th>Mensalidade</th><th>Mês atual · {D.monthBR(month)}</th><th>Ações</th></tr></thead><tbody>{rows.filter(a=>D.athleteCategoryIds(a).includes(c.id)).map(a=><tr key={a.id}><td><strong>{a.name}</strong><small className="roster-age-category">{athleteAge(a).label} · {c.name}</small>{D.athleteCategoryIds(a).length>1&&<small>{D.athleteCategoryIds(a).filter(id=>id!==c.id).map(id=>catName(s,id)).join(" · ")}</small>}</td><td data-label="Mensalidade">{a.feeUnknown||a.legacy?.feeUnknown?"A definir":D.money(D.monthlyAmount(s,a))}</td><td data-label="Mês atual"><Badge>{currentStatus(a)}</Badge><small>{current(a).length?`${D.money(current(a).reduce((n,c)=>n+D.paid(s,c),0))} recebido`:"Sem marcação neste mês"}</small>{debt(a)>0&&<small>Saldo total: {D.money(debt(a))}</small>}</td><td><QuickPayment s={s} mutate={mutate} athleteId={a.id}/><button className="secondary compact" onClick={()=>setEditing(a.id)} title="Editar o cadastro do atleta aqui">Editar</button><button className="secondary compact" onClick={()=>setView(a.id)}>Ficha</button><button className="compact" onClick={()=>setPayments(a.id)} title="Consultar histórico e pagamentos">Pagamentos</button></td></tr>)}</tbody></table></div></details>)}{!rows.length&&<Empty title="Nenhum atleta classificado neste filtro" text="Confirme a categoria na opção Todos. O financeiro funciona mesmo enquanto o atleta aguarda classificação."/>}{editing&&<AthleteForm s={s} mutate={mutate} athlete={s.athletes.find(a=>a.id===editing)!} onClose={()=>setEditing("")}/>}
 {view&&<AthleteDetail s={s} mutate={mutate} athlete={s.athletes.find(a=>a.id===view)!} onEdit={()=>{setEditing(view);setView("");}} onPayments={()=>setPayments(view)} onClose={()=>setView("")}/>}
 {payments&&<AthletePayments s={s} mutate={mutate} athleteId={payments} onClose={()=>setPayments("")}/>}</>;
}
