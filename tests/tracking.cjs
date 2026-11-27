const assert=require('node:assert/strict'),fs=require('node:fs');
const {harness,sample}=require('./apps-script.cjs');
const h=harness(),payload={...sample,tenue:'Robe suivi',purchaseDates:['2025-11-05','2025-11-05']};
const block=h.context.appendOutfit(h.sheet,payload),first='2026-11-27T14:00:00.000Z';
h.context.trackSavedOutfit(h.sheet,block,payload,new Date(first));
const at=(column)=>h.tracking.get((block.start+1)+':'+column);
assert.equal(at(10).toISOString(),first);assert.equal(at(11),'');assert.equal(at(8),'Vêtements');assert.equal(at(9).toISOString().slice(0,10),'2025-11-05');
const metadata=h.infoSheet.getRange(2,1,1,8).getValues()[0];assert.equal(metadata[7],first);assert.equal(metadata[5],'');
const second='2026-11-28T15:20:00.000Z',third='2026-11-29T10:40:00.000Z';
h.context.trackSavedOutfit(h.sheet,block,{...payload,action:'merge'},new Date(second));assert.equal(at(10).toISOString(),first);assert.equal(at(11).toISOString(),second);
h.context.trackSavedOutfit(h.sheet,block,{...payload,action:'merge'},new Date(third));assert.equal(at(10).toISOString(),first);assert.equal(at(11).toISOString(),third);assert.equal(h.infoSheet.getLastRow(),2,'La dernière modification remplace la précédente, sans nouvelle ligne');
const replay=harness();assert.equal(replay.post(sample),'ok');const before=JSON.stringify([...replay.tracking]);assert.equal(replay.post(sample),'ok');assert.equal(JSON.stringify([...replay.tracking]),before,'Un envoi rejoué ne modifie aucun horodatage');
// Une fiche historique ne reçoit jamais une fausse date de premier envoi lors de sa modification.
const legacy=harness();legacy.context.trackSavedOutfit(legacy.sheet,{start:1},{...payload,action:'merge'},new Date(second));assert.equal(legacy.tracking.get('2:10'),'');assert.equal(legacy.tracking.get('2:11').toISOString(),second);
// Saisie manuelle dans le classeur : mêmes catégories, mêmes horodatages, premier envoi protégé.
h.context.LockService.getDocumentLock=()=>({tryLock:()=>true,releaseLock(){}});
h.context.Utilities.formatDate=(date)=>date.toISOString().slice(0,10);
h.tracking.set((block.start+1)+':8','Accessoires et crochet');
h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>block.start+1,getLastRow:()=>block.start+1}});
assert.equal(at(10).toISOString(),first);assert.equal(at(8),'Accessoires et crochet');assert.equal(h.infoSheet.getRange(2,3).getValues()[0][0],'Accessoires et crochet');
assert.notEqual(at(11).toISOString(),third);assert.equal(h.infoSheet.getRange(2,8).getValues()[0][0],first);
h.tracking.set((block.start+1)+':10',new Date('2030-01-01'));h.context.onEdit({source:h.book,range:{getSheet:()=>h.sheet,getRow:()=>block.start+1,getLastRow:()=>block.start+1}});assert.equal(at(10).toISOString(),first);
assert.doesNotMatch(fs.readFileSync('google-apps-script/Tracking.gs','utf8'),/UrlFetchApp|ScriptApp|openById/);
console.log('OK : premier envoi immuable, dernière modification remplacée, dates de ticket distinctes, rejeu idempotent, fiches anciennes et modifications manuelles synchronisées.');
