import {useEffect,useState} from "react";
import * as D from "../domain";
import {recoveryCopies,recoveryPreview,restoreLocalState,currentStorageToken,type RecoveryCopy} from "../repository";
import {downloadBackup,readBackup} from "../backup";
import {Modal} from "../ui";

export function DataRecovery({state,onRecovered}:{state?:D.State;onRecovered:()=>void}){
 const [copies,setCopies]=useState<RecoveryCopy[]>([]),[error,setError]=useState("");
 const [busy,setBusy]=useState(false),[preview,setPreview]=useState<{state:D.State;token:string;label:string}|null>(null);
 useEffect(()=>{let active=true;recoveryCopies().then(rows=>{if(active)setCopies(rows);}).catch(()=>{if(active)setError("Não foi possível consultar as versões de recuperação.");});return()=>{active=false};},[state]);
 const date=(iso:string)=>iso?new Date(iso).toLocaleString("pt-BR",{hourCycle:"h23"}):"Data não registrada";
 return <section className="panel panel-padding recovery-panel"><h2>Cópias de segurança e recuperação</h2><p>O sistema mantém as 30 gravações recentes e pode preservar cópias anteriores durante atualizações. Elas ficam neste navegador; limpar seus dados também apaga essas versões.</p>
 <p>Guarde uma cópia fora do navegador, de preferência numa pasta com backup independente. O arquivo inclui cadastros, mensalidades, pagamentos, despesas e configurações.</p>
 <div className="inline">{state&&<button disabled={busy} onClick={async()=>{setBusy(true);setError("");try{await downloadBackup(state);}catch{setError("Não foi possível preparar a cópia de segurança.");}finally{setBusy(false);}}}>Salvar cópia de segurança</button>}
 <label className="field"><span>Abrir uma cópia de segurança (.flamengo)</span><input aria-label="Arquivo de cópia de segurança" type="file" accept=".flamengo" disabled={busy} onChange={async e=>{const file=e.target.files?.[0];if(!file)return;setBusy(true);setError("");try{const token=await currentStorageToken();const copy=await readBackup(file);setPreview({state:copy.state,token,label:date(copy.createdAt)});}catch(err){setError((err as Error).message);}finally{setBusy(false);e.target.value="";}}}/></label></div>
 <details className="financial-history"><summary>Versões locais disponíveis · {copies.length}</summary>{copies.length?<div className="recovery-list">{copies.map(copy=><div className="recovery-item" key={copy.key}><div><strong>{date(copy.savedAt)}</strong><span>{copy.athletes} atletas · {copy.charges} mensalidades · {copy.payments} pagamentos</span></div><button className="secondary" disabled={busy} onClick={async()=>{setBusy(true);setError("");try{const p=await recoveryPreview(copy.key);setPreview({...p,label:date(copy.savedAt)});}catch(err){setError((err as Error).message);}finally{setBusy(false);}}}>Conferir versão</button></div>)}</div>:<p>As versões são criadas quando uma alteração é salva com sucesso.</p>}</details>
 {error&&<p role="alert" className="danger-text">{error}</p>}
 {preview&&<Modal title="Conferir recuperação da base" onClose={()=>!busy&&setPreview(null)}><div className="panel-padding"><p>Cópia de {preview.label}</p><ul><li>{preview.state.athletes.length} atletas</li><li>{preview.state.charges.length} mensalidades</li><li>{preview.state.payments.filter(p=>!p.cancelled).length} pagamentos válidos</li><li>{preview.state.movements.length} receitas e despesas</li></ul><p>A recuperação substituirá a base atual pelo conteúdo desta cópia. Alterações posteriores à cópia não farão parte da base recuperada. A versão atual será preservada localmente antes da troca.</p></div><footer className="modal-footer"><button className="secondary" disabled={busy} onClick={()=>setPreview(null)}>Cancelar</button><button disabled={busy} onClick={async()=>{setBusy(true);setError("");try{await restoreLocalState(preview.state,preview.token);onRecovered();}catch(err){setError((err as Error).message);setPreview(null);}finally{setBusy(false);}}}>Recuperar esta cópia</button></footer></Modal>}
 </section>;
}
