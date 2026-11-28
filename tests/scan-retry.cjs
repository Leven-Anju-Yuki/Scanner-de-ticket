const assert=require('node:assert/strict'),fs=require('node:fs'),{app}=require('./receipt-flow.cjs');
const text=fs.readFileSync('tests/fixtures/ticket-six-articles.txt','utf8');
async function scan(first,second){
 const h=app([]);let calls=0,closed=0,mode='';
 h.ctx.prepareTicketImage=async()=>({});
 h.ctx.Tesseract={createWorker:async()=>({recognize:async()=>{calls++;if(calls===1)return{data:first};if(second instanceof Error)throw second;return{data:second};},setParameters:async p=>mode=p.tessedit_pageseg_mode,terminate:async()=>closed++})};
 await h.ctx.readTicket({target:{files:[{type:'image/jpeg',size:12}],value:'photo'}});
 return{h,calls,closed,mode};
}
(async()=>{
 let r=await scan({text:'Aucun contenu exploitable',confidence:95},{text,confidence:90});
 assert.equal(r.calls,2,'Même sans référence structurée ni faible confiance, une lecture vide est retentée');assert.equal(r.mode,'11');assert.equal(r.h.tbody.children.length,6);assert.equal(r.h.ids.totalPrice.textContent,'90.38 €');assert.equal(r.closed,1);assert.equal(r.h.ids.sendToSheet.disabled,false);assert.equal(r.h.requests.length,0);
 r=await scan({text,confidence:60},new Error('second passage indisponible'));assert.equal(r.h.tbody.children.length,6,'La seconde lecture en échec ne perd pas la première');
 r=await scan({text:'illisible',confidence:40},{text:'toujours illisible',confidence:50});assert.equal(r.h.tbody.children.length,0);assert.equal(r.h.ids.ocrResult.hidden,false);assert.equal(r.h.ids.ocrText.textContent,'toujours illisible');assert.match(r.h.ids.ocrDebug.textContent,/Aucun article/);
 console.log('OK : lecture vide retentée, six articles récupérés, premier résultat conservé en cas de panne et texte accessible sans envoi Sheets.');
})().catch(error=>{console.error(error);process.exitCode=1;});
