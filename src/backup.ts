import {checksum,validateBackup} from "./repository";
import type {State} from "./domain";
const FORMAT="flamengo-backup-v1";
export async function makeBackup(state:State){
 const copy=validateBackup(state);
 const payload={format:FORMAT,createdAt:new Date().toISOString(),checksum:await checksum(copy),state:copy};
 return new Response(new Blob([JSON.stringify(payload)]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
}
export async function readBackup(file:Blob){
 if(file.size>25*1024*1024)throw new Error("A cópia excede o tamanho permitido.");
 let payload:any;
 try{const text=await new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).text();if(text.length>64*1024*1024)throw new Error();payload=JSON.parse(text);}catch{throw new Error("Não foi possível ler esta cópia de segurança. O arquivo pode estar incompleto ou danificado.");}
 if(payload.format!==FORMAT||typeof payload.createdAt!=="string"||Number.isNaN(Date.parse(payload.createdAt))||payload.checksum!==await checksum(payload.state))throw new Error("A cópia não passou na conferência de integridade.");
 return {state:validateBackup(payload.state),createdAt:payload.createdAt as string};
}
export async function downloadBackup(state:State){
 const blob=await makeBackup(state),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`gestao-flamengo-${new Date().toISOString().replace(/[:.]/g,"-")}.flamengo`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
