import "fake-indexeddb/auto";
import {it,expect,vi} from "vitest";
import {openDB} from "idb";
import * as D from "./domain";
import {loadState,persistState,recoveryCopies,recoveryPreview,restoreLocalState,StorageRecoveryError,checksum,isExternalSave,STORAGE_WRITER_ID} from "./repository";
import {makeBackup,readBackup} from "./backup";

async function fixture(){const loaded=await loadState();const s=D.initialState();s.athletes.push({...D.newAthlete(s.settings),name:"Cadastro conferido",enrolled:""});D.generateCharges(s,D.today().slice(0,7));D.addPayment(s,{id:D.uid(),chargeId:s.charges[0].id,amount:6000,date:D.today(),method:"Pix",notes:"Teste",cancelled:false});const revision=await persistState(s,loaded.revision);return {s,revision};}
it("ignora a própria gravação e identifica somente versões novas de outras abas",()=>{
 expect(isExternalSave({source:STORAGE_WRITER_ID,revision:8},7)).toBe(false);expect(isExternalSave({source:"outra-aba",revision:8},7)).toBe(true);expect(isExternalSave({source:"outra-aba",revision:7},7)).toBe(false);expect(isExternalSave({source:"outra-aba",revision:"8"},7)).toBe(false);
});
it("clona a gravação antes de aguardar e confirma integridade e todos os vínculos após reabrir",async()=>{
 const {s,revision}=await fixture();const pending=persistState(s,revision);s.athletes[0].name="Mudou durante gravação";await pending;
 const loaded=await loadState();expect(loaded.state.athletes[0].name).toBe("Cadastro conferido");expect(loaded.state.payments[0].chargeId).toBe(loaded.state.charges[0].id);expect(loaded.checksum).toBe(await checksum(loaded.state));expect(loaded.savedAt).toBeTruthy();
});
it("mantém 30 versões verificadas ao longo das gravações",async()=>{
 const {s,revision}=await fixture();let rev=revision;
 for(let i=0;i<33;i++){s.settings.info=String(i);rev=await persistState(s,rev);}
 const copies=(await recoveryCopies()).filter(c=>c.key.startsWith("checkpoint:"));expect(copies).toHaveLength(30);expect(copies[0].revision).toBe(rev);expect(copies[29].revision).toBe(rev-29);
});
it("detecta corrupção e permite recuperar a cópia íntegra sem perder os registros financeiros",async()=>{
 const {s,revision}=await fixture();const d=await openDB("escolinha-gestao",1);const damaged=await d.get("app","state");damaged.state.payments[0].amount=1000;await d.put("app",damaged,"state");
 await expect(loadState()).rejects.toBeInstanceOf(StorageRecoveryError);
 const copy=(await recoveryCopies()).find(c=>c.revision===revision)!;const preview=await recoveryPreview(copy.key);await restoreLocalState(preview.state,preview.token);
 const recovered=await loadState();expect(recovered.revision).toBeGreaterThan(revision);expect(recovered.state.payments).toEqual(s.payments);expect(recovered.state.charges).toEqual(s.charges);expect(await d.get("app","before-data-recovery")).toEqual(damaged);
});
it("não abre base vazia quando o registro principal sumiu, e a recuperação mantém a sequência de versões",async()=>{
 const {revision}=await fixture();const copies=await recoveryCopies();const d=await openDB("escolinha-gestao",1);await d.delete("app","state");
 await expect(loadState()).rejects.toBeInstanceOf(StorageRecoveryError);const p=await recoveryPreview(copies[0].key);await restoreLocalState(p.state,p.token);expect((await loadState()).revision).toBeGreaterThan(revision);
});
it("rejeita recuperação se outra gravação aconteceu depois da conferência",async()=>{
 const {s,revision}=await fixture();const p=await recoveryPreview((await recoveryCopies())[0].key);s.settings.info="Versão mais recente";await persistState(s,revision);
 await expect(restoreLocalState(p.state,p.token)).rejects.toThrow(/outra aba/);expect((await loadState()).state.settings.info).toBe("Versão mais recente");
});
it("falha de escrita aborta a operação inteira e preserva a última base e suas cópias",async()=>{
 const {s,revision}=await fixture();const copies=await recoveryCopies();const original=IDBObjectStore.prototype.put;
 const spy=vi.spyOn(IDBObjectStore.prototype,"put").mockImplementation(function(this:IDBObjectStore,value:any,key?:IDBValidKey){if(key==="state")throw new DOMException("Sem espaço","QuotaExceededError");return original.call(this,value,key);});
 s.settings.info="Não deve salvar";try{await expect(persistState(s,revision)).rejects.toMatchObject({name:"QuotaExceededError"});}finally{spy.mockRestore();}
 expect((await loadState()).state.settings.info).not.toBe("Não deve salvar");expect(await recoveryCopies()).toEqual(copies);
});
it("cópia portátil restaura toda a base e recusa arquivos alterados ou incompletos",async()=>{
 const {s}=await fixture();const blob=await makeBackup(s);expect((await readBackup(blob)).state).toEqual(s);
 const text=await new Response(blob.stream().pipeThrough(new DecompressionStream("gzip"))).text();const forged=JSON.parse(text);forged.state.payments[0].amount=1;
 const invalid=await new Response(new Blob([JSON.stringify(forged)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();await expect(readBackup(invalid)).rejects.toThrow(/integridade/);await expect(readBackup(new Blob(["incompleto"]))).rejects.toThrow(/danificado/);
});
it("protege a base anterior à atualização sem mudar atletas, mensalidades ou recebimentos",async()=>{
 const {s,revision}=await fixture();const d=await openDB("escolinha-gestao",1);await d.put("app",{state:s,revision},"state");
 const protectedEntry=await loadState();expect(protectedEntry.revision).toBe(revision+1);expect(protectedEntry.state).toEqual(s);expect(protectedEntry.checksum).toBe(await checksum(s));
 const reopened=await loadState();expect(reopened.checksum).toBe(await checksum(s));expect(reopened.revision).toBe(protectedEntry.revision);
});
